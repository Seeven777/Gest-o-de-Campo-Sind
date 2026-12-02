'use client';
import Link from 'next/link';
import {AlertTriangle,MapPin,Clock3,CheckCircle2,Building2,Navigation,ArrowRight,ChevronDown,Users} from 'lucide-react';
export type ProductivityRow={name:string;visits:number;companies:number;known_counts:number;workers_reported:number};
export type OperationalStats={visits_today:number;review_pending:number;unidentified:number;active_routes:number;missing_stops?:number;routes_without_recent_gps?:number;open_visits_over_two_hours?:number;productivity?:ProductivityRow[]};
const fmt=(value:number)=>Number(value).toLocaleString('pt-BR');
export function OperationalAttention({stats,stale}:{stats?:OperationalStats;stale:boolean}){
 const items=[
  {title:'Endereços pendentes',count:stats?.missing_stops,detail:'Paradas ativas sem ponto confirmado',href:'/rotas',icon:MapPin},
  {title:'Visitas abertas há mais de 2h',count:stats?.open_visits_over_two_hours,detail:'Confira o contexto com a equipe',href:'/visitas',icon:Clock3},
  {title:'Rotas sem GPS recente',count:stats?.routes_without_recent_gps,detail:'Sem posição recebida nos últimos 2 min',href:'/localizacoes',icon:Navigation},
  {title:'Visitas para validar',count:stats?.review_pending,detail:'Aguardando decisão da supervisão',href:'/validacoes',icon:CheckCircle2},
  {title:'Empresas sem CNPJ',count:stats?.unidentified,detail:'Descobertas aguardando identificação',href:'/empresas',icon:Building2}
 ].filter(item=>typeof item.count==='number'&&item.count>0);
 const complete=!!stats&&[stats.missing_stops,stats.open_visits_over_two_hours,stats.routes_without_recent_gps,stats.review_pending,stats.unidentified].every(v=>typeof v==='number');
 return <section className="horizon-attention" aria-label="Atenção operacional">
  <div className="horizon-panel-title"><div><small>PRIORIDADES DA CENTRAL</small><h2>Atenção operacional</h2></div><AlertTriangle size={21}/></div>
  {stale?<p className="horizon-muted" role="status">Consulta desatualizada. Atualize antes de agir.</p>:!complete?<p className="horizon-muted">Consultando pendências…</p>:!items.length?<p className="horizon-attention-clear"><CheckCircle2 size={18}/> Nenhuma pendência nestes indicadores.</p>:
   <div className="horizon-attention-grid">{items.map(({title,count,detail,href,icon:Icon})=><Link href={href} key={title} className="horizon-attention-item"><Icon size={20}/><div><strong>{title}</strong><small>{detail}</small></div><b>{fmt(count??0)}</b><ArrowRight size={15}/></Link>)}</div>}
  <details className="horizon-productivity">
   <summary><Users size={20}/><div><strong>Produtividade de hoje</strong><small>Visitas finalizadas · horário de São Paulo</small></div><ChevronDown size={19}/></summary>
   {stale?<p className="horizon-muted">Atualize a central para consultar os números.</p>:!stats?.productivity?<p className="horizon-muted">Consultando registros…</p>:!stats.productivity.length?<p className="horizon-muted">Nenhuma visita finalizada hoje.</p>:<>
    <div className="horizon-productivity-grid">{stats.productivity.map((row,i)=><article key={row.name+'-'+i}><h3>{row.name}</h3><div><span>Visitas<strong>{fmt(row.visits)}</strong></span><span>Empresas distintas<strong>{fmt(row.companies)}</strong></span><span>Trabalhadores informados<strong>{row.known_counts>0?fmt(row.workers_reported):'—'}</strong></span></div><small>Quantidade confirmada em {fmt(row.known_counts)} de {fmt(row.visits)} visitas.</small></article>)}</div>
    <p className="horizon-muted">Soma de trabalhadores informados por visita, não pessoas únicas. Quantidades desconhecidas não são consideradas zero. Até 50 agentes, em ordem alfabética; sem ranking.</p>
   </>}
  </details>
 </section>;
}
