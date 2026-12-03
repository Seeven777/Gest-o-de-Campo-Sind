'use client';
import {useSyncExternalStore} from 'react';
import {ChevronDown,Activity} from 'lucide-react';
const query='(prefers-reduced-motion: reduce)';
function subscribe(notify:()=>void){const media=window.matchMedia(query);media.addEventListener('change',notify);return()=>media.removeEventListener('change',notify)}
function getSnapshot(){return window.matchMedia(query).matches?'reduced':'normal'}
function getServerSnapshot(){return 'unknown'}
export function MotionReadiness(){
 const preference=useSyncExternalStore(subscribe,getSnapshot,getServerSnapshot);
 return <section className="panel horizon-motion-check" aria-label="Experiência de movimento">
  <div className="panel-title"><div><small>INTERFACE</small><h2>Experiência de movimento</h2></div><Activity size={24}/></div>
  <p className="muted">O Horizon respeita a preferência de acessibilidade do dispositivo. Este painel permite testar a expansão real de uma seção.</p>
  <div className="motion-check-status" role="status"><strong>Movimento:</strong><span className="pill">{preference==='unknown'?'Verificando…':preference==='reduced'?'Reduzido pelo dispositivo':'Animações habilitadas'}</span></div>
  {preference==='reduced'&&<p className="muted">As animações são reduzidas para respeitar suas configurações de acessibilidade. Você pode alterar essa preferência no sistema operacional, se desejar.</p>}
  <details className="motion-check-sample"><summary>Testar expansão da interface <ChevronDown size={20}/></summary><div className="motion-check-demo"><strong>Movimento e continuidade</strong><p className="muted">Este conteúdo usa a mesma transição das seções do espaço de trabalho. Toque novamente para recolher.</p></div></details>
 </section>
}
