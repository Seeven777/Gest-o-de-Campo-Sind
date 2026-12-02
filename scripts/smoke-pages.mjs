#!/usr/bin/env node
/**
 * Smoke HTTP de páginas — não substitui testes autenticados de GPS/Neon/Blob.
 * Uso: npm run test:smoke (com servidor Next em http://127.0.0.1:3100)
 */
import assert from 'node:assert/strict';
const base=process.env.SMOKE_BASE_URL||'http://127.0.0.1:3100';
const pages=[
 '/', '/login', '/aguardando', '/redefinir-senha', '/convite',
 '/dashboard','/agente','/empresas','/campanhas','/cadastros',
 '/rotas','/visitas','/validacoes','/reembolsos',
 '/mapa','/localizacoes','/equipes','/relatorios','/importacoes','/configuracoes','/limpeza',
 '/rotas/00000000-0000-4000-8000-000000000001','/campo/00000000-0000-4000-8000-000000000001'
];
const assets=['/sind-login-desktop.webp','/sind-login-mobile.webp','/manifest.webmanifest','/horizon-icon/180','/horizon-icon/192','/horizon-icon/512'];
async function check(path){
 const res=await fetch(new URL(path,base),{redirect:'manual',signal:AbortSignal.timeout(12000)});
 if(![200,301,302,303,307,308].includes(res.status))
  throw Error(`GET ${path}: HTTP ${res.status}`);
 if(res.status===200){
  if(path==='/manifest.webmanifest'){
   assert.match(res.headers.get('content-type')||'',/json/i);const m=await res.json();assert.equal(m.display,'standalone');assert.equal(m.scope,'/');assert.ok(m.icons.some(i=>i.sizes==='512x512'&&i.src==='/horizon-icon/512'));
  }else if(path.startsWith('/horizon-icon/')){
   assert.match(res.headers.get('content-type')||'',/image\/png/i);const bytes=new Uint8Array(await res.arrayBuffer());assert.ok(bytes.length>500);const size=Number(path.split('/').pop());const view=new DataView(bytes.buffer);assert.equal(view.getUint32(16),size);assert.equal(view.getUint32(20),size);
  }else if(path.endsWith('.webp')){
   assert.match(res.headers.get('content-type')||'',/image\/webp/i,`Content-type incorrecto para ${path}`);
   const bytes=(await res.arrayBuffer()).byteLength;
   assert.ok(bytes>1000,`Imagem vazia: ${path}`);
  }else{
   const html=await res.text();
   assert.ok(html.includes('<html'),`HTML ausente em ${path}`);
   // O App Router embute "This page could not be found." no payload RSC
   // mesmo quando a página existe e retorna HTTP 200. Uma busca de texto
   // produz falsos 404 em TODAS as páginas. O código HTTP é a fonte de verdade.
   assert.ok(!html.includes('<title>404</title>'),`Página 404 efetivamente renderizada em ${path}`);
  }
 }
 console.log('OK',res.status,path);
}
let failed=0;
for(const path of [...pages,...assets]){
 try{await check(path)}catch(e){failed++;console.error('FALHA',path,e instanceof Error?e.message:e)}
}
if(failed){console.error(`${failed} falha(s) no smoke HTTP.`);process.exit(1)}
console.log(`Smoke concluído: ${pages.length} páginas + ${assets.length} imagens.`);
