'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {authClient} from '@/lib/auth/client';
import {clearBrowserVisitDrafts} from '@/lib/visit-draft';
import Link from 'next/link';
import {ArrowRight,CalendarDays,Camera,CheckCircle2,MapPin,RefreshCw,Route as RouteIcon,LogOut,Wallet,X,House,Settings,Navigation,Building2} from 'lucide-react';
import {Portal} from '@/components/portal';
import {useSurfaceMorph} from '@/components/use-surface-morph';
import {ConnectionNotice} from '@/components/connection-notice';
import {hasCoordinates} from '@/lib/horizon-field';
import {FieldNavigationMap,type FieldPlan} from '@/components/field-navigation-map';
import '../campo/equipe.css';
import '../campo/equipe-motion.css';
import '../campo/equipe-finish.css';

type AssignedRoute={id:string;route_date:string;status:string;campaign_name:string;stops:number;completed_stops:number;neighborhood_label?:string};
type PreviewStop={id:string;lat:number|null;lon:number|null;checkout_at?:string|null;trade_name?:string|null;legal_name?:string|null};
const formatDate=(d:string)=>String(d).slice(0,10).split('-').reverse().join('/');
export default function Agent(){
 const router=useRouter();
 const [routes,setRoutes]=useState<AssignedRoute[]>([]),[loading,setLoading]=useState(true);
 const [error,setError]=useState(''),[showRoutes,setShowRoutes]=useState(false),[retry,setRetry]=useState(0);
 const routesSurface=useRef<HTMLElement>(null);
 const captureRoutes=useSurfaceMorph(showRoutes,routesSurface);
 const [justCompleted,setJustCompleted]=useState(false);
 const fetchedAt=useRef(0),logoutFlight=useRef(false);
 const [logoutError,setLogoutError]=useState(''),[leaving,setLeaving]=useState(false),[previewError,setPreviewError]=useState('');
 async function logout(){if(logoutFlight.current||!window.confirm('Deseja sair da sua conta?'))return;logoutFlight.current=true;setLeaving(true);setLogoutError('');try{const result=await authClient.signOut();if(result.error)throw Error('Não foi possível sair da conta. Tente novamente.');clearBrowserVisitDrafts();router.replace('/login');router.refresh()}catch(e){setLogoutError(e instanceof Error?e.message:'Não foi possível sair da conta.')}finally{logoutFlight.current=false;setLeaving(false)}}
 useEffect(()=>{
  if(new URLSearchParams(window.location.search).get('finalizada')==='1'){
   setJustCompleted(true);
   window.history.replaceState(window.history.state,'',window.location.pathname);
  }
 },[]);
 useEffect(()=>{
  let alive=true;
  let controller:AbortController|null=null;
  const load=(force=false)=>{
   // Retornar do Waze ou de uma rota revalida o estado, sem depender de F5.
   if(!force&&Date.now()-fetchedAt.current<3000)return;
   fetchedAt.current=Date.now();
   controller?.abort();
   const request=new AbortController();controller=request;const timeout=window.setTimeout(()=>request.abort('timeout'),15000);
   void fetch('/api/rotas',{cache:'no-store',signal:request.signal}).then(async r=>{
    const d=await r.json();
    if(!r.ok)throw Error(d.error||'Não foi possível consultar suas rotas.');
    if(alive&&!request.signal.aborted){setRoutes(d.items||[]);setError('')}
   }).catch(e=>{
    if(alive&&(!request.signal.aborted||request.signal.reason==='timeout')){
     setRoutes([]);
     setError(request.signal.reason==='timeout'?'A consulta demorou demais. Tente novamente.':e instanceof Error?e.message:'Erro ao consultar rotas.');
    }
   }).finally(()=>{window.clearTimeout(timeout);if(alive&&(!request.signal.aborted||request.signal.reason==='timeout'))setLoading(false)});
  };
  const onResume=()=>{if(document.visibilityState==='visible')load()};
  load(true);
  window.addEventListener('focus',onResume);
  window.addEventListener('pageshow',onResume);
  document.addEventListener('visibilitychange',onResume);
  return()=>{
   alive=false;controller?.abort();
   window.removeEventListener('focus',onResume);
   window.removeEventListener('pageshow',onResume);
   document.removeEventListener('visibilitychange',onResume);
  };
 },[retry]);
 const active=useMemo(()=>routes.filter(r=>['published','in_progress'].includes(r.status)).sort((a,b)=>{
  const aRank=a.status==='in_progress'?0:1,bRank=b.status==='in_progress'?0:1;
  return aRank-bRank||a.route_date.localeCompare(b.route_date);
 }),[routes]);
 const next=active[0],nextId=next?.id;
 const [preview,setPreview]=useState<{id:string;stops:PreviewStop[]}|null>(null);
 useEffect(()=>{
  if(!nextId){setPreview(null);setPreviewError('');return;}
  setPreview(null);setPreviewError('');
  const controller=new AbortController();const deadline=window.setTimeout(()=>controller.abort('timeout'),15000);
  void fetch('/api/campo/'+encodeURIComponent(nextId),{cache:'no-store',signal:controller.signal}).then(async r=>{if(!r.ok)throw Error('Mapa indisponível');const d=await r.json();if(!controller.signal.aborted&&Array.isArray(d.stops))setPreview({id:nextId,stops:d.stops});}).catch(()=>{if(!controller.signal.aborted||controller.signal.reason==='timeout'){setPreview(null);setPreviewError('Não foi possível carregar as paradas. Atualize a agenda para tentar novamente.')}}).finally(()=>window.clearTimeout(deadline));
  return()=>{window.clearTimeout(deadline);controller.abort()};
 },[nextId,next?.stops,next?.completed_stops,retry]);
 const routeStops=preview?.id===nextId?preview?.stops:undefined;
 const previewPlan=useMemo<FieldPlan|null>(()=>{const points=(routeStops||[]).filter(hasCoordinates).map(s=>({id:s.id,lat:Number(s.lat),lon:Number(s.lon)}));return points.length?{order:points.map(s=>s.id),points,geometry:{type:'LineString',coordinates:[]}}:null;},[routeStops]);
 const complete=next?Math.max(0,Math.min(next.stops,next.completed_stops||0)):0;
 const remaining=next?Math.max(0,next.stops-complete):0;
 const nextStop=routeStops?.find(s=>!s.checkout_at);
 const missingCount=routeStops?.filter(s=>!s.checkout_at&&!hasCoordinates(s)).length;
 const doneIds=useMemo(()=>routeStops?.filter(s=>s.checkout_at).map(s=>s.id)||[],[routeStops]);

 useEffect(()=>{
  if(!showRoutes)return;
  const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape')setShowRoutes(false)};
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 },[showRoutes]);
 return <Portal title="Minha equipe" immersive>
  <section className="crew-root crew-home mobility-home" aria-label="Jornada da equipe">
   <div className="mobility-shell">
    <header className="mobility-header"><div className="mobility-brand"><span className="mobility-brand-icon"><Navigation size={21}/></span><span><strong>Campo</strong><small>SindPetshop-SP</small></span></div><button className="mobility-icon-button" type="button" aria-label="Atualizar rotas" title="Atualizar rotas" onClick={()=>{setLoading(true);setRetry(v=>v+1)}} disabled={loading}><RefreshCw size={20}/></button><Link className="mobility-icon-button" href="/configuracoes" aria-label="Meu perfil"><Settings size={20}/></Link></header>
    <ConnectionNotice onReconnect={()=>setRetry(v=>v+1)}/>
    <div className="mobility-intro"><div><span className="mobility-kicker"><span/> Operação de campo</span><h1>Minha<br/>jornada.</h1><p>{loading?'Consultando sua agenda.':next?'Sua próxima rota está aqui.':'Acompanhe as rotas liberadas pela central.'}</p></div><div className="mobility-date"><CalendarDays size={20}/><span>{next?formatDate(next.route_date):'Agenda'}</span></div></div>
    {logoutError&&<p className="mobility-feedback" role="alert">{logoutError}</p>}
    {previewError&&!error&&<div className="mobility-feedback" role="alert">{previewError} <button type="button" onClick={()=>setRetry(v=>v+1)}>Atualizar agenda</button></div>}
    {error&&<div className="mobility-feedback" role="alert"><strong>Não foi possível carregar as rotas.</strong><p>{error}</p><button type="button" onClick={()=>{setLoading(true);setRetry(v=>v+1)}}>Tentar novamente <RefreshCw size={16}/></button></div>}
    {loading?<div className="mobility-empty" role="status"><RefreshCw size={28}/><h2>Preparando sua jornada</h2><p>Consultando a central de operações.</p></div>:!error&&next?<div className="mobility-grid">
     <div className="mobility-map-card"><div className="mobility-map-content">{previewPlan?<FieldNavigationMap plan={previewPlan} targetId={nextStop?.id} completedIds={doneIds} immersive/>:<div className="mobility-map-empty"><MapPin size={42}/><span>{previewError?'Mapa indisponível':routeStops?'Confirme os endereços para navegar':'Carregando paradas…'}</span></div>}</div><div className="mobility-map-top"><span>{next.status==='in_progress'?'Em andamento':missingCount?'Endereços pendentes':routeStops?.length?'Rota atribuída':'Verificando paradas'}</span><span>{previewPlan?'Pontos da rota':'Rota atribuída'}</span></div><div className="mobility-map-info"><div><small>SEU PERCURSO</small><h2>{next.campaign_name||'Rota de campo'}</h2><p>{next.neighborhood_label||'Região atribuída pela central'}</p></div><Link href={'/campo/'+next.id} aria-label="Abrir percurso"><ArrowRight size={23}/></Link></div></div>
     <div className="mobility-route-controls"><Link className="mobility-cta" href={'/campo/'+next.id}><span><strong>{next.status==='in_progress'?'Continuar jornada':missingCount?'Conferir percurso':'Abrir jornada'}</strong><small>{nextStop?.trade_name||nextStop?.legal_name||'Ver próxima parada'}</small></span><span className="mobility-cta-arrow"><ArrowRight size={24}/></span></Link>
     {Boolean(missingCount)&&<div className="horizon-home-warning" role="status"><MapPin size={18}/><span>{missingCount} {missingCount===1?'endereço precisa':'endereços precisam'} de confirmação. Confira antes de sair.</span></div>}<div className="mobility-stats"><div><Building2 size={22}/><strong>{next.stops}</strong><span>Empresas na rota</span></div><div><CheckCircle2 size={22}/><strong>{complete}</strong><span>Visitas concluídas</span></div></div>
     <div className="mobility-progress"><div><strong>{remaining} {remaining===1?'parada restante':'paradas restantes'}</strong><span>{next.stops?Math.round(complete/next.stops*100):0}%</span></div><progress max={Math.max(1,next.stops)} value={complete} aria-label="Progresso da rota"/></div>
     {active.length>1&&<button className="mobility-all-routes" type="button" onClick={event=>{captureRoutes(event.currentTarget);setShowRoutes(true)}}><RouteIcon size={19}/> Ver minhas {active.length} rotas <ArrowRight size={18}/></button>}
     </div>
    </div>:!error?<div className="mobility-empty" role="status"><CheckCircle2 size={32}/><h2>{justCompleted?'Jornada concluída.':'Sem rota disponível.'}</h2><p>{justCompleted?'Seus registros foram enviados à central.':'Quando a central liberar uma rota, ela aparecerá aqui.'}</p><button type="button" onClick={()=>{setLoading(true);setRetry(v=>v+1)}}>Atualizar agenda <RefreshCw size={17}/></button></div>:null}
    <div className="mobility-tools"><h2>Seu espaço de trabalho</h2><div><Link href="/visitas"><span><Camera size={21}/></span><div><strong>Minhas visitas</strong><small>Histórico e registros</small></div><ArrowRight size={18}/></Link><Link href="/reembolsos"><span><Wallet size={21}/></span><div><strong>Despesas</strong><small>Reembolsos e comprovantes</small></div><ArrowRight size={18}/></Link></div></div>
    <nav className="mobility-dock" aria-label="Navegação do agente"><Link href="/agente" aria-current="page"><span><House size={22}/></span>Início</Link><Link href="/rotas"><span><RouteIcon size={22}/></span>Rotas</Link><Link href="/visitas"><span><Camera size={22}/></span>Visitas</Link><Link href="/reembolsos"><span><Wallet size={22}/></span>Despesas</Link><button type="button" disabled={leaving} onClick={()=>void logout()}><span><LogOut size={22}/></span>Sair</button></nav>
   </div>
   {showRoutes&&<div className="crew-dialog-backdrop crew-animated-backdrop"><section ref={routesSurface} className="crew-dialog motion-morph-surface" role="dialog" aria-modal="true" aria-labelledby="crew-routes-title"><button type="button" className="crew-dialog-x" onClick={()=>setShowRoutes(false)} aria-label="Fechar"><X size={21}/></button><h2 id="crew-routes-title">Escolha uma rota</h2><div className="crew-route-options">{active.map(r=><Link key={r.id} href={'/campo/'+r.id} className="crew-route-option"><MapPin size={21}/><span><strong>{r.campaign_name}</strong><small>{formatDate(r.route_date)} · {r.stops} paradas · {r.status==='in_progress'?'Em andamento':'Disponível'}</small></span><ArrowRight size={18}/></Link>)}</div></section></div>}
  </section>
 </Portal>;
}
