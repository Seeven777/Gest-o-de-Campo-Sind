'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {MapPin,RefreshCw,AlertTriangle,ExternalLink} from 'lucide-react';
type Address={route_id:string;stop_id:string;company_id:string;name:string;address:string};
type Conflict={route_id:string;route_date:string;agent:string;name:string;open_visits:number;completed:number;recent_gps:boolean};
export function OperationalIssues({onChanged}:{onChanged:()=>void}){
 const [data,setData]=useState<{addresses:Address[];conflicts:Conflict[]}|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[refresh,setRefresh]=useState(0),[selected,setSelected]=useState<Address|null>(null),[lat,setLat]=useState(''),[lon,setLon]=useState(''),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false);
 const flight=useRef(false);
 useEffect(()=>{const ctrl=new AbortController();void fetch('/api/admin/pendencias',{cache:'no-store',signal:ctrl.signal}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error||'Não foi possível consultar pendências.');if(!ctrl.signal.aborted){setData({addresses:d.addresses||[],conflicts:d.conflicts||[]});setError('')}}).catch(e=>{if(!ctrl.signal.aborted)setError(e instanceof Error?e.message:'Consulta indisponível')});return()=>ctrl.abort()},[refresh]);
 const latitude=Number(lat.replace(',','.')),longitude=Number(lon.replace(',','.'));
 const valid=lat.trim()!==''&&lon.trim()!==''&&Number.isFinite(latitude)&&Number.isFinite(longitude)&&Math.abs(latitude)<=90&&Math.abs(longitude)<=180&&!(latitude===0&&longitude===0);
 async function save(){if(!selected||!confirmed||!valid||flight.current)return;flight.current=true;setBusy(true);setError('');setNotice('');
 try{const r=await fetch('/api/admin/pendencias',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({stop_id:selected.stop_id,lat:latitude,lon:longitude,confirmed:true})});const d=await r.json();if(!r.ok)throw Error(d.error||'Falha ao confirmar endereço');setSelected(null);setNotice('Coordenadas confirmadas. Solicite ao agente que atualize o percurso.');setRefresh(n=>n+1);onChanged();}
 catch(e){setError(e instanceof Error?e.message:'Falha ao salvar.')}finally{flight.current=false;setBusy(false)}}
 return <section className="panel horizon-issues" style={{marginBottom:18}}>
 <div className="panel-title"><div><small>RESOLUÇÃO DE PENDÊNCIAS</small><h2>Endereços e jornadas</h2></div><button className="icon-btn" type="button" aria-label="Atualizar pendências" onClick={()=>setRefresh(n=>n+1)}><RefreshCw size={19}/></button></div>
 {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="success" role="status">{notice}</p>}
 {!data?<p className="muted">Consultando pendências…</p>:<>
 <h3><MapPin size={17}/> Endereços sem coordenadas ({data.addresses.length})</h3>
 {data.addresses.length?data.addresses.map(a=><div className="horizon-issue-row" key={a.stop_id}><div><strong>{a.name}</strong><small>{a.address}</small><Link href={'/rotas/'+a.route_id}>Consultar rota</Link></div><button className="button secondary" disabled={busy} type="button" onClick={()=>{setSelected(a);setLat('');setLon('');setConfirmed(false)}}>Confirmar ponto</button></div>):<p className="muted">Nenhuma parada pendente na consulta.</p>}
 {selected&&<form className="horizon-coordinate-form" onSubmit={e=>{e.preventDefault();void save()}}><strong>{selected.name}</strong><p>{selected.address}</p><a href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(selected.address)} target="_blank" rel="noopener noreferrer">Conferir endereço no mapa <ExternalLink size={14}/></a><div className="horizon-coordinate-inputs"><label>Latitude<input className="field" value={lat} onChange={e=>{setLat(e.target.value);setConfirmed(false)}} placeholder="-23.000000" inputMode="decimal"/></label><label>Longitude<input className="field" value={lon} onChange={e=>{setLon(e.target.value);setConfirmed(false)}} placeholder="-46.000000" inputMode="decimal"/></label></div><label className="horizon-coordinate-confirm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Conferi o ponto exato da empresa, não apenas o município ou CEP.</label><div className="horizon-issue-actions"><button className="button secondary" type="button" disabled={busy} onClick={()=>setSelected(null)}>Cancelar</button><button className="button" disabled={busy||!valid||!confirmed} type="submit">{busy?'Salvando…':'Salvar coordenadas'}</button></div></form>}
 <h3><AlertTriangle size={17}/> Jornadas em conflito ({data.conflicts.length} rotas)</h3>
 <p className="muted">Conclua uma jornada existente antes de iniciar outra. Visitas abertas e concluídas são preservadas; nenhuma rota é cancelada automaticamente.</p>
 {data.conflicts.length?data.conflicts.map(r=><div key={r.route_id} className="horizon-issue-row"><div><strong>{r.name} · {r.agent}</strong><small>{r.route_date.split('-').reverse().join('/')} · {r.completed} concluídas · {r.open_visits} abertas · {r.recent_gps?'GPS recente':'Sem GPS recente'}</small></div><Link className="button secondary" href={'/rotas/'+r.route_id}>Abrir rota</Link></div>):<p className="muted">Nenhum conflito na consulta.</p>}
 </>}
 </section>
}
