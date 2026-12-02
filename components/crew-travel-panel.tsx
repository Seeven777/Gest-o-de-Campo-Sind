'use client';
import {useState} from 'react';
import {Building2,ChevronDown,ExternalLink,LocateFixed,MapPin,MoreHorizontal,Navigation} from 'lucide-react';

type Props={
 stopId:string;index:number;total:number;completed:number;name:string;address?:string;addressOnly?:boolean;distanceLabel:string;distanceKind:string;etaLabel?:string;
 wazeUrl:string|null;driving:boolean;busy:boolean;gpsUnavailable:boolean;
 gpsMessage:string;navigationError:boolean;error:string;directionVisible?:boolean;roadVisible?:boolean;approximateOrigin?:boolean;routingBusy?:boolean;routingMessage?:string;onRetryRoute?:()=>void;onFitRoute?:()=>void;following?:boolean;onFollowRoute?:()=>void;
 onArrive:()=>void;onGpsFix:()=>void;onReport:()=>void;onBreak:()=>void;onAddCompany:()=>void;
 onBlockedWaze:()=>void;onWazeOpen:()=>void;
};

/** Uma ação prioritária por etapa. Todo controle requer veículo estacionado. */
export function CrewTravelPanel(p:Props){
 const [expanded,setExpanded]=useState(false);
 return <section className="crew-travel-footer crew-modern-footer" aria-label="Próxima empresa">
  <div className="crew-bottom-sheet">
   <span className="crew-sheet-grip" aria-hidden="true"/>
   <div className="crew-sheet-progress" role="progressbar" aria-label="Visitas realizadas"
    aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={p.completed}>
    <span style={{width:(p.total?Math.min(100,Math.max(0,p.completed/p.total*100)):0)+'%'}}/>
   </div>
   <div className="crew-sheet-heading">
    <div className="crew-sheet-company">
     <span className="crew-sheet-eyebrow"><span className="crew-status-dot" aria-hidden="true"/> Parada {p.index} de {p.total}</span>
     <strong title={p.name}>{p.name}</strong>{p.address&&<span className="horizon-stop-address">{p.address}</span>}
    </div>
    <div className="crew-sheet-distance">
     <strong>{p.distanceLabel}</strong><span>{p.distanceKind}</span>{p.etaLabel&&<small className="horizon-eta">{p.etaLabel}</small>}
    </div>
   </div>
   <div className="crew-sheet-actions">
    <button type="button" className="crew-arrived" disabled={p.busy||p.driving}
      title={p.driving?'Pare o veículo em segurança antes de registrar a chegada.':'Confirmar chegada com veículo parado'}
      onClick={p.onArrive}><MapPin size={22}/> Cheguei ao local</button>
    {p.wazeUrl&&<a className={'crew-waze-link crew-sheet-waze'+(p.driving?' is-driving':'')}
     href={p.wazeUrl} target="_blank" rel="noopener noreferrer" tabIndex={p.driving?-1:0}
     aria-disabled={p.driving} title="Abrir o Waze com o veículo parado, para orientação por voz" aria-label="Abrir a próxima empresa no Waze"
     onClick={e=>{if(p.driving){e.preventDefault();p.onBlockedWaze()}else p.onWazeOpen()}}>
     <Navigation size={19} aria-hidden="true"/><span>Waze</span>
     <ExternalLink size={14} aria-hidden="true"/></a>}
   </div>
   {p.gpsUnavailable&&<div className="crew-gps-assist">
    <p className="crew-sheet-alert" role="status">{p.gpsMessage||'Sinal GPS indisponível'}. Ao confirmar a chegada, verificaremos sua localização.</p>
    <button type="button" className="horizon-route-action crew-gps-adjust" disabled={p.busy||p.driving}
      onClick={p.onGpsFix}><LocateFixed size={16}/> Ajustar GPS</button>
   </div>}
   {(p.directionVisible||p.roadVisible)&&<div className="horizon-map-legend" role="status"><span className={p.roadVisible?'road':'direction'} aria-hidden="true"/>{p.roadVisible?(p.approximateOrigin?'Percurso viário · origem aproximada':'Percurso viário calculado'):'Direção aproximada · linha reta'}</div>}
   {p.navigationError&&<p className="crew-sheet-note">{p.routingMessage|| (p.addressOnly?'Sem coordenadas confirmadas. Abra o Waze pelo endereço e confira o destino.':'Não foi possível obter o percurso pelas ruas. Use o Waze com o veículo parado.')}</p>}

   {p.navigationError&&p.onRetryRoute&&<button className="horizon-route-action" type="button" disabled={p.driving||p.busy||p.routingBusy} onClick={p.onRetryRoute}>Tentar recalcular percurso</button>}
   {p.error&&<p className="crew-sheet-alert" role="alert">{p.error}</p>}
   <div className="horizon-travel-secondary">
    {!p.following&&p.onFollowRoute?<button className="horizon-route-action" type="button" disabled={p.driving||p.busy} onClick={p.onFollowRoute}><LocateFixed size={17}/> Voltar à navegação</button>:p.roadVisible&&p.onFitRoute&&<button className="horizon-route-action" type="button" disabled={p.driving||p.busy} onClick={p.onFitRoute}><MapPin size={17}/> Ver percurso completo</button>}
    <button type="button" className="crew-add-company" aria-label="Adicionar empresa encontrada" disabled={p.busy||p.driving} onClick={p.onAddCompany}><Building2 size={18}/> Adicionar empresa</button>
   </div>
   <button type="button" className="crew-more-trigger" aria-expanded={expanded&&!p.driving}
    aria-controls={'crew-more-'+p.stopId} disabled={p.driving}
    onClick={()=>setExpanded(v=>!v)}>
    <MoreHorizontal size={18} aria-hidden="true"/> Outras opções
    <ChevronDown className={expanded&&!p.driving?'crew-chevron-up':''} size={17} aria-hidden="true"/>
   </button>
   {expanded&&!p.driving&&<div id={'crew-more-'+p.stopId} className="crew-extra-actions">
    <button type="button" onClick={()=>{setExpanded(false);p.onReport()}}>Relatório pessoal</button>
    <button type="button" onClick={()=>{setExpanded(false);p.onBreak()}}>Registrar parada</button>
   </div>}
  </div>
 </section>;
}
