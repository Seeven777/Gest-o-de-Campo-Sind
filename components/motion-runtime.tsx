'use client';
import {useEffect,useRef} from 'react';
import {usePathname} from 'next/navigation';

/** Persistent visual layer. Never intercepts navigation or delays an operation.
 * Animates actual committed surfaces, including content arriving after /api/me. */
export function MotionRuntime(){
 const pathname=usePathname(),progress=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  const bar=progress.current;
  let pending:Animation|null=null,deadline:number|undefined;
  const stop=()=>{pending?.cancel();pending=null;window.clearTimeout(deadline)};
  const click=(event:MouseEvent)=>{
   if(media.matches||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   const target=event.target;if(!(target instanceof Element))return;
   const link=target.closest<HTMLAnchorElement>('a[href]');if(!link||link.target==='_blank'||link.hasAttribute('download')||link.closest('.crew-is-moving'))return;
   const url=new URL(link.href,location.href);if(url.origin!==location.origin||url.pathname===location.pathname||!bar||typeof bar.animate!=='function')return;
   stop();
   pending=bar.animate([{opacity:.9,transform:'scaleX(.13)'},{opacity:1,transform:'scaleX(.82)'}],{duration:1300,easing:'cubic-bezier(.1,.7,.3,1)',fill:'forwards'});
   deadline=window.setTimeout(stop,8000);
  };
  const routeReady=()=>stop();
  document.addEventListener('click',click,true);
  window.addEventListener('horizon-screen-ready',routeReady);
  media.addEventListener('change',stop);
  return()=>{stop();document.removeEventListener('click',click,true);window.removeEventListener('horizon-screen-ready',routeReady);media.removeEventListener('change',stop)};
 },[]);
 useEffect(()=>{
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  const seen=new WeakSet<Element>(),running:Animation[]=[];
  let frame=0,remaining=9,ready=false;
  const scan=()=>{
   const screen=Array.from(document.querySelectorAll<HTMLElement>('[data-horizon-screen]')).find(el=>el.getAttribute('data-horizon-screen')===pathname);
   if(!screen)return;
   if(!ready){ready=true;window.dispatchEvent(new Event('horizon-screen-ready'))}
   if(media.matches||document.documentElement.classList.contains('horizon-native-transition')||screen.querySelector('.crew-navigation-mode,.crew-is-moving')||remaining<=0)return;
   const home=screen.querySelector('.mobility-home');
   const items=home?home.querySelectorAll<HTMLElement>('.mobility-header,.mobility-intro,.mobility-route-controls,.mobility-empty'):screen.querySelectorAll<HTMLElement>(':scope > .page-heading,:scope > .workspace-tabs,:scope > .studio-page-banner,.overview-hero,.overview-metric,.horizon-metric,:scope > .panel,:scope > .card,:scope > .registration-panel,:scope > .expense-panel');
   let index=0;
   for(const el of items){
    if(remaining<=0)break;
    if(seen.has(el)||!el.getClientRects().length||el.closest('.crew-route-map,.crew-navigation-mode')||typeof el.animate!=='function')continue;
    seen.add(el);remaining--;
    const animation=el.animate([{opacity:.48,transform:'translateY(24px) scale(.965)'},{opacity:1,transform:'translateY(0) scale(1)'}],{duration:500,delay:Math.min(index++*55,180),easing:'cubic-bezier(.17,.84,.28,1)',fill:'backwards'});
    running.push(animation);
   }
  };
  const schedule=()=>{window.cancelAnimationFrame(frame);frame=window.requestAnimationFrame(scan)};
  const observer=new MutationObserver(schedule);observer.observe(document.body,{childList:true,subtree:true});
  const reduce=()=>{if(media.matches)running.forEach(a=>a.cancel())};
  media.addEventListener('change',reduce);
  schedule();
  const deadline=window.setTimeout(()=>observer.disconnect(),12000);
  return()=>{observer.disconnect();window.clearTimeout(deadline);window.cancelAnimationFrame(frame);media.removeEventListener('change',reduce);running.forEach(a=>a.cancel())};
 },[pathname]);
 return <div ref={progress} className="horizon-motion-progress" aria-hidden="true"/>;
}
