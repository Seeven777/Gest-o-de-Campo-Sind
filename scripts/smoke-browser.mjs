#!/usr/bin/env node
/** Browser smoke with synthetic fixtures only. No real users, writes or GPS. */
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const modulePath=process.env.PLAYWRIGHT_MODULE_PATH;
const {chromium}=modulePath?await import(pathToFileURL(modulePath).href):await import('playwright');
const base=process.env.SMOKE_BASE_URL||'http://127.0.0.1:3100';
const origin=new URL(base).origin;
const routeId='00000000-0000-4000-8000-000000000001',stopId='00000000-0000-4000-8000-000000000002';
const draftRouteId='00000000-0000-4000-8000-000000000004',draftVisitId='00000000-0000-4000-8000-000000000005';
const mockRoute={id:routeId,agent_id:'00000000-0000-4000-8000-000000000010',route_date:'2026-12-01',status:'published',stored_status:'published',campaign_name:'Rota de teste',agent_name:'Agente QA',stops:1,completed_stops:0,can_edit:true,edit_token:'00000000000000000000000000000000'};
const mockStop={id:stopId,establishment_id:'00000000-0000-4000-8000-000000000003',position_order:1,legal_name:'Empresa demonstrativa',trade_name:'Pet QA',street:'Rua de teste',street_number:'100',city:'São Paulo',state:'SP',district:'Centro',postal_code:null,cnpj:null,lat:null,lon:null,visit_id:null,checkin_at:null,checkout_at:null,has_photo:false};
const fixtures={
 '/api/overview':{totals:{establishments:0,routes:0,visits:0,validated:0,registrations:0,approved_expenses:0},registration_ready:true},
 '/api/admin/prontidao':{ready:false,checks:[{label:'Ambiente sintético',ready:false}]},
 '/api/horizon':{routes:[],events:[],agents:[],stats:{visits_today:0,review_pending:0,unidentified:0,active_routes:0},updated_at:'2026-12-01T12:00:00Z'},
 '/api/territorio/malha':{type:'FeatureCollection',features:[]},
 '/api/territorio':{items:[],registration_ready:true},
 '/api/cadastros':{items:[],totals:{pending:0,confirmed:0},hasMore:false},
 '/api/access-requests':{requests:[],profiles:[],verifiedWithoutRequest:[],request:{status:'pending'}},
 '/api/rotas/bairros':{cities:[],districts:[]},
 ['/api/rotas/'+routeId]:{route:mockRoute,stops:[mockStop]},
 ['/api/campo/'+routeId]:{route:mockRoute,stops:[mockStop],presence:null},
 ['/api/campo/'+draftRouteId]:{route:{...mockRoute,id:draftRouteId,status:'in_progress'},stops:[{...mockStop,visit_id:draftVisitId,checkin_at:'2026-12-01T12:00:00Z',has_photo:true}],presence:null},
 '/api/despesas':{items:[],summary:{total:0,awaiting_paper:0,in_review:0,approved:0,awaiting_ack:0,legacy_paid:0,disputed:0,acknowledged:0},hasMore:false}
};
const cases=[
 ...['/login','/aguardando','/convite','/redefinir-senha'].map(url=>['public',url]),
 ...['/dashboard','/empresas','/campanhas','/rotas','/rotas/'+routeId,'/visitas','/validacoes','/cadastros','/reembolsos','/mapa','/localizacoes','/equipes','/relatorios','/importacoes','/configuracoes','/limpeza'].map(url=>['admin',url]),
 ...['/dashboard','/rotas','/validacoes'].map(url=>['supervisor',url]),
 ...['/agente','/rotas','/campo/'+routeId,'/campo/'+draftRouteId,'/visitas','/reembolsos','/relatorios','/configuracoes'].map(url=>['agent',url]),
 ...['/cadastros','/configuracoes'].map(url=>['cadastro',url]),
 ...['/reembolsos','/configuracoes'].map(url=>['rh',url])
];
const sizes=[{name:'mobile',width:390,height:844},{name:'desktop',width:1440,height:900}];
const output=path.resolve('browser-smoke-results');
await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true});
let checked=0;const failures=[];const observations=[];
try{
 for(const size of sizes){
  for(const [role,url] of cases){
   const context=await browser.newContext({viewport:{width:size.width,height:size.height},locale:'pt-BR',timezoneId:'America/Sao_Paulo',serviceWorkers:'block'});
   await context.route('**/*',async route=>{
    const request=route.request(),u=new URL(request.url());
    if(u.origin!==origin){await route.abort();return;}
    if(!u.pathname.startsWith('/api/')){await route.continue();return;}
    if(request.method()!=='GET'){await route.fulfill({status:403,json:{error:'Mutação bloqueada no teste sintético'}});return;}
    const user={id:'00000000-0000-4000-8000-000000000010',name:'Usuário QA',email:'qa@example.invalid',role};
    if(u.pathname==='/api/me'){await route.fulfill(role==='public'?{status:401,json:{error:'Sem sessão'}}:{json:{user}});return;}
    if(u.pathname==='/api/configuracoes'){await route.fulfill({json:{profile:user,administrator:role==='admin',company_count:0,auth_provider:'QA'}});return;}
    if(u.pathname==='/api/rotas'){await route.fulfill({json:{items:role==='agent'?[mockRoute]:[]}});return;}
    if(u.pathname==='/api/access-requests'&&role==='public'){await route.fulfill({status:401,json:{error:'Sem sessão'}});return;}
    await route.fulfill({json:fixtures[u.pathname]||{items:[],hasMore:false}});
   });
   const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
   const key=size.name+'-'+role+'-'+url.replace(/[^a-z0-9]+/gi,'-').slice(0,65);
   try{
    await page.goto(base+url,{waitUntil:'domcontentloaded',timeout:15000});
    const shell=page.locator(role==='public'?'main':'.app-shell');
    await shell.first().waitFor({state:'visible',timeout:15000});
    await page.waitForTimeout(400);
    if(url==='/campo/'+draftRouteId){
     await page.locator('#crew-workers').fill('7');
     await page.locator('#crew-notes').fill('Rascunho sintético');
     await page.getByText('Rascunho salvo nesta aba',{exact:true}).waitFor({state:'visible',timeout:5000});
     await page.reload({waitUntil:'domcontentloaded'});
     await page.getByText('Rascunho salvo nesta aba',{exact:true}).waitFor({state:'visible',timeout:10000});
     assert.equal(await page.locator('#crew-workers').inputValue(),'7');
     assert.equal(await page.locator('#crew-notes').inputValue(),'Rascunho sintético');
    }
    const title=await page.locator('body').innerText();
    assert.ok(title.trim().length>25,'Tela sem conteúdo');
    assert.ok(!/Application error: a client-side exception/i.test(title),'Erro de renderização');
    assert.deepEqual(errors,[],'Exceções JavaScript');
    const dimensions=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,width:document.documentElement.scrollWidth}));
    if(dimensions.width>dimensions.viewport+4)observations.push({key,overflow:dimensions.width-dimensions.viewport});
    await page.screenshot({path:path.join(output,key+'.png'),animations:'disabled',timeout:5000});
    checked++;console.log('BROWSER OK',key);
   }catch(e){failures.push({key,error:e instanceof Error?e.message:String(e),errors});console.error('BROWSER FALHA',key,e instanceof Error?e.message:e);}
   finally{await context.close();}
  }
 }
}finally{await browser.close();}
console.log('BROWSER RESUMO',JSON.stringify({checked,failed:failures.length,overflow:observations}));
if(failures.length){console.error(JSON.stringify(failures,null,2));process.exit(1)}
