'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {navigateWithMotion} from '@/lib/motion-navigation';
import {useLayoutEffect,useRef,type CSSProperties} from 'react';
import {Building2,Camera,CheckCheck,House,MoreHorizontal,Route,Wallet,Users,type LucideIcon} from 'lucide-react';
export type DockRole='admin'|'supervisor'|'agent'|'cadastro'|'rh';
type NavItem={href:string;label:string;icon:LucideIcon;featured?:boolean;aliases?:string[]};
const sections:Record<DockRole,NavItem[]>={
 admin:[
  {href:'/dashboard',label:'Início',icon:House},
  {href:'/rotas',label:'Campo',icon:Route,featured:true,aliases:['/visitas','/validacoes','/campo']},
  {href:'/empresas',label:'Captação',icon:Building2,aliases:['/cadastros','/mapa','/relatorios']},
  {href:'/equipes',label:'Gestão',icon:Users,aliases:['/reembolsos','/localizacoes','/importacoes']},
 ],
 supervisor:[
  {href:'/dashboard',label:'Início',icon:House},
  {href:'/rotas',label:'Campo',icon:Route,featured:true,aliases:['/visitas','/validacoes','/campo']},
  {href:'/empresas',label:'Captação',icon:Building2,aliases:['/mapa','/relatorios']},
  {href:'/localizacoes',label:'Equipe',icon:Users},
 ],
 agent:[
  {href:'/agente',label:'Meu dia',icon:House},
  {href:'/rotas',label:'Rotas',icon:Route,featured:true,aliases:['/campo']},
  {href:'/visitas',label:'Visitas',icon:Camera},
  {href:'/reembolsos',label:'Despesas',icon:Wallet},
 ],
 cadastro:[
  {href:'/cadastros',label:'Cadastros',icon:CheckCheck,featured:true},
  {href:'/configuracoes',label:'Meu perfil',icon:House},
 ],
 rh:[
  {href:'/reembolsos',label:'Reembolsos',icon:Wallet,featured:true},
  {href:'/configuracoes',label:'Meu perfil',icon:House},
 ]
};
function current(path:string,item:NavItem){
 const paths=[item.href,...(item.aliases||[])];
 return paths.some(h=>path===h||path.startsWith(h+'/'));
}
const previousSelection:Partial<Record<DockRole,number>>={};
export function RoleDock({role,pathname,onMore,moreOpen=false}:{role:DockRole;pathname:string;onMore:(event:React.MouseEvent<HTMLButtonElement>)=>void;moreOpen?:boolean}){
 const router=useRouter();
 const count=sections[role].length+1,selected=moreOpen?count-1:sections[role].findIndex(item=>current(pathname,item));
 const track=useRef<HTMLDivElement>(null),indicator=useRef<HTMLSpanElement>(null);
 useLayoutEffect(()=>{const last=previousSelection[role];previousSelection[role]=selected;if(last===undefined||last<0||selected<0||last===selected||!track.current||!indicator.current||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const el=indicator.current,delta=(last-selected)*(track.current.clientWidth+3)/count;const a=el.animate([{transform:`translateX(${delta}px) scaleX(.83)`},{transform:'translateX(0) scaleX(1.04)',offset:.78},{transform:'translateX(0) scaleX(1)'}],{duration:440,easing:'cubic-bezier(.19,.85,.3,1)'});const icon=track.current.querySelectorAll<HTMLElement>('.role-dock-icon')[selected];const lift=icon?.animate([{translate:'0 0',scale:'1'},{translate:'0 -6px',scale:'1.13',offset:.45},{translate:'0 0',scale:'1'}],{duration:430,easing:'cubic-bezier(.18,.84,.24,1)'});return()=>{a.cancel();lift?.cancel()}},[role,selected,count]);
 const motionStyle={'--motion-dock-width':`calc((100% - ${(count-1)*3}px) / ${count})`,'--motion-dock-left':`calc(${Math.max(0,selected)/count*100}% + ${Math.max(0,selected)*3/count}px)`} as CSSProperties;
 return <nav className="role-dock glass-dock" aria-label="Áreas principais">
  <div ref={track} className={"role-dock-track role-dock-count-"+count} style={motionStyle} data-motion-dock={selected>=0?"active":"idle"}>
   <span ref={indicator} className="motion-dock-indicator" aria-hidden="true"><span key={selected} className="glass-dock-reflection"/></span>
   {sections[role].map(item=>{
    const active=current(pathname,item),Icon=item.icon;
    return <Link href={item.href} key={item.href} onNavigate={event=>navigateWithMotion(event,item.href,router.push)} title={item.label} aria-current={active?'page':undefined}
      className={['role-dock-item',active?'is-active':'',item.featured?'is-featured':''].filter(Boolean).join(' ')}>
     <span className="role-dock-icon"><Icon size={item.featured?25:23} strokeWidth={active?2.4:2} aria-hidden="true"/></span>
     <span className="role-dock-label">{item.label}</span>
    </Link>;
   })}
   <button className={'role-dock-item role-dock-more'+(moreOpen?' is-active':'')} type="button"
    aria-label="Abrir todas as funções" aria-expanded={moreOpen} aria-controls="role-dock-more-panel"
    onClick={onMore} title="Mais funções">
    <span className="role-dock-icon motion-more-icon"><MoreHorizontal size={25} aria-hidden="true"/></span>
    <span className="role-dock-label">Mais</span>
   </button>
  </div>
 </nav>
}
