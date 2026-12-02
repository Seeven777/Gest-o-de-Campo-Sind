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
 '/api/horizon':{routes:[],events:[],agents:[],stats:{visits_today:2,review_pending:1,unidentified:0,active_routes:1,missing_stops:1,routes_without_recent_gps:1,open_visits_over_two_hours:0,productivity:[{name:'Agente sintético',visits:2,companies:2,known_counts:1,workers_reported:7}]},updated_at:'2026-12-01T12:00:00Z'},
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
   // Expense transitions below are simulated in this browser context only.
   const financeCase=role==='rh'&&url==='/reembolsos';
   let expense={id:'00000000-0000-4000-8000-000000000020',agent_id:'00000000-0000-4000-8000-000000000021',agent_name:'Agente sintético',category:'food',amount:29,expense_date:'2026-12-01',description:'Teste de alimentação',campaign_name:'Rota QA',approval_status:'submitted',invoice_reference:'NF-TESTE',invoice_recipient_cnpj:'12345678000199',invoice_issuer_cnpj:null,physical_archive_reference:null,approved_amount:null,payment_reference:null};
   const financeActions=[];
   await context.route('**/*',async route=>{
    const request=route.request(),u=new URL(request.url());
    if(u.origin!==origin){await route.abort();return;}
    if(!u.pathname.startsWith('/api/')){await route.continue();return;}
    if(financeCase&&u.pathname==='/api/despesas'&&request.method()==='PATCH'){
     const d=request.postDataJSON();
     const review=d.action==='review'&&expense.approval_status==='submitted'&&d.recipient_checked===true&&d.accounting_checked===true&&d.invoice_issuer_cnpj?.length===14&&d.archive_reference&&d.accounting_reference;
     const pay=d.action==='pay'&&expense.approval_status==='approved'&&d.payment_executed===true&&d.paid_amount===29&&d.payment_reference;
     if(!review&&!pay){await route.fulfill({status:400,json:{error:'Transição sintética inválida'}});return;}
     financeActions.push(d.action);
     expense={...expense,...(review?{approval_status:'approved',approved_amount:29,receipt_received_at:'2026-12-01T12:00:00Z',physical_archive_reference:d.archive_reference,accounting_reference:d.accounting_reference,accounting_contact:d.accounting_contact}:{approval_status:'paid',paid_amount:29,paid_at:'2026-12-01T12:00:00Z',payment_reference:d.payment_reference,payment_date:d.payment_date})};
     await route.fulfill({json:{ok:true,status:expense.approval_status}});return;
    }
    if(financeCase&&u.pathname==='/api/despesas'&&request.method()==='GET'){
     const status=u.searchParams.get('status')||'',state=expense.approval_status;
     const visible=!status||status===state||status==='actionable'&&state!=='paid';
     await route.fulfill({json:{items:visible?[expense]:[],hasMore:false,summary:{total:1,awaiting_paper:state==='submitted'?1:0,in_review:0,approved:state==='approved'?1:0,awaiting_ack:state==='paid'?1:0,legacy_paid:0,disputed:0,acknowledged:0}}});return;
    }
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
    if((role==='admin'||role==='supervisor')&&url==='/dashboard'){
     const attention=page.getByRole('region',{name:'Atenção operacional'});
     await attention.getByRole('link',{name:/Endereços pendentes/}).waitFor({state:'visible'});
     await attention.getByText('Produtividade de hoje',{exact:true}).click();
     await attention.getByText('Quantidade confirmada em 1 de 2 visitas.',{exact:true}).waitFor({state:'visible'});
     assert.equal(await attention.getByText('7',{exact:true}).count(),1);
    }
    if(role==='admin'&&url==='/dashboard'){
     await page.getByRole('button',{name:'Buscar área de trabalho'}).click();
     const search=page.getByRole('dialog',{name:'Ir para uma área'});
     await search.getByRole('textbox').fill('pagamentos');
     await search.getByRole('link',{name:'Reembolsos'}).waitFor({state:'visible'});
     assert.equal(await search.getByRole('link').count(),1);
     await search.getByRole('button',{name:'Fechar busca'}).click();
    }
    if(role==='agent'&&url==='/configuracoes'){
     await page.getByRole('button',{name:'Verificar recursos do dispositivo'}).click();
     await page.getByText('Rascunho temporário permitido',{exact:true}).waitFor({state:'visible'});
    }
    if(url==='/campo/'+draftRouteId){
     await page.locator('#crew-workers').fill('7');
     await page.locator('#crew-notes').fill('Rascunho sintético');
     await page.getByText('Rascunho salvo nesta aba',{exact:true}).waitFor({state:'visible',timeout:5000});
     await page.reload({waitUntil:'domcontentloaded'});
     await page.getByText('Rascunho salvo nesta aba',{exact:true}).waitFor({state:'visible',timeout:10000});
     assert.equal(await page.locator('#crew-workers').inputValue(),'7');
     assert.equal(await page.locator('#crew-notes').inputValue(),'Rascunho sintético');
     await context.setOffline(true);
     await page.getByText('Sem conexão com a internet',{exact:true}).waitFor({state:'visible'});
     assert.equal(await page.locator('#crew-workers').inputValue(),'7');
     await context.setOffline(false);
     await page.getByText('Sem conexão com a internet',{exact:true}).waitFor({state:'hidden'});
    }
    if(financeCase){
     await page.getByRole('button',{name:'Conferir e aprovar',exact:true}).click();
     const form=page.locator('.expense-action-form');
     await form.getByLabel('CNPJ do fornecedor emissor (14 caracteres)',{exact:true}).fill('12345678000199');
     await form.getByLabel('Local/protocolo da nota física',{exact:true}).fill('Arquivo de teste');
     await form.getByLabel('Referência da conferência',{exact:true}).fill('Protocolo QA');
     assert.equal(await form.getByRole('button',{name:'Conferir e aprovar',exact:true}).isDisabled(),true);
     await form.getByRole('checkbox').check();
     await form.getByRole('button',{name:'Conferir e aprovar',exact:true}).click();
     await page.getByRole('button',{name:'Registrar pagamento efetuado',exact:true}).click();
     await form.getByLabel('Identificador do pagamento realizado',{exact:true}).fill('PIX-SINTETICO');
     assert.equal(await form.getByRole('button',{name:'Registrar pagamento efetuado',exact:true}).isDisabled(),true);
     await form.getByRole('checkbox').check();
     await form.getByRole('button',{name:'Registrar pagamento efetuado',exact:true}).click();
     await page.getByText('Registrar pagamento efetuado — registro salvo com histórico.',{exact:true}).waitFor({state:'visible',timeout:10000});
     await page.getByRole('button',{name:'Todas',exact:true}).click();
     await page.getByRole('article').getByText('Pagamento informado pelo RH',{exact:true}).waitFor({state:'visible',timeout:10000});
     assert.deepEqual(financeActions,['review','pay']);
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
