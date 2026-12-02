'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Portal} from '@/components/portal';
import {StudioPageBanner} from '@/components/studio-page-banner';
import {FieldNavigationMap,type FieldPlan} from '@/components/field-navigation-map';
import {MapPin,RefreshCw,ShieldCheck} from 'lucide-react';
import '../campo/jornada.css';
import {locationPollDelay} from '@/lib/operation-pacing';
import {hasCoordinates} from '@/lib/horizon-field';
type Agent={agent_id:string;route_id:string;name:string;campaign:string;lat:number;lon:number;accuracy_m:number;last_seen_at:string};
export default function Localizacoes(){
 const [items,setItems]=useState<Agent[]>([]),[error,setError]=useState(''),[updated,setUpdated]=useState(''),[loading,setLoading]=useState(true);
 const refreshRef=useRef<()=>void>(()=>{});
 useEffect(()=>{
  let active=true,pending=false,failures=0,delay=15000,timer:number|undefined,controller:AbortController|null=null;
  const eligible=()=>document.visibilityState==='visible'&&navigator.onLine;
  const schedule=()=>{window.clearTimeout(timer);if(active&&eligible())timer=window.setTimeout(load,delay)};
  const suspend=()=>{
   window.clearTimeout(timer);controller?.abort('suspended');
   if(active){setItems([]);setUpdated('');setLoading(false);setError(navigator.onLine?'Monitoramento pausado.':'Sem conexão. As posições anteriores foram ocultadas.')}
  };
  const load=()=>{
   if(!active||pending||!eligible())return;
   window.clearTimeout(timer);pending=true;setLoading(true);
   const request=new AbortController();controller=request;
   const deadline=window.setTimeout(()=>request.abort('timeout'),15000);
   void fetch('/api/campo/localizacao',{cache:'no-store',signal:request.signal}).then(async r=>{
    const d=await r.json();if(!r.ok)throw Error(d.error||'Não foi possível consultar o GPS.');
    if(active&&!request.signal.aborted&&eligible()){
     const rows:Agent[]=Array.isArray(d.items)?d.items.filter((x:Agent)=>hasCoordinates(x)&&Number.isFinite(Date.parse(x.last_seen_at))&&Date.now()-Date.parse(x.last_seen_at)<120000):[];
     setItems(rows);setUpdated(new Date().toLocaleTimeString('pt-BR'));setError('');failures=0;delay=locationPollDelay(rows.length,0);
    }
   }).catch(e=>{
    if(active&&request.signal.reason!=='suspended'){
     setItems([]);setUpdated('');failures++;delay=locationPollDelay(0,failures);
     setError(request.signal.reason==='timeout'?'A consulta demorou demais. Tente novamente.':e instanceof Error?e.message:'Não foi possível consultar o GPS.');
    }
   }).finally(()=>{
    window.clearTimeout(deadline);pending=false;
    if(active){setLoading(false);if(request.signal.reason==='suspended'&&eligible())load();else schedule()}
   });
  };
  const onVisibility=()=>{if(eligible())load();else suspend()};
  refreshRef.current=load;onVisibility();
  document.addEventListener('visibilitychange',onVisibility);window.addEventListener('offline',suspend);window.addEventListener('online',onVisibility);
  return()=>{active=false;window.clearTimeout(timer);controller?.abort('suspended');document.removeEventListener('visibilitychange',onVisibility);window.removeEventListener('offline',suspend);window.removeEventListener('online',onVisibility);refreshRef.current=()=>{}};
 },[]);
 // Expire each displayed position independently of HTTP refresh/backoff.
 useEffect(()=>{
  if(!items.length)return;
  const expires=Math.min(...items.map(x=>Date.parse(x.last_seen_at)+120000));
  const timer=window.setTimeout(()=>{setItems(old=>old.filter(x=>Date.now()-Date.parse(x.last_seen_at)<120000))},Math.max(0,expires-Date.now()));
  return()=>window.clearTimeout(timer);
 },[items]);
 const plan=useMemo<FieldPlan>(()=>({order:items.map(x=>x.agent_id),points:items.map(x=>({id:x.agent_id,lat:Number(x.lat),lon:Number(x.lon)})),geometry:{type:'LineString',coordinates:[]}}),[items]);
 return <Portal title="Equipe em campo" subtitle="Localização atual compartilhada voluntariamente durante a jornada.">
 <StudioPageBanner eyebrow="EQUIPE EM CAMPO" title="Acompanhe com respeito à privacidade." description="Posições compartilhadas com consentimento e exibidas apenas durante a jornada." icon={MapPin}/>
 <section className="panel"><div className="panel-title"><div><small>ACOMPANHAMENTO OPERACIONAL</small><h2>Quem está com GPS ativo?</h2></div><MapPin size={23}/></div>
 <div className="field-privacy"><ShieldCheck size={22}/><span>O mapa mostra somente a última posição recebida há menos de dois minutos. Não exibe trajetos históricos, agentes sem consentimento ou quem interrompeu o compartilhamento. Atualização a cada 15 segundos com GPS ativo e a cada minuto quando não houver agentes. A consulta é pausada sem conexão ou com a aba oculta.</span></div>
 {error&&<p className="field-error" role="alert">{error}</p>}
 <div style={{display:'flex',gap:10,justifyContent:'space-between',flexWrap:'wrap',alignItems:'center',margin:'18px 0'}}>
 <strong style={{fontSize:19}}>{error?'GPS indisponível':loading&&!updated?'Consultando GPS…':items.length+' agente(s) com sinal recente'}</strong>
 <button className="button secondary" type="button" disabled={loading} onClick={()=>refreshRef.current()}><RefreshCw size={17}/> Atualizar</button>
 </div>
 {items.length?<><FieldNavigationMap plan={plan} compact kind="agent"/><div style={{display:'grid',gap:12,marginTop:18}}>{items.map((x,i)=><div key={x.agent_id} style={{padding:16,border:'1px solid var(--line)',borderRadius:13,display:'flex',gap:13,alignItems:'start'}}>
 <span style={{background:'#ed6c28',borderRadius:'100%',width:38,height:38,color:'white',fontWeight:800,display:'inline-flex',justifyContent:'center',alignItems:'center',flexShrink:0}}>{i+1}</span>
 <div><strong style={{fontSize:18}}>{x.name}</strong><p className="muted" style={{margin:'5px 0'}}>Campanha: {x.campaign}</p><small>Última localização: {new Date(x.last_seen_at).toLocaleTimeString('pt-BR')} · Precisão informada: ±{Math.round(Number(x.accuracy_m))} m</small></div></div>)}</div></>:!error&&!loading?<div className="empty"><div><MapPin size={35}/><strong>Sem localizações ativas agora</strong><p>Os agentes aparecem aqui somente após iniciarem o GPS na jornada e enquanto os sinais continuarem chegando.</p></div></div>:null}
 {updated&&<p className="muted" style={{marginTop:14}}>Última atualização da central: {updated}</p>}
 </section>
 </Portal>;
}
