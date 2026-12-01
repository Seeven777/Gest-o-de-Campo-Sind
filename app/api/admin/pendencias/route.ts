import {NextResponse} from 'next/server';
import {currentIdentity} from '@/lib/access';
import {db} from '@/lib/db';
import {validMapPosition} from '@/lib/field-map-direction';
export const dynamic='force-dynamic';
const response=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function GET(){
 const u=await currentIdentity();if(!u)return response({error:'Entre em sua conta.'},401);if(u.role!=='admin')return response({error:'Acesso reservado à administração.'},403);
 const sql=db();
 const [addresses,conflicts]=await Promise.all([
 sql.query(`select r.id as route_id,s.id as stop_id,e.id as company_id,coalesce(e.trade_name,e.legal_name) as name,
 concat_ws(', ',e.street,e.street_number,e.district,e.city,e.state,e.postal_code) as address
 from route_stops s join routes r on r.id=s.route_id join establishments e on e.id=s.establishment_id
 where r.status in ('published','in_progress') and (e.position is null or (ST_X(e.position::geometry)=0 and ST_Y(e.position::geometry)=0))
 and not exists(select 1 from visits v where v.stop_id=s.id and v.checkout_at is not null)
 order by r.route_date desc,s.position_order limit 100`),
 sql.query(`select r.id as route_id,r.route_date::text,p.full_name as agent,c.name,
 (select count(*)::int from visits v join route_stops s on s.id=v.stop_id where s.route_id=r.id and v.checkout_at is null) as open_visits,
 (select count(*)::int from visits v join route_stops s on s.id=v.stop_id where s.route_id=r.id and v.checkout_at is not null) as completed,
 exists(select 1 from agent_live_presence gps where gps.route_id=r.id and gps.active and gps.last_seen_at>now()-interval '2 minutes') as recent_gps
 from routes r join app_profiles p on p.auth_user_id=r.agent_id join campaigns c on c.id=r.campaign_id
 where r.status='in_progress' and r.agent_id in (select agent_id from routes where status='in_progress' group by agent_id having count(*)>1)
 order by p.full_name,r.route_date desc limit 100`)
 ]);return response({addresses,conflicts});
}
export async function POST(req:Request){
 const u=await currentIdentity();if(!u)return response({error:'Entre em sua conta.'},401);if(u.role!=='admin')return response({error:'Acesso reservado à administração.'},403);
 const origin=req.headers.get('origin');if(origin&&origin!==new URL(req.url).origin)return response({error:'Origem inválida.'},403);
 const d=await req.json().catch(()=>({}));const id=String(d.stop_id||'');
 if(!uuid.test(id)||d.confirmed!==true||typeof d.lat!=='number'||typeof d.lon!=='number'||!validMapPosition({lat:d.lat,lon:d.lon}))return response({error:'Confirme o ponto exato da empresa e informe coordenadas válidas.'},400);
 // Limit to missing coordinates; never overwrite a confirmed location or an existing visit.
 const [result]=await db().query(`with changed as (
 update establishments e set position=ST_SetSRID(ST_MakePoint($3,$2),4326)::geography
 where (e.position is null or (ST_X(e.position::geometry)=0 and ST_Y(e.position::geometry)=0))
 and exists(select 1 from route_stops s join routes r on r.id=s.route_id where s.id=$1 and s.establishment_id=e.id and r.status in ('published','in_progress')
 and not exists(select 1 from visits v where v.stop_id=s.id and v.checkout_at is not null))
 returning e.id
 ), recorded as (
 insert into audit_logs(actor_id,action,details) select $4,'company.position_confirmed',jsonb_build_object('company_id',changed.id,'stop_id',$1::uuid,'latitude',$2::float8,'longitude',$3::float8) from changed returning id
 ) select (select count(*)::int from changed) as changed,(select count(*)::int from recorded) as recorded`,[id,d.lat,d.lon,u.id]);
 if(result?.changed!==1||result?.recorded!==1)return response({error:'O endereço já foi alterado ou a parada não está mais pendente. Atualize os dados.'},409);
 return response({ok:true});
}
