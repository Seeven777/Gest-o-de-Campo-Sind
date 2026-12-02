'use client';
import {useEffect,useMemo,useState} from 'react';
import Link from 'next/link';
import {Activity,ArrowRight,Building2,CheckCircle2,Clock3,MapPin,Navigation,RefreshCw,Route,Search,X,AlertTriangle} from 'lucide-react';
import {FieldNavigationMap,type FieldPlan} from '@/components/field-navigation-map';
import {hasCoordinates} from '@/lib/horizon-field';
import {OperationalAttention,type OperationalStats} from '@/components/operational-attention';
import {centralPollDelay} from '@/lib/operation-pacing';
type RouteRow={id:string;route_date:string;status:string;name:string;agent:string;total:number;completed:number;missing:number;city:string};
type Agent={id:string;route_id:string;name:string;last_seen_at:string;lat:number;lon:number;accuracy_m:number|null};
type EventRow={kind:string;id:string;at:string;title:string;detail:string;route_id:string|null};
type Snapshot={routes:RouteRow[];agents:Agent[];events:EventRow[];stats:OperationalStats;updated_at:string};
type Stop={id:string;trade_name?:string;legal_name:string;street?:string;street_number?:string;city?:string;lat:number|null;lon:number|null;completed:boolean};
const fmt=(v:number)=>Number(v).toLocaleString('pt-BR');
const date=(v:string)=>v.slice(0,10).split('-').reverse().join('/');
const clock=(v:string)=>new Date(v).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'});
const status=(v:string)=>(({draft:'Rascunho',published:'Publicada',in_progress:'Em campo',completed:'Concluída'} as Record<string,string>)[v]||v);
const eventLabel=(v:string)=>v==='visit'?'Visita concluída':v==='discovery'?'Empresa encontrada':'Rota criada';
export function HorizonCommandCenter(){
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null),[error,setError]=useState(''),[tick,setTick]=useState(0),[filter,setFilter]=useState('all'),[query,setQuery]=useState(''),[selected,setSelected]=useState<string|null>(null);
 const [details,setDetails]=useState<{id:string;stops:Stop[]}|null>(null),[detailError,setDetailError]=useState('');
 useEffect(()=>{
  let active=true;let controller:AbortController|null=null;let pending=false;let timer:number|undefined;let delay=30000,failures=0;
  const schedule=()=>{window.clearTimeout(timer);if(active&&document.visibilityState==='visible'&&navigator.onLine)timer=window.setTimeout(load,delay)};
  const load=()=>{if(!active||pending)return;window.clearTimeout(timer);if(document.visibilityState==='hidden'||!navigator.onLine){return;}pending=true;controller=new AbortController();
   const request=controller,deadline=window.setTimeout(()=>request.abort(),15000);
   void fetch('/api/horizon',{cache:'no-store',signal:request.signal}).then(async r=>{
    if(r.status===401||r.status===403){if(active){setSnapshot(null);setDetails(null);setSelected(null)}throw Error('Acesso à central não autorizado.');}
    const d=await r.json();if(!r.ok)throw Error(d.error||'Não foi possível consultar a central.');if(active){setSnapshot(d);setError('');failures=0;delay=centralPollDelay(Number(d.stats?.active_routes||0),0,Number(d.agents?.length||0));}
   }).catch(e=>{if(active){failures++;delay=centralPollDelay(0,failures,0);setError(request.signal.aborted?'A consulta demorou demais.':e instanceof Error?e.message:'Central indisponível')}}).finally(()=>{window.clearTimeout(deadline);pending=false;schedule()});
  };
  const pause=()=>{window.clearTimeout(timer);controller?.abort();if(active)setError(navigator.onLine?'Atualização pausada':'Sem conexão com a central')};
  const onVisibility=()=>{if(document.visibilityState==='hidden')pause();else load()};
  load();document.addEventListener('visibilitychange',onVisibility);window.addEventListener('online',load);window.addEventListener('offline',pause);
  return()=>{active=false;controller?.abort();window.clearTimeout(timer);document.removeEventListener('visibilitychange',onVisibility);window.removeEventListener('online',load);window.removeEventListener('offline',pause)};
 },[tick]);
 const selectedRoute=snapshot?.routes.find(r=>r.id===selected);
 const detailVersion=selectedRoute?[selectedRoute.status,selectedRoute.total,selectedRoute.completed,selectedRoute.missing,Math.floor(Date.parse(snapshot!.updated_at)/120000)].join(':'):null;
 useEffect(()=>{
  if(!selected||!detailVersion||error||!navigator.onLine)return;
  const ctrl=new AbortController();const deadline=window.setTimeout(()=>ctrl.abort('timeout'),15000);
  void fetch('/api/rotas/'+encodeURIComponent(selected),{signal:ctrl.signal,cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error||'Detalhes indisponíveis');if(!ctrl.signal.aborted){setDetails({id:selected,stops:d.stops||[]});setDetailError('')}}).catch(e=>{if(!ctrl.signal.aborted||ctrl.signal.reason==='timeout'){setDetails(null);setDetailError(ctrl.signal.reason==='timeout'?'A consulta das paradas demorou demais.':e instanceof Error?e.message:'Falha na consulta')}}).finally(()=>window.clearTimeout(deadline));
  return()=>{window.clearTimeout(deadline);ctrl.abort()};
 },[selected,tick,detailVersion,error]);
 const stops=!error&&selectedRoute&&details?.id===selected?details.stops:null;
 const matching=(snapshot?.routes||[]).filter(r=>(filter==='all'||(filter==='missing'?r.missing>0:r.status==='in_progress'))&&[r.name,r.agent,r.city].join(' ').toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR')));
 // Hide previous positions after failed refresh; a stale snapshot is not a live GPS signal.
 const visibleAgents=(error?[]:snapshot?.agents||[]).filter(a=>hasCoordinates(a)&&(!selected||a.route_id===selected));
 // No selected route: GPS consent + freshness from the server. Selected route: actual company points.
 const coords=selected?(stops||[]).filter(hasCoordinates).map(s=>({id:s.id,lat:Number(s.lat),lon:Number(s.lon)})):visibleAgents.map(a=>({id:a.id,lat:Number(a.lat),lon:Number(a.lon)}));
 const coordsKey=JSON.stringify(coords);
 const plan=useMemo<FieldPlan|null>(()=>{const points=JSON.parse(coordsKey) as FieldPlan['points'];return points.length?{order:points.map(p=>p.id),points,geometry:{type:'LineString',coordinates:[]}}:null},[coordsKey]);
 const currentAgent=visibleAgents[0];
 const n=(v:number|undefined)=>v===undefined?'—':fmt(v);
 return <section className="horizon-command" aria-label="Operação atual">
  <div className="horizon-livebar"><div><span className="horizon-live-icon"><Activity size={19}/></span><div><strong>Operação atual</strong><small>{error?'Última consulta falhou':snapshot?'Atualizado às '+clock(snapshot.updated_at)+' · a cada '+((snapshot.stats.active_routes>0||snapshot.agents.length>0)?'30':'60')+' s':'Consultando dados da central'}</small></div></div><button type="button" className="horizon-refresh" onClick={()=>setTick(v=>v+1)} aria-label="Atualizar operação"><RefreshCw size={17}/></button></div>
  {error&&<p className="horizon-error" role="alert">{error}. Os dados anteriores podem estar desatualizados.</p>}
  <div className="horizon-pulse"><div><Navigation size={17}/><span>GPS recente</span><strong>{error?'—':n(snapshot?.agents.length)}</strong></div><div><Route size={17}/><span>Rotas em andamento</span><strong>{n(snapshot?.stats.active_routes)}</strong></div><Link href="/visitas"><CheckCircle2 size={17}/><span>Visitas hoje</span><strong>{n(snapshot?.stats.visits_today)}</strong></Link><Link href="/validacoes"><AlertTriangle size={17}/><span>Para validar</span><strong>{n(snapshot?.stats.review_pending)}</strong></Link></div>
  <OperationalAttention stats={snapshot?.stats} stale={!!error}/>
  <div className="horizon-workspace">
   <div className="horizon-map-area"><div className="horizon-map-head"><div><small>MONITORAMENTO TERRITORIAL</small><h2>{selectedRoute?.name||'Equipe em campo'}</h2></div>{selected&&<button type="button" aria-label="Limpar seleção" onClick={()=>{setSelected(null);setDetailError('')}}><X size={20}/></button>}</div>
    <div className="horizon-real-map">{plan?<FieldNavigationMap plan={plan} compact immersive kind={selected?'stop':'agent'} completedIds={stops?.filter(s=>s.completed).map(s=>s.id)||[]} current={selected&&currentAgent&&currentAgent.accuracy_m!=null?{lat:Number(currentAgent.lat),lon:Number(currentAgent.lon),accuracy:Number(currentAgent.accuracy_m)}:null} follow={false}/>:<div className="horizon-map-zero"><MapPin size={38}/><strong>{selected?'Sem pontos confirmados':error?'GPS não atualizado':snapshot?'Nenhum GPS recente':'Carregando mapa'}</strong><span>{selected?'Confira os endereços no painel da rota.':'Os agentes aparecem durante o compartilhamento autorizado da jornada.'}</span></div>}</div>
    <div className="horizon-map-foot"><span>{selected?'Pontos cadastrados · sem traçado viário':error?'Posições ocultas após falha na consulta':'Posições recebidas nos últimos 2 minutos'}</span><Link href="/localizacoes">Monitoramento <ArrowRight size={15}/></Link></div>
   </div>
   <aside className="horizon-inspector">
    {selectedRoute?<><div className="horizon-panel-title"><div><small>ROTA SELECIONADA</small><h2>{selectedRoute.name}</h2></div><button type="button" aria-label="Voltar à atividade" onClick={()=>{setSelected(null);setDetailError('')}}><X size={20}/></button></div><p className="horizon-muted">{selectedRoute.agent} · {date(selectedRoute.route_date)} · {status(selectedRoute.status)}</p><div className="horizon-route-progress"><strong>{selectedRoute.completed}/{selectedRoute.total} visitas</strong><progress max={Math.max(1,selectedRoute.total)} value={selectedRoute.completed}/></div>{selectedRoute.missing>0&&<div className="horizon-alert"><AlertTriangle size={16}/>{selectedRoute.missing} paradas sem coordenadas</div>}{detailError&&<p role="alert" className="horizon-error">{detailError}</p>}<div className="horizon-stop-list">{stops?stops.map(s=><div key={s.id}><span className="horizon-event-icon">{s.completed?<CheckCircle2 size={17}/>:<MapPin size={17}/>}</span><div><strong>{s.trade_name||s.legal_name}</strong><small>{[s.street,s.street_number,s.city].filter(Boolean).join(', ')||'Endereço indisponível'}</small>{!hasCoordinates(s)&&<small className="horizon-missing">Coordenadas pendentes</small>}</div></div>):<p className="horizon-muted">Consultando paradas…</p>}</div><Link className="horizon-inspector-link" href={'/rotas/'+selectedRoute.id}>Abrir planejamento <ArrowRight size={17}/></Link></>:
    <><div className="horizon-panel-title"><div><small>REGISTROS REAIS</small><h2>Atividade recente</h2></div><Clock3 size={21}/></div><div className="horizon-feed">{snapshot?.events.length?snapshot.events.map(e=><div key={e.kind+e.id}><span className="horizon-event-icon">{e.kind==='visit'?<CheckCircle2 size={18}/>:e.kind==='discovery'?<Building2 size={18}/>:<Route size={18}/>}</span><div><small>{eventLabel(e.kind)} · {clock(e.at)}</small><strong>{e.title}</strong><small>{e.detail} · {date(e.at)}</small></div>{e.route_id&&snapshot.routes.some(r=>r.id===e.route_id)&&<button type="button" aria-label="Inspecionar rota" onClick={()=>{setSelected(e.route_id);setDetailError('')}}><ArrowRight size={17}/></button>}</div>):<p className="horizon-muted">{snapshot?'Nenhum evento registrado.':'Carregando atividade…'}</p>}</div></>}
   </aside>
  </div>
  <div className="horizon-route-board"><div className="horizon-panel-title"><div><small>AGENDA E PENDÊNCIAS</small><h2>Rotas operacionais</h2></div><Link href="/rotas">Todas as rotas <ArrowRight size={16}/></Link></div><div className="horizon-route-filter"><label><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar nas rotas carregadas" aria-label="Buscar rota, cidade ou agente"/></label><div>{[['all','Todas'],['active','Em campo'],['missing','Sem coordenadas']].map(([id,label])=><button type="button" key={id} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</button>)}</div></div>
   <div className="horizon-route-list">{matching.map(r=><button type="button" key={r.id} aria-pressed={selected===r.id} onClick={()=>{setSelected(r.id);setDetailError('')}}><span className="horizon-route-icon"><Route size={20}/></span><span><strong>{r.name}</strong><small>{r.agent} · {r.city||'Região não informada'}</small></span><span className="horizon-route-state"><small>{date(r.route_date)}</small><strong>{status(r.status)}</strong></span><span className="horizon-route-progress-mini"><strong>{r.completed}/{r.total}</strong><progress max={Math.max(1,r.total)} value={r.completed}/></span>{r.missing>0&&<span className="horizon-missing"><AlertTriangle size={15}/> {r.missing}</span>}<ArrowRight size={18}/></button>)}{!matching.length&&<p className="horizon-muted">{snapshot?'Nenhuma rota neste filtro.':'Consultando rotas…'}</p>}</div>
   {snapshot&&snapshot.stats.unidentified>0&&<Link className="horizon-alert" href="/empresas"><Building2 size={18}/>{snapshot.stats.unidentified} descobertas aguardam identificação do CNPJ <ArrowRight size={16}/></Link>}
  </div>
 </section>
}
