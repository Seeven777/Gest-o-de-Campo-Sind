import {withRole} from '@/lib/api';
import {db} from '@/lib/db';
export const dynamic='force-dynamic';
// Leitura exclusiva da central, sem compartilhar GPS expirado ou dados de RH.
export async function GET(){return withRole(['admin','supervisor'],async()=>{
 const sql=db();const [routes,events,agents,stats]=await Promise.all([
 sql.query(`select r.id,r.route_date::text,r.status,c.name as name,p.full_name as agent,
 count(s.id)::int as total,count(s.id) filter(where v.done)::int as completed,
 count(s.id) filter(where not coalesce(v.done,false) and (e.position is null or (ST_X(e.position::geometry)=0 and ST_Y(e.position::geometry)=0)))::int as missing,
 coalesce(min(e.city),'') as city
 from routes r join campaigns c on c.id=r.campaign_id join app_profiles p on p.auth_user_id=r.agent_id
 left join route_stops s on s.route_id=r.id left join establishments e on e.id=s.establishment_id
 left join lateral (select true as done from visits v where v.stop_id=s.id and v.checkout_at is not null limit 1) v on true
 where r.status<>'cancelled' and (r.route_date=(now() at time zone 'America/Sao_Paulo')::date or r.status in ('published','in_progress'))
 group by r.id,c.name,p.full_name order by (r.status='in_progress') desc,r.route_date desc,r.created_at desc limit 60`),
 sql.query(`select * from (
 select 'visit'::text as kind,v.id::text as id, v.checkout_at as at,coalesce(e.trade_name,e.legal_name) as title,p.full_name as detail,s.route_id::text
 from visits v join route_stops s on s.id=v.stop_id join establishments e on e.id=s.establishment_id join app_profiles p on p.auth_user_id=v.agent_id
 where v.checkout_at is not null
 union all
 select 'discovery',e.id::text,e.created_at,coalesce(e.trade_name,e.legal_name),coalesce(e.city,''),null::text from establishments e where e.source='field_discovery'
 union all
 select 'route',r.id::text,r.created_at,c.name,p.full_name,r.id::text from routes r join campaigns c on c.id=r.campaign_id join app_profiles p on p.auth_user_id=r.agent_id where r.status<>'cancelled'
 ) events order by at desc limit 20`),
 sql.query(`select p.agent_id as id,p.route_id,pr.full_name as name,p.last_seen_at,p.accuracy_m,ST_Y(p.last_position::geometry) as lat,ST_X(p.last_position::geometry) as lon
 from agent_live_presence p join app_profiles pr on pr.auth_user_id=p.agent_id join routes r on r.id=p.route_id
 where p.active and pr.is_active and r.status in ('published','in_progress') and p.last_seen_at>now()-interval '2 minutes' and p.last_position is not null order by p.last_seen_at desc limit 150`),
 sql.query(`with bounds as (
 select ((now() at time zone 'America/Sao_Paulo')::date::timestamp at time zone 'America/Sao_Paulo') as day_start,
 (((now() at time zone 'America/Sao_Paulo')::date+1)::timestamp at time zone 'America/Sao_Paulo') as day_end
 ), today_visits as (
 select v.agent_id,v.worker_count,s.establishment_id from visits v join route_stops s on s.id=v.stop_id cross join bounds b
 where v.checkout_at>=b.day_start and v.checkout_at<b.day_end
 ), by_agent as (
 select p.full_name as name,count(*)::int as visits,count(distinct tv.establishment_id)::int as companies,
 count(tv.worker_count)::int as known_counts,coalesce(sum(tv.worker_count),0)::bigint as workers_reported
 from today_visits tv join app_profiles p on p.auth_user_id=tv.agent_id
 group by tv.agent_id,p.full_name order by p.full_name,tv.agent_id limit 50
 )
 select (select count(*)::int from today_visits) as visits_today,
 (select count(*)::int from visits where checkout_at is not null and review_status='pending') as review_pending,
 (select count(*)::int from establishments where source='field_discovery' and cnpj is null) as unidentified,
 (select count(*)::int from routes where status='in_progress') as active_routes,
 (select count(*)::int from route_stops s join routes r on r.id=s.route_id join establishments e on e.id=s.establishment_id
 where r.status in ('published','in_progress') and (e.position is null or (ST_X(e.position::geometry)=0 and ST_Y(e.position::geometry)=0))
 and not exists(select 1 from visits v where v.stop_id=s.id and v.checkout_at is not null)) as missing_stops,
 (select count(*)::int from routes r where r.status='in_progress' and not exists (
 select 1 from agent_live_presence p join app_profiles pr on pr.auth_user_id=p.agent_id
 where p.route_id=r.id and p.agent_id=r.agent_id and p.active and pr.is_active and p.last_position is not null and p.last_seen_at>now()-interval '2 minutes')) as routes_without_recent_gps,
 (select count(*)::int from visits v join route_stops s on s.id=v.stop_id join routes r on r.id=s.route_id
 where r.status in ('published','in_progress') and v.checkout_at is null and v.checkin_at<now()-interval '2 hours') as open_visits_over_two_hours,
 coalesce((select jsonb_agg(to_jsonb(a) order by a.name) from by_agent a),'[]'::jsonb) as productivity`)
 ]);return {routes,events,agents,stats:stats[0],updated_at:new Date().toISOString()};
});}
