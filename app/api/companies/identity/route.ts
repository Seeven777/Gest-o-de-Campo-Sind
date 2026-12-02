import {NextResponse} from 'next/server';import {currentIdentity} from '@/lib/access';import {db} from '@/lib/db';import {normalizeFieldCnpj} from '@/lib/field-discovery';
export const dynamic='force-dynamic';export const runtime='nodejs';
const fail=(error:string,status=400)=>NextResponse.json({error},{status});
export async function PATCH(req:Request){
 try{
 const user=await currentIdentity();if(!user||!['admin','supervisor'].includes(user.role))return fail('Acesso restrito à central.',403);
 const origin=req.headers.get('origin');if(origin&&origin!==new URL(req.url).origin)return fail('Origem inválida.',403);
 const data=await req.json().catch(()=>({})) as Record<string,unknown>,id=String(data.id||''),cnpj=normalizeFieldCnpj(data.cnpj);
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)||!cnpj)return fail('Informe um CNPJ válido.');
  const rows=await db().query(`with changed as (
   update establishments set cnpj=$2,updated_at=now() where id=$1 and cnpj is null and source='field_discovery' returning id,cnpj
  ), audited as (
   insert into audit_logs(actor_id,action,details) select $3,'field.company_identified',jsonb_build_object('establishment_id',id) from changed returning id
  ) select changed.cnpj from changed join audited on true`,[id,cnpj,user.id]);
  if(!rows.length)return fail('Empresa já identificada ou indisponível.',409);
  return NextResponse.json({ok:true,cnpj:rows[0].cnpj},{headers:{'Cache-Control':'no-store'}});
 }catch(e){if((e as {code?:string}).code==='23505')return fail('Este CNPJ já existe na base. A central deve revisar a duplicidade antes de unir os registros.',409);return fail('Não foi possível identificar a empresa.',503);}
}
