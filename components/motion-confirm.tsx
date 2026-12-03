'use client';
import {useRef,useState,type CSSProperties} from 'react';
import {ArrowRight} from 'lucide-react';
/** A deliberate slide or a normal accessible tap. No local success is fabricated. */
export function MotionConfirm({disabled,busy,onConfirm}:{disabled:boolean;busy:boolean;onConfirm:()=>void}){
 const start=useRef<{x:number;id:number;span:number}|null>(null),suppress=useRef(false),[value,setValue]=useState({progress:0,pixels:0,dragging:false});
 const reset=()=>{start.current=null;setValue({progress:0,pixels:0,dragging:false})};
 const style={'--hm-slide':value.progress,'--hm-thumb':value.pixels+'px'} as CSSProperties;
 return <button type="button" className="crew-primary motion-slide-confirm" aria-label="SIM, CHEGUEI" aria-busy={busy} disabled={disabled||busy} style={style} data-dragging={value.dragging}
 onPointerDown={event=>{if(disabled||busy)return;if(event.button!==0||!event.isPrimary)return;suppress.current=false;start.current={x:event.clientX,id:event.pointerId,span:Math.max(1,event.currentTarget.clientWidth-66)};event.currentTarget.setPointerCapture(event.pointerId);setValue({progress:0,pixels:0,dragging:true})}}
 onPointerMove={event=>{const d=start.current;if(!d||d.id!==event.pointerId||disabled||busy)return;const delta=event.clientX-d.x;if(Math.abs(delta)>8)suppress.current=true;const pixels=Math.max(0,Math.min(d.span,delta));setValue({progress:pixels/d.span,pixels,dragging:true})}}
 onPointerUp={event=>{const d=start.current;if(!d||d.id!==event.pointerId)return;const delta=event.clientX-d.x,progress=Math.max(0,delta)/d.span;if(Math.abs(delta)>8)suppress.current=true;reset();if(!disabled&&!busy&&progress>=.82){suppress.current=true;onConfirm()}}}
 onPointerCancel={()=>{suppress.current=true;reset()}} onLostPointerCapture={()=>{if(start.current){suppress.current=true;reset()}}}
 onClick={event=>{if(disabled||busy)return;if(event.detail===0||!suppress.current){suppress.current=false;onConfirm()}else suppress.current=false}}>
 <span className="motion-slide-fill" aria-hidden="true"/><span className="glass-slide-light" aria-hidden="true"/><span className="motion-slide-thumb" aria-hidden="true"><ArrowRight size={23}/></span>
 <span className="motion-slide-title">{busy?'REGISTRANDO...':'SIM, CHEGUEI'}</span><span className="motion-slide-hint">Deslize ou toque para confirmar</span>
 </button>
}
