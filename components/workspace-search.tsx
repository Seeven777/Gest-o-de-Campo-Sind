'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {Search,X,ArrowUpRight,type LucideIcon} from 'lucide-react';
import {searchAreas} from '@/lib/workspace-search';
type Item={href:string;label:string;icon:LucideIcon};
export function WorkspaceSearch({items,pathname}:{items:readonly Item[];pathname:string}){
 const dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null),trigger=useRef<HTMLButtonElement>(null);
 const [query,setQuery]=useState('');
 const open=()=>{setQuery('');if(dialog.current&&!dialog.current.open){dialog.current.showModal();input.current?.focus()}};
 useEffect(()=>{
  const handler=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!e.repeat){const target=e.target;if(target instanceof HTMLElement&&(target.matches('input,textarea,select')||target.isContentEditable))return;e.preventDefault();setQuery('');if(dialog.current&&!dialog.current.open){dialog.current.showModal();input.current?.focus()}}};
  window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler);
 },[]);
 useEffect(()=>{dialog.current?.close()},[pathname]);
 const results=searchAreas(items,query);
 return <>
  <button ref={trigger} className="icon-btn horizon-search-trigger" type="button" aria-label="Buscar área de trabalho" title="Buscar área (Ctrl+K)" onClick={open}><Search size={20}/></button>
  <dialog ref={dialog} className="horizon-search-dialog" aria-labelledby="horizon-search-title" onClose={()=>trigger.current?.focus()}>
   <div className="horizon-search-head"><h2 id="horizon-search-title">Ir para uma área</h2><button type="button" className="icon-btn" aria-label="Fechar busca" onClick={()=>dialog.current?.close()}><X size={20}/></button></div>
   <label className="horizon-search-input"><Search size={19}/><input ref={input} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Ex.: GPS, pagamentos, visitas" aria-label="Pesquisar áreas disponíveis"/></label>
   <p className="horizon-search-hint">Somente funções disponíveis para seu perfil.</p>
   <div className="horizon-search-results">{results.map(({href,label,icon:Icon})=><Link key={href} href={href} prefetch={false} onClick={()=>dialog.current?.close()} aria-current={pathname===href?'page':undefined}><Icon size={20}/><span>{label}</span><ArrowUpRight size={15}/></Link>)}{!results.length&&<p role="status">Nenhuma área encontrada.</p>}</div>
  </dialog>
 </>;
}
