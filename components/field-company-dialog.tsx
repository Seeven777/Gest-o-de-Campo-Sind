'use client';
import {useRef,useState} from 'react';
import {Building2,X} from 'lucide-react';
import {normalizeFieldCnpj} from '@/lib/field-discovery';
export function FieldCompanyDialog({routeId,driving,onClose,onAdded}:{routeId:string;driving:boolean;onClose:()=>void;onAdded:()=>Promise<void>}){
 const [form,setForm]=useState({cnpj:'',name:'',street:'',number:'',district:'',city:''}),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false),saved=useRef(false);
 const [savedForRender,setSavedForRender]=useState(false);
 const fields=[['cnpj','CNPJ (se souber)'],['name','Nome da empresa'],['street','Rua / avenida'],['number','Número'],['district','Bairro (opcional)'],['city','Município (cidade)']] as const;
 async function save(){
  if(lock.current||driving)return;
  if(!saved.current&&form.cnpj.trim()&&!normalizeFieldCnpj(form.cnpj)){setError('Confira o CNPJ de 14 dígitos.');return;}
  lock.current=true;setBusy(true);setError('');
  try{
   if(!saved.current){const r=await fetch('/api/campo/'+encodeURIComponent(routeId)+'/empresas',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(form)});const d=await r.json();if(!r.ok)throw Error(d.error||'Não foi possível incluir a empresa.');saved.current=true;setSavedForRender(true);}
   await onAdded();
  }catch(e){setError(saved.current?'Empresa salva. Tente atualizar a jornada novamente.':e instanceof Error?e.message:'Não foi possível incluir a empresa.');}
  finally{lock.current=false;setBusy(false);}
 }
 return <div className="crew-dialog-backdrop" onKeyDown={e=>{if(e.key==='Escape'&&!busy&&!saved.current)onClose()}}>
  <section className="crew-dialog field-company-dialog" role="dialog" aria-modal="true" aria-labelledby="field-company-title">
   <button type="button" className="crew-dialog-x" aria-label="Fechar" disabled={busy||savedForRender} onClick={onClose}><X size={22}/></button>
   <Building2 size={28}/><h2 id="field-company-title">Nova empresa</h2><p>Registre uma empresa encontrada durante a rota, com o veículo estacionado. Sem CNPJ, o registro fica provisório até a central confirmar a identificação.</p>
   <form onSubmit={e=>{e.preventDefault();void save()}}>
    <div className="field-company-grid">{fields.map(([key,label])=><label key={key}>{label}<input autoFocus={key==='cnpj'} required={key!=='district'&&key!=='cnpj'} inputMode={key==='cnpj'?'numeric':undefined} maxLength={key==='cnpj'?18:key==='number'?30:120} placeholder={key==='city'?'Ex.: São Paulo':key==='district'?'Ex.: Barra Funda':key==='cnpj'?'00.000.000/0000-00':undefined} value={form[key]} disabled={busy||savedForRender} onChange={e=>setForm(old=>({...old,[key]:e.target.value}))}/></label>)}</div>
    {driving&&<p role="alert">Pare o veículo em local seguro para continuar.</p>}{error&&<p role="alert" className="crew-inline-error">{error}</p>}
    <button type="submit" className="crew-primary" disabled={busy||driving}>{busy?'Salvando…':savedForRender?'Atualizar jornada':'Adicionar à rota'}</button>
   </form>
  </section>
 </div>;
}
