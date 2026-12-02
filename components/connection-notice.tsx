'use client';
import {useEffect,useRef,useSyncExternalStore} from 'react';
import {WifiOff} from 'lucide-react';
function subscribe(notify:()=>void){window.addEventListener('online',notify);window.addEventListener('offline',notify);return()=>{window.removeEventListener('online',notify);window.removeEventListener('offline',notify)}}
const snapshot=()=>navigator.onLine;
const serverSnapshot=()=>true;
export function ConnectionNotice({compact=false,onReconnect}:{compact?:boolean;onReconnect?:()=>void}){
 const online=useSyncExternalStore(subscribe,snapshot,serverSnapshot);
 const wasOffline=useRef(false);
 useEffect(()=>{if(!online){wasOffline.current=true;return}if(wasOffline.current){wasOffline.current=false;onReconnect?.()}},[online,onReconnect]);
 if(online)return null;
 return <div className={'horizon-connection-notice'+(compact?' compact':'')} role="status"><WifiOff size={18}/><div><strong>Sem conexão com a internet</strong>{!compact&&<span>Mantenha esta tela aberta. Os envios só serão confirmados quando a conexão voltar.</span>}</div></div>;
}
