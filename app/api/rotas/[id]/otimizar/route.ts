import {NextResponse} from 'next/server';
import {currentIdentity} from '@/lib/access';
import {db} from '@/lib/db';
import {isConfiguredService} from '@/lib/release-readiness';
import {validMapPosition} from '@/lib/field-map-direction';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const fail=(message:string,status=400)=>NextResponse.json({error:message},{status,headers:{'Cache-Control':'no-store'}});
type Point={id:string;position_order:number;legal_name:string;trade_name:string|null;street:string|null;street_number:string|null;city:string|null;state:string|null;postal_code:string|null;cnpj:string|null;lat:number|null;lon:number|null};
type Coordinates=[number,number];

async function ors(url:string,init:RequestInit,token:string,accept:'application/json'|'application/geo+json'='application/json'){
 const signal=AbortSignal.timeout(url.includes('/geocode/')?7000:12000);
 const response=await fetch(url,{...init,signal,headers:{Authorization:token,Accept:accept,...(init.body?{'Content-Type':'application/json'}:{})},cache:'no-store'});
 if(!response.ok){const detail=(await response.text()).slice(0,250);throw new Error('Roteirizador indisponível (HTTP '+response.status+'): '+detail);}
 return response.json();
}
export const maxDuration=60;
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){
 const user=await currentIdentity();
 if(!user)return fail('Faça login para consultar o percurso.',401);
 if(!['admin','supervisor','agent'].includes(user.role))return fail('Otimização restrita à equipe operacional.',403);
 const {id}=await params;
 if(!/^[0-9a-f-]{36}$/i.test(id))return fail('Identificador da rota inválido.');
 const [route]=await db().query('select id,agent_id,status from routes where id=$1',[id]);
 if(!route||user.role==='agent'&&route.agent_id!==user.id)return fail('Rota não encontrada.',404);
 if(user.role==='agent'&&!['published','in_progress'].includes(route.status))return fail('Esta rota ainda não foi liberada ao agente.',403);
 const raw=await db().query(`select s.id,s.position_order,e.legal_name,e.trade_name,e.street,e.street_number,e.city,e.state,e.postal_code,e.cnpj,
 ST_Y(e.position::geometry) as lat,ST_X(e.position::geometry) as lon
 from route_stops s join establishments e on e.id=s.establishment_id where s.route_id=$1 order by s.position_order`,[id]);
 const stops=raw as Point[];
 if(!stops.length)return fail('A rota ainda não possui paradas.');
 if(stops.length>49)return fail('Esta versão permite até 49 empresas por rota. Divida o percurso em duas jornadas.',422);
 const body=await req.json().catch(()=>({}));
 const start=body.start;
 const origin=(start&&Number.isFinite(start.lat)&&Number.isFinite(start.lon)&&Math.abs(start.lat)<=90&&Math.abs(start.lon)<=180)?[Number(start.lon),Number(start.lat)] as Coordinates:null;
 const token=process.env.OPENROUTESERVICE_API_KEY||'';
 const providerReady=isConfiguredService(token,'routing');
 // Geocodificação pontual e sob demanda, limitada para evitar consumo excessivo de créditos.
 let geocoded=0;
 let attempts=0;
 const missing:string[]=[];
 for(const stop of stops){
  if(stop.lat!==null&&stop.lon!==null&&validMapPosition({lat:Number(stop.lat),lon:Number(stop.lon)}))continue;
  if(!providerReady||attempts>=3){missing.push(stop.legal_name);continue}
  const query=[stop.street,stop.street_number,stop.city,stop.state,stop.postal_code,'Brasil'].filter(Boolean).join(', ');
  if(!stop.street||!stop.city){missing.push(stop.legal_name);continue}
  try{
   attempts++;
   const url='https://api.openrouteservice.org/geocode/search?'+new URLSearchParams({text:query,size:'1','boundary.country':'BRA'});
   const result=await ors(url,{},token);
   const coords=result?.features?.[0]?.geometry?.coordinates as number[]|undefined;
   if(!coords||!validMapPosition({lat:coords[1],lon:coords[0]})){missing.push(stop.legal_name);continue}
   stop.lon=coords[0];stop.lat=coords[1];geocoded++;
   // Coordenadas aproximadas para reutilização nas próximas consultas.
   await db().query('update establishments set position=ST_SetSRID(ST_MakePoint($2,$3),4326)::geography where id=(select establishment_id from route_stops where id=$1) and position is null',[stop.id,stop.lon,stop.lat]);
  }catch{missing.push(stop.legal_name)}
 }
 const unresolved=stops.filter(s=>s.lat===null||s.lon===null||!validMapPosition({lat:Number(s.lat),lon:Number(s.lon)}))
 .map(s=>({id:s.id,name:s.trade_name||s.legal_name,address:[s.street,s.street_number,s.city,s.state,s.postal_code].filter(Boolean).join(', ')}));
 const located=stops.filter(s=>s.lat!==null&&s.lon!==null&&validMapPosition({lat:Number(s.lat),lon:Number(s.lon)}));
 if(unresolved.length&&geocoded>0&&attempts>=3)return NextResponse.json({retryable:true,remaining:unresolved.length,geocoded,missing:unresolved},{status:422});
 if(!located.length)return NextResponse.json({error:'Nenhuma empresa possui coordenadas. Revise os endereços.',missing:unresolved},{status:422});
 const coords=located.map(s=>[Number(s.lon),Number(s.lat)] as Coordinates);
 const common={points:located.map(s=>({id:s.id,lat:Number(s.lat),lon:Number(s.lon)})),missing:unresolved,partial:unresolved.length>0,total:stops.length,located:located.length,geocoded,origin:origin?{lat:origin[1],lon:origin[0]}:null};
 if(!providerReady)return NextResponse.json({...common,order:located.map(s=>s.id),geometry:{type:'LineString',coordinates:[]},distance_m:null,duration_s:null,estimated:false,route_warning:'Navegação interna não configurada. Os pontos são reais; use o Waze para o caminho pelas ruas.'},{headers:{'Cache-Control':'no-store'}});
 if(coords.length===1&&!origin)return NextResponse.json({...common,order:[located[0].id],geometry:{type:'LineString',coordinates:coords},distance_m:0,duration_s:0,estimated:true});
 let stage:'optimization'|'directions'='optimization';
 try{
  // O primeiro endereço é o ponto inicial. Os demais são otimizados pelo serviço VROOM.
  const jobCoords=origin?coords:coords.slice(1);
  const optimization=await ors('https://api.openrouteservice.org/optimization',{
   method:'POST',body:JSON.stringify({jobs:jobCoords.map((location,i)=>({id:i+1,location})),vehicles:[{id:1,profile:'driving-car',start:origin||coords[0]}]})
  },token);
  const best=optimization?.routes?.[0]?.steps?.filter((s:{type:string})=>s.type==='job').map((s:{id:number})=>Number(s.id));
  if(!Array.isArray(best)||best.length!==jobCoords.length||optimization.unassigned?.length)return fail('A otimização não conseguiu incluir todas as paradas.',422);
  const indices=origin?best.map((i:number)=>i-1):[0,...best];
  if(new Set(indices).size!==located.length||indices.some((i:number)=>i<0||i>=located.length))return fail('A sequência otimizada retornou paradas inválidas.',502);
  const sorted=origin?[origin,...indices.map((i:number)=>coords[i])]:indices.map((i:number)=>coords[i]);
  stage='directions';
  const directions=await ors('https://api.openrouteservice.org/v2/directions/driving-car/geojson',
   {method:'POST',body:JSON.stringify({coordinates:sorted,instructions:false})},token,'application/geo+json');
  const feature=directions?.features?.[0],geometry=feature?.geometry;
  if(!geometry||geometry.type!=='LineString'||!Array.isArray(geometry.coordinates))return fail('Não foi possível desenhar o trajeto pelas ruas.',502);
  const summary=feature.properties?.summary??{};
  return NextResponse.json({...common,order:indices.map((i:number)=>located[i].id),geometry,distance_m:Number(summary.distance||0),duration_s:Number(summary.duration||0),estimated:true},{headers:{'Cache-Control':'no-store'}});
 }catch(e){
  const message=e instanceof Error?e.message:String(e);
  console.error('[otimizar rota]',stage,message);
  const code=message.match(/HTTP (\d{3})/);
  const status=code?Number(code[1]):null;
  const title=stage==='directions'?'desenhar o percurso pelas ruas':'ordenar as empresas da rota';
  const hint=status===406?'A API rejeitou o formato da resposta (HTTP 406).':status===429?'Limite de consultas do serviço atingido (HTTP 429).':status===401||status===403?'A chave da API não autorizou esta operação.':status===404?'O serviço não encontrou um trajeto rodoviário entre esses pontos.':'Verifique o serviço de rotas e os endereços das empresas.';
  // Falhas do provedor não devem impedir a visualização das coordenadas já localizadas.
  // Sem geometria viária nem estimativas: é apenas um mapa de pontos, não uma rota calculada.
  return NextResponse.json({...common,order:located.map(s=>s.id),geometry:{type:'LineString',coordinates:[]},distance_m:null,duration_s:null,estimated:false,route_warning:'O mapa mostra somente as empresas localizadas. Não foi possível '+title+'. '+hint,stage,http_status:status},{headers:{'Cache-Control':'no-store'}});

 }
}
