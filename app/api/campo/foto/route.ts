import {NextResponse} from 'next/server';
import {put,del} from '@vercel/blob';
import {currentIdentity} from '@/lib/access';
import {db} from '@/lib/db';
export const runtime='nodejs';export const dynamic='force-dynamic';
const bad=(error:string,status=400)=>NextResponse.json({error},{status});
const uuid=/^[0-9a-f-]{36}$/i;
export async function POST(req:Request){
 const u=await currentIdentity();if(!u||u.role!=='agent')return bad('Apenas o agente designado pode enviar a foto.',403);
 const origin=req.headers.get('origin');if(origin&&new URL(origin).origin!==new URL(req.url).origin)return bad('Origem não autorizada.',403);
 const form=await req.formData().catch(()=>null);
 const visitId=form?.get('visit_id');const image=form?.get('photo');
 if(typeof visitId!=='string'||!uuid.test(visitId)||!(image instanceof File))return bad('Selecione a foto da fachada.');
 if(image.type!=='image/jpeg'||image.size<1024||image.size>2*1024*1024)return bad('Envie uma imagem JPEG de até 2 MB.');
 const bytes=new Uint8Array(await image.slice(0,4).arrayBuffer());
 if(bytes[0]!==0xff||bytes[1]!==0xd8||bytes[2]!==0xff)return bad('Formato de imagem inválido.');
 const [v]=await db().query(`select v.id from visits v join route_stops s on s.id=v.stop_id join routes r on r.id=s.route_id
 where v.id=$1 and v.agent_id=$2 and r.agent_id=$2 and v.checkin_at is not null
 and v.checkout_at is null and r.status in ('published','in_progress')`,[visitId,u.id]);
 if(!v)return bad('Chegada não registrada ou visita já concluída.',403);
 const [existing]=await db().query('select id from visit_evidence where visit_id=$1 and deleted_at is null and expires_at>now() limit 1',[visitId]);
 if(existing)return NextResponse.json({id:existing.id,ok:true,already_uploaded:true},{headers:{'Cache-Control':'no-store'}});
 let pathname='';
 try{
  const blob=await put('visitas/'+visitId+'/'+crypto.randomUUID()+'.jpg',image,{access:'private',contentType:'image/jpeg',addRandomSuffix:false});
  pathname=blob.pathname;
  const sql=db();
  // Revalida titularidade após upload e serializa a inserção. Uma corrida
  // não pode gerar duas evidências ativas nem aceitar uma visita finalizada.
  const [locked,inserted,active]=await sql.transaction([
   sql.query(`select v.id from visits v join route_stops s on s.id=v.stop_id join routes r on r.id=s.route_id
    where v.id=$1 and v.agent_id=$2 and r.agent_id=$2 and v.checkin_at is not null and v.checkout_at is null and r.status in ('published','in_progress') for update of v,r`,[visitId,u.id]),
   sql.query(`insert into visit_evidence(visit_id,storage_key,mime_type,expires_at)
    select v.id,$3,'image/jpeg',now()+interval '14 days' from visits v join route_stops s on s.id=v.stop_id join routes r on r.id=s.route_id
    where v.id=$1 and v.agent_id=$2 and r.agent_id=$2 and v.checkin_at is not null and v.checkout_at is null and r.status in ('published','in_progress')
    and not exists(select 1 from visit_evidence ev where ev.visit_id=v.id and ev.deleted_at is null and ev.expires_at>now()) returning id`,[visitId,u.id,pathname]),
   sql.query('select id,storage_key from visit_evidence where visit_id=$1 and deleted_at is null and expires_at>now() order by id limit 1',[visitId])
  ],{isolationLevel:'Serializable'});
  if(inserted.length)return NextResponse.json({id:inserted[0].id,ok:true},{headers:{'Cache-Control':'no-store'}});
  await del(pathname).catch(()=>{});pathname='';
  if(locked.length&&active.length)return NextResponse.json({id:active[0].id,ok:true,already_uploaded:true},{headers:{'Cache-Control':'no-store'}});
  return bad('A visita foi atualizada. Atualize a jornada antes de enviar outra foto.',409);
 }catch(e){
  if(pathname){
   // Se a resposta da transação se perdeu, nunca apagar uma foto já referenciada.
   try{const [own]=await db().query('select id from visit_evidence where storage_key=$1 limit 1',[pathname]);
    if(own)return NextResponse.json({id:own.id,ok:true,already_uploaded:true},{headers:{'Cache-Control':'no-store'}});
    await del(pathname).catch(()=>{});
   }catch{ /* Estado desconhecido: preservar arquivo até reconciliação. */ }
  }
  if((e as {code?:string}).code==='40001'||(e as {code?:string}).code==='40P01')return bad('Envio simultâneo detectado. Tente novamente para confirmar a foto.',409);
  console.error('[foto] falha de upload privado',e instanceof Error?e.message:'falha');
  return bad('Não foi possível armazenar a foto. Confirme a conexão com o Vercel Blob privado e tente novamente.',503);
 }
}
