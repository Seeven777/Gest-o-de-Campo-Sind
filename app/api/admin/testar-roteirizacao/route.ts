import {NextResponse} from 'next/server';
import {currentIdentity} from '@/lib/access';
import {HEIGIT_ENDPOINTS,routingFailure} from '@/lib/heigit-endpoints';
import {isConfiguredService} from '@/lib/release-readiness';
import {roadMapPoints} from '@/lib/field-map-direction';
export const dynamic='force-dynamic';
export const maxDuration=25;
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(req:Request){
 const u=await currentIdentity();if(!u)return json({error:'Entre em sua conta.'},401);
 if(u.role!=='admin')return json({error:'Acesso administrativo necessário.'},403);
 const origin=req.headers.get('origin');if(origin&&origin!==new URL(req.url).origin)return json({error:'Origem inválida.'},403);
 const key=process.env.OPENROUTESERVICE_API_KEY;
 if(!key||!isConfiguredService(key,'routing'))return json({ok:false,message:'Credencial de roteirização não configurada.'},503);
 try{
  // Dois pontos públicos fixos em São Paulo: não envia dados de funcionários ou empresas.
  const r=await fetch(HEIGIT_ENDPOINTS.directions,{method:'POST',headers:{Authorization:key,Accept:'application/geo+json','Content-Type':'application/json'},body:JSON.stringify({coordinates:[[-46.635,-23.551],[-46.642,-23.550]],language:'pt',instructions:true}),cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!r.ok)return json({ok:false,message:routingFailure(r.status),providerStatus:r.status},502);
  const d=await r.json();const f=d?.features?.[0],summary=f?.properties?.summary;
  if(f?.geometry?.type!=='LineString'||!Array.isArray(f.geometry.coordinates)||roadMapPoints(f.geometry.coordinates).length<2||!Number.isFinite(summary?.distance)||summary.distance<=0||!Number.isFinite(summary?.duration)||summary.duration<=0)return json({ok:false,message:'O provedor não retornou um percurso válido.'},502);
  const steps=f.properties?.segments?.flatMap((s:{steps?:unknown[]})=>s.steps||[])||[];
  if(!steps.length)return json({ok:false,message:'O percurso retornou sem instruções de navegação.'},502);
  return json({ok:true,message:'Conexão confirmada: percurso viário e instruções recebidos.',distance_m:summary.distance,steps:steps.length});
 }catch{return json({ok:false,message:'Não foi possível comunicar com o provedor dentro do tempo limite.'},503)}
}
