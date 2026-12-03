'use client';
import {useEffect,useRef,useState} from 'react';
import {Building2,ChevronDown,ChevronUp,ExternalLink,LocateFixed,MapPin,MoreHorizontal,Navigation,Maximize2,Minimize2} from 'lucide-react';

type Props={
 stopId:string;index:number;total:number;completed:number;name:string;address?:string;addressOnly?:boolean;distanceLabel:string;distanceKind:string;etaLabel?:string;
 wazeUrl:string|null;driving:boolean;busy:boolean;gpsUnavailable:boolean;
 gpsMessage:string;navigationError:boolean;error:string;directionVisible?:boolean;roadVisible?:boolean;approximateOrigin?:boolean;routingBusy?:boolean;routingMessage?:string;onRetryRoute?:()=>void;onFitRoute?:()=>void;following?:boolean;onFollowRoute?:()=>void;
 onArrive:()=>void;onGpsFix:()=>void;onReport:()=>void;onBreak:()=>void;onAddCompany:()=>void;
 onBlockedWaze:()=>void;onWazeOpen:()=>void;
};

type SheetLevel='compact'|'details'|'actions';
/** Map-first. Details are opt-in, and controls are locked while moving. */
export function CrewTravelPanel(p:Props){
 const [level,setLevel]=useState<SheetLevel>('compact');
 const drag=useRef<{y:number;id:number}|null>(null),swiped=useRef(false);
 const sheetLevel=p.driving?'compact':level;
 const open=sheetLevel!=='compact',all=sheetLevel==='actions';
 const detailsId='crew-details-'+p.stopId;
 useEffect(()=>{if(p.driving)setLevel('compact')},[p.driving]);
 const change=(next:SheetLevel)=>{if(!p.driving)setLevel(next)};
 const toggle=()=>{if(swiped.current){swiped.current=false;return}change(open?'compact':'details')};
 return <section className="crew-travel-footer crew-modern-footer" aria-label="Próxima empresa">
  <div className={'crew-bottom-sheet crew-mapfirst-sheet crew-sheet-'+sheetLevel} data-sheet-level={sheetLevel} data-motion-panel={p.driving?"locked":"enabled"}>
   <button type="button" className="crew-sheet-handle" aria-label={open?'Recolher painel':'Expandir detalhes'} aria-expanded={open} aria-controls={detailsId} disabled={p.driving}
    onPointerDown={e=>{if(p.driving)return;swiped.current=false;drag.current={y:e.clientY,id:e.pointerId};e.currentTarget.setPointerCapture(e.pointerId)}}
    onPointerUp={e=>{const start=drag.current;drag.current=null;if(!start||start.id!==e.pointerId||p.driving)return;const delta=e.clientY-start.y;if(Math.abs(delta)<35)return;swiped.current=true;change(delta<0?(sheetLevel==='compact'?'details':'actions'):(sheetLevel==='actions'?'details':'compact'))}}
    onPointerCancel={()=>{drag.current=null;swiped.current=false}} onClick={toggle}>
    <span className="crew-sheet-handle-grip" aria-hidden="true"/><span>{p.driving?'Em deslocamento':open?'Recolher detalhes':'Detalhes da parada'}</span>{open?<ChevronDown size={16}/>:<ChevronUp size={16}/>}
   </button>
   <div className="crew-sheet-heading">
    <div className="crew-sheet-company">
     <span className="crew-sheet-eyebrow">Parada {p.index} de {p.total}</span>
     <strong title={p.name}>{p.name}</strong>
    </div>
    <div className="crew-sheet-distance"><strong>{p.distanceLabel}</strong><span>{p.distanceKind}{p.etaLabel?' · '+p.etaLabel:''}</span></div>
   </div>
   <div className="crew-sheet-actions">
    <button type="button" className="crew-arrived motion-confirm-action" disabled={p.busy||p.driving}
     title={p.driving?'Pare o veículo em segurança antes de registrar a chegada.':'Confirmar chegada com veículo parado'}
     onClick={p.onArrive}><MapPin size={20}/> Cheguei ao local</button>
    {!p.following&&p.onFollowRoute&&<button className="crew-follow-compact" type="button" disabled={p.driving||p.busy} onClick={()=>{p.onFollowRoute?.();change('compact')}} aria-label="Voltar à navegação"><LocateFixed size={20}/><span>Centralizar</span></button>}
   </div>
   {p.error&&<p className="crew-sheet-alert" role="alert">{p.error}</p>}
   {p.gpsUnavailable&&<p className="crew-mapfirst-status" role="status">GPS impreciso ou indisponível · confirme com o veículo parado.</p>}
   {p.navigationError&&!p.gpsUnavailable&&<p className="crew-mapfirst-status" role="status">Percurso indisponível · consulte os detalhes com o veículo parado.</p>}
   {open&&<div className="crew-mapfirst-details motion-field-reveal" id={detailsId}>
    {p.address&&<div className="crew-mapfirst-address"><span>DESTINO</span><strong>{p.address}</strong></div>}
    {p.wazeUrl&&<a className={'crew-waze-link crew-sheet-waze'+(p.driving?' is-driving':'')}
     href={p.wazeUrl} target="_blank" rel="noopener noreferrer" tabIndex={p.driving?-1:0}
     aria-disabled={p.driving} title="Abrir o Waze com o veículo parado, para orientação por voz" aria-label="Abrir a próxima empresa no Waze"
     onClick={e=>{if(p.driving){e.preventDefault();p.onBlockedWaze()}else p.onWazeOpen()}}><Navigation size={18}/><span>Abrir no Waze</span><ExternalLink size={14}/></a>}
    {p.gpsUnavailable&&<div className="crew-gps-assist">
     <p className="crew-sheet-alert">{p.gpsMessage||'Sinal GPS indisponível'}. Ao confirmar a chegada, verificaremos sua localização.</p>
     <button type="button" className="horizon-route-action crew-gps-adjust" disabled={p.busy||p.driving} onClick={p.onGpsFix}><LocateFixed size={16}/> Ajustar GPS</button>
    </div>}
    {(p.directionVisible||p.roadVisible)&&<div className="horizon-map-legend" role="status"><span className={p.roadVisible?'road':'direction'} aria-hidden="true"/>{p.roadVisible?(p.approximateOrigin?'Percurso viário · origem aproximada':'Percurso viário calculado'):'Direção aproximada · linha reta'}</div>}
    {p.navigationError&&<p className="crew-sheet-note">{p.routingMessage||(p.addressOnly?'Sem coordenadas confirmadas. Abra o Waze pelo endereço e confira o destino.':'Não foi possível obter o percurso pelas ruas. Use o Waze com o veículo parado.')}</p>}
    {p.navigationError&&p.onRetryRoute&&<button className="horizon-route-action" type="button" disabled={p.driving||p.busy||p.routingBusy} onClick={p.onRetryRoute}>Tentar recalcular percurso</button>}
    <button type="button" className="crew-more-trigger" aria-expanded={all} aria-controls={'crew-more-'+p.stopId} disabled={p.driving} onClick={()=>change(all?'details':'actions')}><MoreHorizontal size={18}/> {all?'Menos opções':'Mais opções'}{all?<ChevronUp size={17}/>:<ChevronDown size={17}/>}</button>
    {all&&<div id={'crew-more-'+p.stopId} className="crew-mapfirst-tools motion-field-actions">
     {p.following&&p.roadVisible&&p.onFitRoute&&<button className="horizon-route-action" type="button" disabled={p.driving||p.busy} onClick={()=>{p.onFitRoute?.();change('compact')}}><Maximize2 size={18}/> Ver percurso completo</button>}
     <button type="button" className="crew-add-company" aria-label="Adicionar empresa encontrada" disabled={p.busy||p.driving} onClick={p.onAddCompany}><Building2 size={18}/> Adicionar empresa</button>
     <button type="button" className="horizon-route-action" disabled={p.busy||p.driving} onClick={()=>{change('compact');p.onReport()}}>Relatório pessoal</button>
     <button type="button" className="horizon-route-action" disabled={p.busy||p.driving} onClick={()=>{change('compact');p.onBreak()}}>Registrar parada</button>
    </div>}
    <button type="button" className="crew-mapfirst-close" disabled={p.driving} onClick={()=>change('compact')}><Minimize2 size={16}/> Liberar o mapa</button>
   </div>}
  </div>
 </section>;
}
