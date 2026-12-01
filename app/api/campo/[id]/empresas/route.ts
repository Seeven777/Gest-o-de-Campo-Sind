import {NextResponse} from 'next/server';
import {currentIdentity} from '@/lib/access';
import {db} from '@/lib/db';
import {normalizeFieldCnpj,fieldDiscoveryKey} from '@/lib/field-discovery';
export const dynamic='force-dynamic';export const runtime='nodejs';
const fail=(error:string,status=400)=>NextResponse.json({error},{status,headers:{'Cache-Control':'no-store'}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){
 const user=await currentIdentity();if(!user||user.role!=='agent')return fail('Apenas o agente responsável pode incluir empresas.',403);
 const origin=req.headers.get('origin');if(origin&&origin!==new URL(req.url).origin)return fail('Origem inválida.',403);
 const {id}=await params;if(!uuid.test(id))return fail('Rota inválida.');
 const d=await req.json().catch(()=>({})) as Record<string,unknown>;
 const text=(v:unknown,max:number)=>typeof v==='string'?v.trim().slice(0,max):'';
 const cnpj=normalizeFieldCnpj(d.cnpj),name=text(d.name,255),street=text(d.street,255),number=text(d.number,30),city=text(d.city,120),district=text(d.district,120);
 if((text(d.cnpj,32)&&!cnpj)||!name||!street||!number||!city)return fail('Informe nome, rua, número e município. Se informado, o CNPJ precisa ser válido.');
 const key=fieldDiscoveryKey([name,street,number,city]);
 try{
  const sql=db();
  // O bloqueio da rota é compartilhado com a finalização de visitas. A transação
  // serializável também preserva a regra de disponibilidade por empresa/data.
  const [locked,,,added,existing,capacity]=await sql.transaction([
   sql.query(`select id from routes where id=$1 and agent_id=$2 and status='in_progress' for update`,[id,user.id]),
   sql.query(`insert into establishments(cnpj,legal_name,trade_name,street,street_number,city,district,state,source,discovery_key)
    select $3::bpchar,$4,$4,$5,$6,$7,$8,'SP','field_discovery',$9 from routes r
    where r.id=$1 and r.agent_id=$2 and r.status='in_progress'
    and (select count(*) from route_stops where route_id=r.id)<49
    and not exists(select 1 from establishments where discovery_key=$9 or ($3::bpchar is not null and cnpj=$3))
    on conflict do nothing`,[id,user.id,cnpj,name,street,number,city,district,key]),
   sql.query(`select e.id from establishments e where (e.cnpj=$1 or e.discovery_key=$2) and exists(select 1 from routes where id=$3 and agent_id=$4 and status='in_progress') order by e.id for update`,[cnpj,key,id,user.id]),
   sql.query(`with added as (
    insert into route_stops(route_id,establishment_id,position_order)
    select r.id,e.id,coalesce((select max(s.position_order) from route_stops s where s.route_id=r.id),0)+1
    from routes r cross join establishments e where r.id=$1 and r.agent_id=$2 and r.status='in_progress' and e.id=(select id from establishments where cnpj=$3 or (discovery_key=$4 and ($3::bpchar is null or cnpj is null or cnpj=$3)) order by case when cnpj=$3 then 0 else 1 end,id limit 1)
    and (select count(*) from route_stops where route_id=r.id)<49
    and not exists(select 1 from route_stops s join routes other on other.id=s.route_id
     where s.establishment_id=e.id and other.route_date=r.route_date and other.status<>'cancelled')
    on conflict(route_id,establishment_id) do nothing returning id,establishment_id
   ), audited as (
    insert into audit_logs(actor_id,action,details) select $2,'field.company_added',jsonb_build_object('route_id',$1::uuid,'stop_id',id,'establishment_id',establishment_id) from added returning id
   ) select added.id from added join audited on true`,[id,user.id,cnpj,key]),
   sql.query(`select s.id from route_stops s join routes r on r.id=s.route_id join establishments e on e.id=s.establishment_id
    where r.id=$1 and r.agent_id=$2 and e.id=(select id from establishments where cnpj=$3 or (discovery_key=$4 and ($3::bpchar is null or cnpj is null or cnpj=$3)) order by case when cnpj=$3 then 0 else 1 end,id limit 1)`,[id,user.id,cnpj,key]),
   sql.query(`select count(*)::int as total from route_stops where route_id=$1`,[id])
  ],{isolationLevel:'Serializable'});
  if(!locked.length)return fail('A rota não está em andamento ou não pertence a você.',409);
  if(!existing.length&&Number(capacity[0]?.total)>=49)return fail('A rota atingiu o limite de 49 empresas. Consulte a central.',409);
  if(!existing.length)return fail('A empresa já está atribuída a outra rota ou a identificação informada entra em conflito. Consulte a central.',409);
  return NextResponse.json({ok:true,stop_id:existing[0].id,already_registered:!added.length},{headers:{'Cache-Control':'no-store'}});
 }catch(e){const code=(e as {code?:string}).code;if(code==='40001'||code==='40P01'||code==='23505')return fail('A rota foi atualizada ao mesmo tempo. Tente novamente.',409);console.error('[field.company_added]',code);return fail('Não foi possível incluir a empresa. Tente novamente.',503);}
}
