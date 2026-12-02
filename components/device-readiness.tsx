'use client';
import {useState} from 'react';
import {Download,Smartphone,CheckCircle2,AlertCircle} from 'lucide-react';
type Device={secure:boolean;gps:boolean;camera:boolean;storage:boolean;standalone:boolean};
export function DeviceReadiness({agent}:{agent:boolean}){
 const [device,setDevice]=useState<Device|null>(null);
 function check(){
  let storage=false;try{sessionStorage.setItem('horizon-device-check','1');sessionStorage.removeItem('horizon-device-check');storage=true}catch{}
  setDevice({secure:window.isSecureContext,gps:'geolocation' in navigator,camera:typeof navigator.mediaDevices?.getUserMedia==='function',storage,standalone:window.matchMedia('(display-mode: standalone)').matches||(navigator as Navigator&{standalone?:boolean}).standalone===true});
 }
 return <section className="panel horizon-device-panel">
  <div className="panel-title"><div><small>ACESSO RÁPIDO</small><h2>Horizon no seu dispositivo</h2></div><Smartphone size={25}/></div>
  <p className="muted">Adicione o sistema à tela inicial, sem baixar pela loja de aplicativos.</p>
  <div className="horizon-install-options">
   <div><Download size={20}/><div><strong>Android / Chrome ou Edge</strong><p>Abra o menu do navegador e procure “Instalar app” ou “Adicionar à tela inicial”, quando disponível.</p></div></div>
   <div><Download size={20}/><div><strong>iPhone / iPad</strong><p>Abra no Safari, toque em Compartilhar e selecione “Adicionar à Tela de Início”.</p></div></div>
  </div>
  {agent&&<><button type="button" className="button secondary" onClick={check}>Verificar recursos do dispositivo</button>
   <p className="muted">Verificação local: não solicita GPS ou câmera e não envia dados. As permissões serão solicitadas durante a jornada.</p></>}
  {device&&<div className="horizon-device-results" role="status">{([{label:'Conexão segura (HTTPS)',ok:device.secure},{label:'Recurso de localização disponível',ok:device.gps},{label:'API de câmera disponível',ok:device.camera},{label:'Rascunho temporário permitido',ok:device.storage}]).map(item=><div key={item.label}>{item.ok?<CheckCircle2 size={18}/>:<AlertCircle size={18}/>}<span>{item.label}</span><strong>{item.ok?'Disponível':'Verificar'}</strong></div>)}<p>{device.standalone?'Aberto como aplicativo.':'Aberto no navegador.'}</p></div>}
  <small className="muted">O atalho não habilita operação totalmente offline. Não guardamos mapas, fotos ou respostas de APIs em cache de aplicativo.</small>
 </section>;
}
