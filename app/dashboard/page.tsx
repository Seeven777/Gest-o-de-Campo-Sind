'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {
 ArrowRight,ArrowUpRight,Building2,CheckCheck,MapPin,Route,ShieldAlert,ShieldCheck,RefreshCw
} from 'lucide-react';
import {Portal} from '@/components/portal';
import './overview.css';
import {HorizonCommandCenter} from '@/components/horizon-command-center';

type Totals={establishments:number;routes:number;visits:number;validated:number;registrations:number|null;approved_expenses:number};
type Check={label:string;ready:boolean};
const fmt=(n:number)=>Number(n||0).toLocaleString('pt-BR');
const currency=(n:number)=>Number(n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});

export default function Dashboard(){
 const [data,setData]=useState<Totals|null>(null);
 const [error,setError]=useState(''),[registrationReady,setRegistrationReady]=useState(false);
 const [checks,setChecks]=useState<Check[]|null>(null),[role,setRole]=useState<string|null>(null);
 const [loading,setLoading]=useState(true),[refreshKey,setRefreshKey]=useState(0);
 const admin=role==='admin';
 useEffect(()=>{
  let active=true;
  setLoading(true);setError('');setChecks(null);
  fetch('/api/overview',{cache:'no-store',signal:AbortSignal.timeout(15000)})
   .then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error||'Falha ao consultar indicadores.');return d})
   .then(d=>{if(active){setData(d.totals);setRegistrationReady(Boolean(d.registration_ready))}})
   .catch(e=>{if(active){setData(null);setError(e instanceof Error?e.message:'Dados indisponíveis.')}})
   .finally(()=>{if(active)setLoading(false)});
  fetch('/api/me',{cache:'no-store',signal:AbortSignal.timeout(15000)}).then(async r=>r.ok?r.json():null)
   .then(d=>{
    if(!active)return;
    const nextRole=d?.user?.role||null;setRole(nextRole);
    if(nextRole!=='admin'){setChecks(null);return}
    return fetch('/api/admin/prontidao',{cache:'no-store',signal:AbortSignal.timeout(15000)}).then(async r=>r.ok?r.json():null)
     .then(p=>{if(active)setChecks(Array.isArray(p?.checks)?p.checks:null)});
   }).catch(()=>{if(active){setChecks(null);setRole(null)}});
  return()=>{active=false};
 },[refreshKey]);
 const value=(n:number|null|undefined)=>!data||n===null||n===undefined?'—':fmt(n);
 const cards=[
  {title:'Empresas na base',value:data?.establishments,icon:Building2,sub:'Estabelecimentos cadastrados',href:'/empresas',tone:'orange'},
  {title:'Visitas concluídas',value:data?.visits,icon:MapPin,sub:'Atendimentos finalizados em campo',href:'/visitas',tone:'neutral'},
  {title:'Validadas em campo',value:data?.validated,icon:CheckCheck,sub:'Estabelecimentos validados',href:'/validacoes',tone:'neutral'},
  {title:'Cadastros confirmados',value:data?.registrations,icon:ShieldCheck,
   sub:registrationReady?'Com verificação sindical registrada':'Etapa ainda não configurada',href:admin?'/cadastros':'/validacoes',tone:'neutral'},
 ];
 const pending=checks?.filter(c=>!c.ready)||[];
 return <Portal title="Central de comando" subtitle="Operação territorial • acompanhamento e decisões">
 <div className="horizon-dashboard">
  <div className="horizon-toolbar"><div className="horizon-caption"><span/> Central SindPetshop-SP</div><div><button className="horizon-refresh" disabled={loading} type="button" onClick={()=>setRefreshKey(n=>n+1)}><RefreshCw size={16}/>{loading?'Atualizando…':'Atualizar indicadores'}</button><Link className="horizon-action" href="/rotas"><Route size={18}/> Planejar rotas <ArrowRight size={16}/></Link></div></div>
  {error&&<div className="overview-error" role="alert"><ShieldAlert size={18}/>{error}</div>}
  <section className="horizon-metrics" aria-label="Indicadores acumulados" aria-busy={loading}>
   {cards.map(({title,value:metric,icon:Icon,sub,href})=><Link href={href} className="horizon-metric" key={title}><span><Icon size={18}/>{title}<ArrowUpRight size={15}/></span><strong>{value(metric)}</strong><small>{sub}</small></Link>)}
  </section>
  <HorizonCommandCenter/>
  {admin&&<details className="horizon-readiness horizon-release"><summary><ShieldAlert size={20}/><strong>{checks?pending.length?pending.length+' pendências para liberação':'Configuração básica conferida':'Prontidão não verificada'}</strong><span>Ver detalhes</span></summary>{checks?<div className="horizon-release-list">{checks.map(c=><div key={c.label}><span>{c.ready?'Conferido':'Pendente'}</span>{c.label}</div>)}</div>:<p>Atualize os indicadores para consultar o diagnóstico.</p>}<Link href="/configuracoes">Abrir diagnóstico <ArrowRight size={15}/></Link><p>Configuração não substitui teste de ponta a ponta.</p></details>}
  <div className="horizon-admin-links"><span>Despesas aprovadas ou pagas: <strong>{data?currency(data.approved_expenses):'—'}</strong></span>{admin&&<Link href="/reembolsos">Reembolsos <ArrowRight size={16}/></Link>}{admin&&<Link href="/equipes">Pessoas e acessos <ArrowRight size={16}/></Link>}<Link href="/mapa">Cobertura estadual <ArrowRight size={16}/></Link><Link href="/relatorios">Indicadores <ArrowRight size={16}/></Link></div>
 </div>
 </Portal>;
}
