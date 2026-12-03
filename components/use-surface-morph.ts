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
  const radius=getComputedStyle(el).borderRadius;
  const motion=el.animate([
   {translate:dx+'px '+dy+'px',scale:sx+' '+sy,opacity:.66,borderRadius:'44px',filter:'brightness(1.14)'},
   {translate:'0px -3px',scale:'1.012 1.012',opacity:1,borderRadius:radius,filter:'brightness(1.015)',offset:.82},
   {translate:'0px 0px',scale:'1 1',opacity:1,borderRadius:radius,filter:'none'}
  ],{duration:540,easing:'cubic-bezier(.16,.82,.23,1)'});

  const children=Array.from(el.children).map((child,index)=>child.animate([{opacity:0,translate:'0 18px',scale:'.98'},{opacity:1,translate:'0 0',scale:'1'}],{duration:310,delay:100+Math.min(index*28,100),easing:'cubic-bezier(.16,.84,.25,1)',fill:'backwards'}));
  return()=>{motion.cancel();children.forEach(animation=>animation.cancel())};
 },[open,surface]);
 return capture;
}
