'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {Building2,ChevronDown,ChevronLeft,ChevronRight,FileUp,Search,ShieldCheck,SlidersHorizontal,X} from 'lucide-react';
import {Portal} from '@/components/portal';
import {StudioPageBanner} from '@/components/studio-page-banner';
import {normalizeFieldCnpj} from '@/lib/field-discovery';
import './identity.css';

type Company={id:string;cnpj:string|null;legal_name:string;trade_name:string|null;city:string|null;state:string|null;field_status:string;registration_state:string};
const pretty=(s:string|null)=>s?.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,'$1.$2.$3/$4-$5')||'CNPJ pendente';
const statusNames:Record<string,string>={pending:'A visitar',validated:'Validada',review:'Em análise',invalid:'Inconsistente'};

export default function Empresas(){
 const [identity,setIdentity]=useState<{id:string;name:string}|null>(null),[identityCnpj,setIdentityCnpj]=useState(''),[identityBusy,setIdentityBusy]=useState(false),[identityError,setIdentityError]=useState('');
 const dialogRef=useRef<HTMLDialogElement>(null),identityInput=useRef<HTMLInputElement>(null),identityTrigger=useRef<HTMLButtonElement|null>(null),identityFlight=useRef(false);
 const [identified,setIdentified]=useState<{id:string;cnpj:string}|null>(null);
 useEffect(()=>{const dialog=dialogRef.current;if(!identity||!dialog)return;dialog.showModal();identityInput.current?.focus();return()=>{if(dialog.open)dialog.close();if(identityTrigger.current?.isConnected)identityTrigger.current.focus()}},[identity]);
 function closeIdentity(){if(identityFlight.current)return;setIdentity(null);setIdentityCnpj('');setIdentityError('')}
 const [items,setItems]=useState<Company[]>([]),[city,setCity]=useState(''),[cnae,setCnae]=useState(''),[status,setStatus]=useState('');
 const [filters,setFilters]=useState({city:'',cnae:'',status:''}),[term,setTerm]=useState(''),[q,setQ]=useState('');
 const [advanced,setAdvanced]=useState(false),[page,setPage]=useState(1),[more,setMore]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[canImport,setCanImport]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{
  let active=true;setLoading(true);setError('');setItems([]);setMore(false);
  fetch('/api/companies?'+new URLSearchParams({q,page:String(page),...filters}),{cache:'no-store',signal:AbortSignal.timeout(15000)})
   .then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error||'Não foi possível consultar empresas.');return d;})
   .then(d=>{if(active){setItems(d.items||[]);setMore(Boolean(d.hasMore));setError('')}})
   .catch(e=>{if(active){setItems([]);setMore(false);setError(e instanceof Error?e.message:'Falha ao consultar empresas.')}})
   .finally(()=>{if(active)setLoading(false)});
  return()=>{active=false};
 },[q,page,filters,retry]);
 useEffect(()=>{let alive=true;fetch('/api/me',{cache:'no-store'}).then(r=>r.json()).then(d=>{if(alive)setCanImport(['admin','supervisor'].includes(d?.user?.role))}).catch(()=>{if(alive)setCanImport(false)});return()=>{alive=false}},[]);
 async function confirmIdentity(e:FormEvent){
  e.preventDefault();if(!identity||identityFlight.current)return;
  const cnpj=normalizeFieldCnpj(identityCnpj);
  if(!cnpj){setIdentityError('Informe um CNPJ válido, incluindo os dois dígitos verificadores.');identityInput.current?.focus();return}
  identityFlight.current=true;setIdentityBusy(true);setIdentityError('');
  try{
   const r=await fetch('/api/companies/identity',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:identity.id,cnpj}),signal:AbortSignal.timeout(15000)});
   const d=await r.json().catch(()=>null);
   if(!r.ok)throw Error(d?.error||'Não foi possível confirmar o CNPJ. Atualize a lista antes de tentar novamente.');
   if(d?.ok!==true||d.cnpj!==cnpj)throw Error('Não foi possível confirmar a gravação. Atualize a lista para verificar.');
   setItems(old=>old.map(x=>x.id===identity.id?{...x,cnpj:d.cnpj}:x));setIdentified({id:identity.id,cnpj:d.cnpj});setIdentity(null);setIdentityCnpj('');
  }catch(e){setIdentityError(e instanceof Error&&e.name==='TimeoutError'?'A solicitação demorou demais. Atualize a lista para verificar se o CNPJ foi gravado.':e instanceof Error?e.message:'Falha na confirmação.')}
  finally{identityFlight.current=false;setIdentityBusy(false)}
 }
 const apply=(e:FormEvent)=>{e.preventDefault();setPage(1);setQ(term);setFilters({city,cnae,status})};
 const hasFilters=Boolean(filters.city||filters.cnae||filters.status);
 const clear=()=>{setCity('');setCnae('');setStatus('');setTerm('');setPage(1);setQ('');setFilters({city:'',cnae:'',status:''})};
 return <Portal title="Empresas" subtitle="Empresas da base operacional, da visita até a confirmação sindical." action={canImport?<Link href="/importacoes" className="button"><FileUp size={16}/> Importar</Link>:undefined}>
  <StudioPageBanner eyebrow="BASE OPERACIONAL" title="Encontre. Avalie. Acompanhe." description="Uma busca direta para localizar empresas e consultar a situação em campo." icon={Building2}/>
  {identity&&<dialog ref={dialogRef} className="company-identity-dialog" aria-labelledby="identity-title" aria-describedby="identity-description" onCancel={e=>{e.preventDefault();closeIdentity()}}>
   <div className="company-identity-head"><div><small>IDENTIFICAÇÃO EMPRESARIAL</small><h2 id="identity-title">Identificar CNPJ</h2></div><button type="button" className="icon-btn" aria-label="Fechar identificação" disabled={identityBusy} onClick={closeIdentity}><X size={22}/></button></div>
   <div className="company-identity-target"><Building2 size={23}/><div><small>Empresa selecionada</small><strong>{identity.name}</strong></div></div>
   <p id="identity-description" className="muted">Consulte a fonte oficial e informe o CNPJ confirmado. Se ele já existir na base, a operação será bloqueada para evitar duplicidades.</p>
   <form onSubmit={confirmIdentity} aria-busy={identityBusy}>
    <label htmlFor="company-identity-cnpj">CNPJ confirmado</label>
    <input ref={identityInput} id="company-identity-cnpj" className="field" required inputMode="numeric" maxLength={18} autoComplete="off" placeholder="00.000.000/0000-00" value={identityCnpj} disabled={identityBusy} aria-invalid={!!identityError} onChange={e=>{setIdentityCnpj(e.target.value);setIdentityError('')}}/>
    {identityError&&<p role="alert" className="error">{identityError}</p>}
    <div className="company-identity-actions"><button type="button" className="button secondary" disabled={identityBusy} onClick={closeIdentity}>Cancelar</button><button type="submit" className="button" disabled={identityBusy}>{identityBusy?'Confirmando…':'Confirmar CNPJ'}</button></div>
   </form>
  </dialog>}
  <section className="panel">
   <div className="panel-title"><div><small>BASE OPERACIONAL</small><h2>Encontre uma empresa</h2></div><Building2 size={22} color="#e36e29"/></div>
   <form className="toolbar ops-companies-search" onSubmit={apply}>
    <div style={{display:'flex',alignItems:'center',flex:1,position:'relative'}}>
     <Search size={18} style={{position:'absolute',left:14,color:'#9a693c'}}/>
     <input aria-label="Buscar empresas" className="field" value={term} onChange={e=>setTerm(e.target.value)}
      style={{paddingLeft:42,width:'100%'}} placeholder="Empresa, CNPJ ou município"/>
    </div>
    <button type="submit" className="button">Buscar</button>
    <button type="button" className="button secondary ops-filter-toggle" onClick={()=>setAdvanced(v=>!v)} aria-expanded={advanced} aria-controls="ops-company-filters"><SlidersHorizontal size={16}/> Filtros {hasFilters?'ativos':''}<ChevronDown size={15}/></button>
    {(hasFilters||q)&&<button type="button" className="ops-clear" onClick={clear} aria-label="Limpar busca e filtros"><X size={16}/> Limpar</button>}
    {advanced&&<div id="ops-company-filters" className="ops-company-filters">
     <input className="field" style={{flex:'1 1 145px'}} placeholder="Município" value={city} onChange={e=>setCity(e.target.value)}/>
     <input className="field" style={{flex:'1 1 110px'}} placeholder="CNAE" inputMode="numeric" value={cnae} onChange={e=>setCnae(e.target.value.replace(/\D/g,''))}/>
     <select className="field" aria-label="Filtrar situação de campo" style={{flex:'1 1 160px'}} value={status} onChange={e=>setStatus(e.target.value)}>
      <option value="">Todas as situações</option><option value="pending">A visitar</option><option value="validated">Validada</option>
      <option value="review">Em análise</option><option value="invalid">Inconsistente</option>
     </select>
     <button className="button secondary" type="submit">Aplicar filtros</button>
    </div>}
   </form>
   <p className="ops-results-caption" aria-live="polite">{loading?'Consultando empresas...':error?'Consulta indisponível':items.length+' empresas nesta página'}{hasFilters?' · Filtros aplicados':''}</p>
   {error&&<div className="error" role="alert">{error} <button type="button" className="button secondary" disabled={loading} onClick={()=>setRetry(n=>n+1)}>Tentar novamente</button></div>}
   <div className="tablewrap ops-company-table"><table><thead><tr><th>Empresa</th><th className="ops-detail-cell">CNPJ</th><th>Município</th><th>Campo</th><th className="ops-detail-cell">Cadastro sindical</th></tr></thead>
    <tbody>{items.map(e=><tr key={e.id}>
     <td><strong>{e.trade_name||e.legal_name}</strong>{e.trade_name&&<small style={{display:'block'}}>{e.legal_name}</small>}{!e.cnpj&&canImport&&<button type="button" className="button secondary" style={{marginTop:7}} aria-haspopup="dialog" onClick={event=>{identityTrigger.current=event.currentTarget;setIdentity({id:e.id,name:e.trade_name||e.legal_name});setIdentityCnpj('');setIdentityError('');setIdentified(null)}}>Identificar CNPJ</button>}{identified?.id===e.id&&<p role="status" className="success">CNPJ identificado: {pretty(identified.cnpj)}</p>}<details className="ops-mobile-details"><summary>Ver CNPJ e cadastro</summary><p>CNPJ: {pretty(e.cnpj)}</p><p>Cadastro: {e.registration_state==='confirmed'?'Confirmado':e.registration_state==='unavailable'?'Conferência indisponível':'Não confirmado'}</p></details></td>
     <td className="ops-detail-cell">{pretty(e.cnpj)}</td><td>{e.city||'Não informado'}{e.state?' / '+e.state:''}</td>
     <td><span className={'pill'+(e.field_status==='validated'?'':' warn')}>{statusNames[e.field_status]||e.field_status}</span></td>
     <td className="ops-detail-cell">{e.registration_state==='confirmed'?<span className="pill"><ShieldCheck size={14}/> Confirmado</span>:e.registration_state==='unavailable'?<span className="muted">Conferência pendente de configuração</span>:<span className="muted">Não confirmado</span>}</td>
    </tr>)}
    {!items.length&&!error&&<tr><td colSpan={5}><div className="empty"><div><Building2 size={32} color="#d8732b"/>
     <strong>{loading?'Carregando empresas...':'Nenhuma empresa encontrada'}</strong><p>Experimente outros filtros.</p>
    </div></div></td></tr>}</tbody>
   </table></div>
   <p className="ops-results-note">Validação de campo e confirmação sindical são etapas diferentes.</p>
   <div className="pagination">
    <button className="button secondary" aria-label="Página anterior" disabled={page===1||loading} onClick={()=>setPage(x=>x-1)}><ChevronLeft size={15}/></button>
    <span>Página {page}</span>
    <button className="button secondary" aria-label="Próxima página" disabled={!more||loading} onClick={()=>setPage(x=>x+1)}><ChevronRight size={15}/></button>
   </div>
  </section>
 </Portal>;
}
