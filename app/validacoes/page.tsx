'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Portal} from '@/components/portal';
import {StudioPageBanner} from '@/components/studio-page-banner';
import {CentralBreakRequests} from '@/components/central-break-requests';
import {ClipboardCheck,Camera,Check,RotateCcw,XCircle,ShieldCheck} from 'lucide-react';
type Row={id:string;legal_name:string;cnpj:string|null;city:string;agent_name:string;result:string;notes:string|null;review_status:string;operating_status:string|null;signage_status:string|null;regularity_note:string|null;address_match:string|null;pet_activity_match:string|null;worker_count:number|null;accuracy_m:number|null;distance_m:number|null;evidence_id:string|null};
const operating:Record<string,string>={operating:'Funcionando',closed:'Fechada',moved:'Mudou de endereço',unknown:'Não confirmado'};
const regularity:Record<string,string>={none_observed:'Nenhuma situação preocupante aparente',attention:'Situação que exige atenção',not_evaluated:'Não foi possível avaliar'};
export default function Validacoes(){
 const [rows,setRows]=useState<Row[]>([]),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(''),[reasons,setReasons]=useState<Record<string,string>>({}),[loading,setLoading]=useState(true),[listError,setListError]=useState(''),[total,setTotal]=useState(0);
 const flight=useRef(false),epoch=useRef(0);
 const load=useCallback(async()=>{const version=++epoch.current;setLoading(true);setListError('');try{const r=await fetch('/api/validacoes',{cache:'no-store',signal:AbortSignal.timeout(15000)});const d=await r.json();if(!r.ok)throw Error(d.error||'Falha na consulta.');if(version===epoch.current){setRows(d.items||[]);setTotal(Number(d.total??d.items?.length??0));}}catch(e){if(version===epoch.current){setRows([]);setListError(e instanceof Error?e.message:'Falha na consulta.')}}finally{if(version===epoch.current)setLoading(false)}},[]);
 useEffect(()=>{void load();return()=>{epoch.current++}},[load]);
 async function decide(id:string,decision:string){
  if(flight.current||loading||listError)return;flight.current=true;setBusy(id);setError('');setNotice('');
  try{
   const r=await fetch('/api/validacoes',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,decision,reason:reasons[id]||''})});
   const d=await r.json();if(!r.ok)throw Error(d.error||'Falha na validação');
   setNotice(d.cleanup_pending?'Decisão registrada, mas o arquivo ainda aguarda a rotina automática de exclusão.':'Análise registrada. A foto foi removida quando aplicável.');
   setRows(old=>old.filter(x=>x.id!==id));setTotal(n=>Math.max(0,n-1));setReasons(old=>{const next={...old};delete next[id];return next});await load();
  }catch(e){setError(e instanceof Error?e.message:'Falha na operação')}
  finally{flight.current=false;setBusy('')}
 }
 const pending=rows.filter(x=>x.review_status==='pending');
 return <Portal title="Central de validação" subtitle="Confira foto, localização e respostas antes de aprovar cada visita.">
 <StudioPageBanner eyebrow="CONFERÊNCIA DE CAMPO" title="Decisões com evidência." description="Revise as visitas pendentes e registre a decisão com segurança." icon={ClipboardCheck}/>
 <CentralBreakRequests/>
 <section className="panel" style={{marginBottom:20}}>
 <div className="panel-title"><div><small>CONFERÊNCIA DAS VISITAS</small><h2>{loading?'Consultando fila…':listError?'Fila indisponível':total+' visita(s) aguardando análise'}</h2></div><ClipboardCheck size={23}/></div>
 <p className="muted" style={{fontSize:13,lineHeight:1.6}}>Confira a evidência e decida. Fotos são temporárias e sua exclusão é solicitada após a decisão.</p>
 {listError&&<div role="alert" className="error">{listError} <button type="button" className="button secondary" disabled={!!busy||loading} onClick={()=>void load()}>Tentar novamente</button></div>}{error&&<p role="alert" className="error">{error}</p>}{notice&&<p role="status" className="success">{notice}</p>}
 <div className="ops-review-list" style={{display:'grid',gap:18,marginTop:22}}>
 {total>pending.length&&!loading&&!listError&&<p className="muted">Exibindo as {pending.length} visitas pendentes mais antigas. A fila avança após cada decisão.</p>}
 {pending.map(x=><article className="ops-review-card" key={x.id} style={{border:'1px solid var(--line)',borderRadius:17,padding:20,display:'grid',gap:15}}>
  <div><strong style={{fontSize:22}}>{x.legal_name}</strong><p className="muted" style={{margin:'6px 0',fontSize:13}}>{x.city} · {x.agent_name}</p></div>
  {x.evidence_id?<div style={{maxWidth:620}}><div style={{display:'flex',alignItems:'center',gap:9,marginBottom:9,fontSize:16,fontWeight:700}}><Camera size={19}/> Foto da fachada</div>
   <a href={'/api/campo/foto/'+x.evidence_id} target="_blank" rel="noopener noreferrer" title="Ampliar fotografia em uma nova aba autenticada">
    <img src={'/api/campo/foto/'+x.evidence_id} alt={'Fachada registrada durante a visita a '+x.legal_name} style={{display:'block',width:'100%',maxHeight:360,objectFit:'contain',background:'#f3f4f2',borderRadius:12,border:'1px solid var(--line)'}}/>
   </a><p className="muted" style={{fontSize:13}}>Clique na imagem para ampliar. O arquivo não permanecerá após a decisão.</p></div>
   :<div style={{padding:15,background:'#fff8eb',borderRadius:10,color:'#8b632f'}}><Camera size={19} style={{verticalAlign:'middle'}}/> Sem fotografia disponível (visita antiga ou prazo de retenção encerrado).</div>}
  <div className="ops-review-priority"><strong>Funcionamento</strong><span>{operating[x.operating_status||'']||x.result||'Não informado'}</span></div>
  <div className="ops-review-priority"><strong>Trabalhadores no local</strong><span>{x.worker_count??'Não informado'}</span></div>
  <details className="ops-review-details"><summary>Ver respostas completas e conferências</summary>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(210px,1fr))',gap:11}}>
   <div><small className="muted">Funcionamento</small><div style={{fontSize:17,fontWeight:700}}>{operating[x.operating_status||'']||x.result||'Não informado'}</div></div>
   <div><small className="muted">Identificação visível</small><div style={{fontSize:17,fontWeight:700}}>{x.signage_status==='yes'?'Sim':x.signage_status==='no'?'Não':'Não informado'}</div></div>
   <div><small className="muted">Endereço corresponde ao cadastro?</small><div style={{fontSize:17,fontWeight:700}}>{x.address_match==='yes'?'Sim':x.address_match==='no'?'Não':x.address_match==='unknown'?'Não foi possível verificar':'Não informado'}</div></div>
   <div><small className="muted">Atividade ligada ao setor pet?</small><div style={{fontSize:17,fontWeight:700}}>{x.pet_activity_match==='yes'?'Sim':x.pet_activity_match==='no'?'Não':x.pet_activity_match==='unknown'?'Não foi possível verificar':'Não informado'}</div></div>
   <div><small className="muted">Condições observadas</small><div style={{fontSize:17,fontWeight:700}}>{regularity[x.regularity_note||'']||'Não informadas'}</div></div>
  </div>
  <p className="muted">CNPJ: {x.cnpj||'Pendente de identificação pela central'}</p>
  </details>
  {x.notes&&<div><strong>Observações do agente</strong><p style={{fontSize:16,marginTop:8,whiteSpace:'pre-wrap'}}>{x.notes}</p></div>}
  {x.distance_m!==null?<div style={{fontSize:15,color:x.distance_m>500?'#a25320':'#315e4b'}}>
    Localização de chegada a aproximadamente <strong>{Math.round(x.distance_m)} m</strong> da coordenada da empresa · precisão do GPS: ±{x.accuracy_m===null?'não informada':Math.round(Number(x.accuracy_m))} m.
    <p className="muted" style={{fontSize:13,marginTop:5}}>A geocodificação pode ser aproximada. Essa distância não comprova nem invalida a visita isoladamente.</p>
   </div>:<p className="muted">Comparação entre GPS e endereço ainda não disponível.</p>}
  <div><label htmlFor={'reason-'+x.id} style={{fontWeight:700,fontSize:14}}>Motivo (obrigatório para ajuste ou recusa)</label>
  <textarea id={'reason-'+x.id} className="field" rows={3} style={{display:'block',width:'100%',marginTop:7,fontSize:16}} maxLength={1000} placeholder="Explique ao agente o que precisa ser revisto." value={reasons[x.id]||''} onChange={e=>setReasons(p=>({...p,[x.id]:e.target.value}))}/></div>
  <div style={{display:'flex',gap:10,flexWrap:'wrap'}}>
   <button className="button" style={{minHeight:54}} disabled={!!busy||loading||!!listError} onClick={()=>void decide(x.id,'approved')}><Check size={19}/> Aprovar visita</button>
   <button className="button secondary" style={{minHeight:54}} disabled={!!busy||loading||!!listError||!reasons[x.id]||reasons[x.id].trim().length<8} onClick={()=>void decide(x.id,'needs_more')}><RotateCcw size={18}/> Solicitar ajuste</button>
   <button className="button secondary" style={{minHeight:54}} disabled={!!busy||loading||!!listError||!reasons[x.id]||reasons[x.id].trim().length<8} onClick={()=>void decide(x.id,'rejected')}><XCircle size={18}/> Recusar</button>
  </div>
 </article>)}
 {loading&&<p role="status">Carregando visitas pendentes...</p>}{!pending.length&&!loading&&!listError&&<div className="empty"><div><ShieldCheck size={34}/><strong>Tudo analisado por enquanto</strong><p>As próximas visitas enviadas pelos agentes aparecerão aqui.</p></div></div>}
 </div></section>
 </Portal>;
}
