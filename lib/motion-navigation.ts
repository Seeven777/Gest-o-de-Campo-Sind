'use client';
type NavigateEvent={preventDefault:()=>void};
type NativeTransition={finished:Promise<void>;skipTransition:()=>void};
type NativeDocument={startViewTransition?:(update:()=>void|Promise<void>)=>NativeTransition};
let active:NativeTransition|null=null;
let navigationEpoch=0;
const allowed=new Set(['/dashboard','/empresas','/rotas','/visitas','/validacoes','/cadastros','/reembolsos','/equipes','/relatorios','/importacoes','/configuracoes','/limpeza','/campanhas','/agente']);
/** Only intercept known workspace Links after Next has accepted the navigation.
 * Unsupported browsers, auth, GPS screens, modifier keys and reduced motion use
 * the normal Link path. Never await network beyond the short visual budget. */
export function navigateWithMotion(event:NavigateEvent,href:string,push:(url:string)=>void){
 const native=document as unknown as NativeDocument;
 const target=new URL(href,location.origin);
 if(!native.startViewTransition||document.visibilityState!=='visible'||window.matchMedia('(prefers-reduced-motion: reduce)').matches||target.origin!==location.origin||!allowed.has(target.pathname)||!allowed.has(location.pathname)||target.pathname===location.pathname||location.pathname.startsWith('/campo')||document.querySelector('.crew-navigation-mode,.crew-is-moving,dialog[open]'))return;
 const epoch=++navigationEpoch;
 if(active){active.skipTransition();return}
 event.preventDefault();
 document.documentElement.classList.add('horizon-native-transition');
 let pushed=false;
 try{
  const transition=native.startViewTransition(()=>new Promise<void>(resolve=>{
   let done=false;
   const finish=()=>{if(done)return;done=true;observer.disconnect();window.clearTimeout(timer);resolve()};
   const observer=new MutationObserver(()=>{if(Array.from(document.querySelectorAll('[data-horizon-screen]')).some(el=>el.getAttribute('data-horizon-screen')===target.pathname))finish()});
   const timer=window.setTimeout(finish,650);
   observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-horizon-screen']});
   if(epoch!==navigationEpoch){finish();return}
   pushed=true;try{push(href)}catch{finish()}
  }));
  active=transition;
  void transition.finished.catch(()=>{}).finally(()=>{if(active===transition){active=null;document.documentElement.classList.remove('horizon-native-transition')}});
 }catch{document.documentElement.classList.remove('horizon-native-transition');if(!pushed)push(href)}
}
