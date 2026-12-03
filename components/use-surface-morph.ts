'use client';
import {useCallback,useLayoutEffect,useRef,type RefObject} from 'react';
/** Morph a real control into the destination surface. Layout stays stable;
 * the animation is purely presentational, with no synthetic navigation. */
export function useSurfaceMorph(open:boolean,surface:RefObject<HTMLElement|null>){
 const origin=useRef<DOMRect|null>(null);
 const capture=useCallback((element:HTMLElement)=>{origin.current=element.getBoundingClientRect()},[]);
 useLayoutEffect(()=>{
  if(!open)return;
  const el=surface.current,from=origin.current;origin.current=null;
  if(!el||!from||!from.width||!from.height||typeof el.animate!=='function'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const to=el.getBoundingClientRect();if(!to.width||!to.height)return;
  const dx=from.x+from.width/2-to.x-to.width/2,dy=from.y+from.height/2-to.y-to.height/2;
  const sx=Math.max(.12,Math.min(1,from.width/to.width)),sy=Math.max(.08,Math.min(1,from.height/to.height));
  const motion=el.animate([{translate:dx+'px '+dy+'px',scale:sx+' '+sy,opacity:.72,borderRadius:'24px'},{translate:'0px 0px',scale:'1 1',opacity:1,borderRadius:getComputedStyle(el).borderRadius}],{duration:540,easing:'cubic-bezier(.18,.84,.24,1)'});
  const children=Array.from(el.children).map(child=>child.animate([{opacity:0,translate:'0 10px'},{opacity:1,translate:'0 0'}],{duration:320,delay:110,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'}));
  return()=>{motion.cancel();children.forEach(animation=>animation.cancel())};
 },[open,surface]);
 return capture;
}
