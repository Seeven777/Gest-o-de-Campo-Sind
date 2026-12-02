import {NextResponse} from 'next/server';import {fieldSimulationAllowed} from '@/lib/field-simulation';import {currentIdentity} from '@/lib/access';import {db} from '@/lib/db';import {validWorkerCount} from '@/lib/field-discovery';
export const dynamic='force-dynamic';export const runtime='nodejs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail=(error:string,status=400)=>NextResponse.json({error},{status});
export async function POST(req:Request){
 const u=await currentIdentity();if(!u||u.role!=='agent')return fail('Apenas agentes autorizados podem registrar a visita.',403);
 const origin=req.headers.get('origin');if(origin&&new URL(origin).origin!==new URL(req.url).origin)return fail('Origem inválida.',403);
 const data=await req.json().catch(()=>({})) as Record<string,unknown>;
 const action=String(data.action||''),stop=String(data.stop_id||'');
 if(!uuid.test(stop)||!['arrive','finish'].includes(action))return fail('Etapa de visita inválida.');
 // A conexão de campo pode cair depois de o servidor gravar a resposta.
 // Repetições legítimas são confirmadas sem produzir nova visita.
 if(action==='finish'){
  const sentVisit=String(data.visit_id||'');
  if(!uuid.test(sentVisit))return fail('Visita inválida.');
  const [already]=await db().query(`select v.id,
   not exists(select 1 from route_stops s2 where s2.route_id=s.route_id
    and not exists(select 1 from visits done where done.stop_id=s2.id and done.checkout_at is not null)) as route_completed
   from visits v join route_stops s on s.id=v.stop_id join routes r on r.id=s.route_id
   where v.id=$1 and v.stop_id=$2 and v.agent_id=$3 and r.agent_id=$3 and v.checkout_at is not null`,
  [sentVisit,stop,u.id]);
  if(already)return NextResponse.json({ok:true,id:already.id,route_completed:already.route_completed===true,already_registered:true},
   {headers:{'Cache-Control':'no-store'}});
 }
 const [assigned]=await db().query(`select s.id,s.route_id,r.status,e.legal_name from route_stops s join routes r on r.id=s.route_id join establishments e on e.id=s.establishment_id
 where s.id=$1 and r.agent_id=$2 and r.status in ('published','in_progress')`,[stop,u.id]);
 if(!assigned)return fail('Empresa não atribuída a uma rota ativa.',403);
 if(action==='arrive'){
  const simulated=data.simulation===true;
  if(simulated&&!fieldSimulationAllowed())return fail('Simulação indisponível neste ambiente.',403);
  if(!simulated){
  if(typeof data.lat!=='number'||typeof data.lon!=='number'||typeof data.accuracy!=='number')return fail('Não recebemos uma posição GPS válida. Atualize sua localização e tente novamente.');
  const lat=data.lat,lon=data.lon,accuracy=data.accuracy;
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||(lat===0&&lon===0)||!Number.isFinite(accuracy)||accuracy<0||accuracy>10000)return fail('Ative o GPS e tente confirmar novamente.');
  }
  const lat=simulated?null:data.lat,lon=simulated?null:data.lon,accuracy=simulated?null:data.accuracy;
  // A alteração condicional do status bloqueia a parada durante o check-in.
  // Duas solicitações concorrentes não podem registrar a mesma chegada.
  const rows=await db().query(`with claimed as (
   update route_stops s set status='arrived'
   where s.id=$1 and s.status='pending'
     and exists (select 1 from routes r where r.id=s.route_id and r.agent_id=$2
                 and r.status in ('published','in_progress'))
     and not exists (select 1 from visits v where v.stop_id=s.id)
   returning s.id
  ), registered as (
   insert into visits(stop_id,agent_id,checkin_at,checkin_position,accuracy_m)
   select id,$2,now(),case when $6::boolean then null else ST_SetSRID(ST_MakePoint($4::double precision,$3::double precision),4326)::geography end,$5::numeric from claimed
   returning id
  ), audited as (
   insert into audit_logs(actor_id,action,details)
   select $2,'field.arrived',jsonb_build_object('stop_id',$1::uuid,'visit_id',registered.id,'simulated',$6::boolean) from registered
   returning id
  ) select registered.id from registered join audited on true`,[stop,u.id,lat,lon,accuracy,simulated]).catch(e=>{console.error('[field.arrival]',(e as {code?:string}).code||'unknown');return null});
  if(!rows)return fail('Não foi possível confirmar a chegada no servidor. Tente novamente; o registro anterior será recuperado se já existir.',503);
  if(!rows.length){
   const [existing]=await db().query(`select v.id,exists(select 1 from audit_logs a where a.actor_id=v.agent_id and a.action='field.arrived' and a.details->>'visit_id'=v.id::text and a.details->>'simulated'='true') as simulated,exists(select 1 from visit_evidence ev where ev.visit_id=v.id and ev.deleted_at is null and ev.expires_at>now()) as has_photo
    from visits v where v.stop_id=$1 and v.agent_id=$2
    and v.checkin_at is not null and v.checkout_at is null order by v.created_at desc limit 1`,[stop,u.id]);
   if(existing&&Boolean(existing.simulated)!==simulated)return fail('Esta parada já possui um registro de outro tipo. Atualize a jornada para continuar o registro existente.',409);
   if(existing)return NextResponse.json({id:existing.id,already_registered:true,simulated:existing.simulated===true,has_photo:existing.has_photo===true},{headers:{'Cache-Control':'no-store'}});
   return fail('Esta parada já foi finalizada ou está indisponível. Atualize a jornada.',409);
  }
  return NextResponse.json({id:rows[0].id,simulated},{headers:{'Cache-Control':'no-store'}});
 }
 const visit=String(data.visit_id||'');
 if(!uuid.test(visit))return fail('Visita inválida.');
 const operating=String(data.operating_status||'');
 const signage=String(data.signage_status||'');
 const regularity=String(data.regularity_note||'');
 const addressMatch=String(data.address_match||'');
 const petActivity=String(data.pet_activity_match||'');
 const notes=String(data.notes||'').trim();
 if(!['operating','closed','moved','not_found','unknown'].includes(operating)||!['yes','no','unknown'].includes(signage)||!['none_observed','attention','not_evaluated'].includes(regularity)||!['yes','no','unknown'].includes(addressMatch)||!['yes','no','unknown'].includes(petActivity)||notes.length>2000)return fail('Responda às cinco perguntas para enviar a visita.');
 const workerCount=data.worker_count;
 if(!validWorkerCount(workerCount))return fail('Informe uma quantidade inteira de trabalhadores ou marque não foi possível confirmar.');
 const [evidence]=await db().query('select id from visit_evidence where visit_id=$1 and deleted_at is null and expires_at>now() limit 1',[visit]);
 if(!evidence)return fail('Antes de finalizar, fotografe a fachada da empresa.',409);
 const result=operating==='operating'?'located':operating==='closed'?'closed':operating==='moved'?'moved':operating==='not_found'?'not_found':'not_completed';
 // A última visita encerra a rota considerando checkouts reais, inclusive se
 // versões antigas deixaram route_stops.status incorreto. A operação é atômica.
 const sql=db();
 const [,rows]=await sql.transaction([
  sql.query(`select r.id from routes r join route_stops s on s.route_id=r.id where s.id=$1 and r.agent_id=$2 for update of r`,[stop,u.id]),
  sql.query(`with completed as (
   update visits set checkout_at=now(),result=$4,notes=case when exists(select 1 from audit_logs a where a.actor_id=$3 and a.action='field.arrived' and a.details->>'visit_id'=$1::uuid::text and a.details->>'simulated'='true') then '[SIMULAÇÃO QA] '||$5::text else $5::text end,operating_status=$6,
    signage_status=$7,regularity_note=$8,address_match=$9,pet_activity_match=$10,
    worker_count=$11,form_submitted_at=now(),review_status='pending',reviewed_at=null,reviewed_by=null,review_notes=null
   where id=$1 and stop_id=$2 and agent_id=$3 and checkout_at is null and checkin_at is not null
   returning id,stop_id
  ), marked as (
   update route_stops s set status='visited' where s.id in (select stop_id from completed)
   returning s.id
  ), closed_route as (
   update routes r set status='completed'
   where r.id=(select s.route_id from route_stops s where s.id=$2)
     and r.agent_id=$3 and r.status in ('published','in_progress')
     and exists (select 1 from marked)
     and not exists (
      select 1 from route_stops other_stop
      where other_stop.route_id=r.id and other_stop.id<>$2
      and not exists (
       select 1 from visits submitted
       where submitted.stop_id=other_stop.id and submitted.checkout_at is not null
      )
     )
   returning r.id
  ), stopped_presence as (
   update agent_live_presence p set active=false,last_position=null,accuracy_m=null,stopped_at=now(),updated_at=now()
   where p.agent_id=$3 and p.route_id in (select id from closed_route) and p.active=true
   returning p.agent_id
  ), audited as (
   insert into audit_logs(actor_id,action,details)
   select $3,'field.submitted',jsonb_build_object('visit_id',$1::uuid,'result',$4::text) from marked
   returning id
  ) select completed.id,exists(select 1 from closed_route) as route_completed,
   exists(select 1 from stopped_presence) as tracking_stopped
    from completed join marked on marked.id=completed.stop_id join audited on true`,
  [visit,stop,u.id,result,notes,operating,signage,regularity,addressMatch,petActivity,workerCount])
 ]);
 if(!rows.length)return fail('Visita já finalizada ou fora da sua rota.',409);
 return NextResponse.json({ok:true,id:visit,route_completed:rows[0].route_completed===true,tracking_stopped:rows[0].tracking_stopped===true},{headers:{'Cache-Control':'no-store'}});
}
