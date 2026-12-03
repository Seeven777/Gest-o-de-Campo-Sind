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
const navigationRouteId='00000000-0000-4000-8000-000000000008';
const draftRouteId='00000000-0000-4000-8000-000000000004',draftVisitId='00000000-0000-4000-8000-000000000005';
const mockRoute={id:routeId,agent_id:'00000000-0000-4000-8000-000000000010',route_date:'2026-12-01',status:'published',stored_status:'published',campaign_name:'Rota de teste',agent_name:'Agente QA',stops:1,completed_stops:0,can_edit:true,edit_token:'00000000000000000000000000000000'};
const mockStop={id:stopId,establishment_id:'00000000-0000-4000-8000-000000000003',position_order:1,legal_name:'Empresa demonstrativa',trade_name:'Pet QA',street:'Rua de teste',street_number:'100',city:'São Paulo',state:'SP',district:'Centro',postal_code:null,cnpj:null,lat:null,lon:null,visit_id:null,checkin_at:null,checkout_at:null,has_photo:false};
const navigationStop={...mockStop,lat:-23.10,lon:-46.63,trade_name:'Empresa distante (fixture)'};
const navigationPlan={order:[stopId],points:[{id:stopId,lat:navigationStop.lat,lon:navigationStop.lon}],geometry:{type:'LineString',coordinates:[]}};
const fixtures={
 '/api/overview':{totals:{establishments:0,routes:0,visits:0,validated:0,registrations:0,approved_expenses:0},registration_ready:true,role:'admin'},
 '/api/admin/prontidao':{ready:false,checks:[{label:'Ambiente sintético',ready:false}]},
 '/api/horizon':{routes:[],events:[],agents:[],stats:{visits_today:2,review_pending:1,unidentified:0,active_routes:1,missing_stops:1,routes_without_recent_gps:1,open_visits_over_two_hours:0,productivity:[{name:'Agente sintético',visits:2,companies:2,known_counts:1,workers_reported:7}]},updated_at:'2026-12-01T12:00:00Z'},
 '/api/territorio/malha':{type:'FeatureCollection',features:[]},
 '/api/territorio':{items:[],registration_ready:true},
 '/api/cadastros':{items:[],totals:{pending:0,confirmed:0},hasMore:false},
 '/api/access-requests':{requests:[],profiles:[],verifiedWithoutRequest:[],request:{status:'pending'}},
 '/api/rotas/bairros':{cities:[],districts:[]},
 ['/api/rotas/'+routeId]:{route:mockRoute,stops:[mockStop]},
 ['/api/campo/'+routeId]:{route:mockRoute,stops:[mockStop],presence:null},
 ['/api/campo/'+navigationRouteId]:{route:{...mockRoute,id:navigationRouteId,status:'in_progress'},stops:[navigationStop],presence:{active:true,last_seen_at:new Date().toISOString()}},
 ['/api/campo/'+draftRouteId]:{route:{...mockRoute,id:draftRouteId,status:'in_progress'},stops:[{...mockStop,visit_id:draftVisitId,checkin_at:'2026-12-01T12:00:00Z',has_photo:true}],presence:null},
 '/api/despesas':{items:[],summary:{total:0,awaiting_paper:0,in_review:0,approved:0,awaiting_ack:0,legacy_paid:0,disputed:0,acknowledged:0},hasMore:false}
};
const cases=[
 ...['/login','/aguardando','/convite','/redefinir-senha'].map(url=>['public',url]),
 ...['/dashboard','/empresas','/campanhas','/rotas','/rotas/'+routeId,'/visitas','/validacoes','/cadastros','/reembolsos','/mapa','/localizacoes','/equipes','/relatorios','/importacoes','/configuracoes','/limpeza'].map(url=>['admin',url]),
 ...['/dashboard','/rotas','/validacoes'].map(url=>['supervisor',url]),
 ...['/agente','/rotas','/campo/'+routeId,'/campo/'+draftRouteId,'/campo/'+navigationRouteId,'/visitas','/reembolsos','/relatorios','/configuracoes'].map(url=>['agent',url]),
 ...['/cadastros','/configuracoes'].map(url=>['cadastro',url]),
 ...['/reembolsos','/configuracoes'].map(url=>['rh',url])
];
const sizes=[{name:'mobile-narrow',width:320,height:740,navigationOnly:true},{name:'mobile-354',width:354,height:654,navigationOnly:true},{name:'mobile',width:390,height:844},{name:'desktop',width:1440,height:900},{name:'tablet-portrait',width:820,height:1180,tablet:true},{name:'tablet-landscape',width:1180,height:820,tablet:true}];
const tabletCases=new Set(['/dashboard','/rotas','/campo/'+navigationRouteId,'/campo/'+draftRouteId,'/cadastros','/reembolsos','/configuracoes']);
const output=path.resolve('browser-smoke-results');
await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true});
let checked=0;const failures=[];const observations=[];
try{
 for(const size of sizes){
  for(const [role,url] of cases){
   if(size.tablet&&!tabletCases.has(url))continue;
   if(size.navigationOnly&&url!=='/campo/'+navigationRouteId)continue;
   const recordMotion=size.name==='mobile'&&((role==='admin'&&url==='/dashboard')||(role==='agent'&&url==='/campo/'+navigationRouteId));
   const context=await browser.newContext({...(recordMotion?{recordVideo:{dir:path.join(output,'motion-videos'),size:{width:size.width,height:size.height}}}:{}),viewport:{width:size.width,height:size.height},hasTouch:!!size.tablet||size.name.startsWith('mobile'),locale:'pt-BR',timezoneId:'America/Sao_Paulo',serviceWorkers:'block'});
   // Expense transitions below are simulated in this browser context only.
   const financeCase=role==='rh'&&url==='/reembolsos';
   const identityCase=role==='admin'&&url==='/empresas';
   let identityCnpj=null,identityAttempts=0;const identityId=mockStop.establishment_id;
   let expense={id:'00000000-0000-4000-8000-000000000020',agent_id:'00000000-0000-4000-8000-000000000021',agent_name:'Agente sintético',category:'food',amount:29,expense_date:'2026-12-01',description:'Teste de alimentação',campaign_name:'Rota QA',approval_status:'submitted',invoice_reference:'NF-TESTE',invoice_recipient_cnpj:'12345678000199',invoice_issuer_cnpj:null,physical_archive_reference:null,approved_amount:null,payment_reference:null};
   const financeActions=[];
   const navigationCase=role==='agent'&&url==='/campo/'+navigationRouteId;
   const arrivalVisitId='00000000-0000-4000-8000-000000000009';let arrivalAttempts=0,photoAttempts=0,finished=false;
   if(navigationCase){
    await context.grantPermissions(['geolocation'],{origin});await context.setGeolocation({latitude:-23.55,longitude:-46.63,accuracy:10});
    await context.addInitScript(({routeId,plan,stop})=>{
     const source=JSON.stringify(['2026-12-01',[[stop.id,stop.position_order,stop.street||'',stop.street_number||'',stop.city||'',stop.state||'',stop.lat??null,stop.lon??null]]]);let hash=2166136261;for(let i=0;i<source.length;i++){hash^=source.charCodeAt(i);hash=Math.imul(hash,16777619)}
     sessionStorage.setItem('sind-jornada-plan:'+routeId,JSON.stringify({expires:Date.now()+3600000,fingerprint:'field-v2:1:'+(hash>>>0).toString(36),plan}));
     window.__mapCalls=[];const calls=window.__mapCalls;
     const layer=()=>{const l={addTo:()=>l,bindTooltip:()=>l,setLatLng(){},setLatLngs(){},setIcon(){},remove(){},setRadius(){}};return l};
     window.L={map:()=>({remove(){},fitBounds(){calls.push({type:'fit'})},setView(c,zoom){calls.push({type:'view',c,zoom})},invalidateSize(){},panTo(c){calls.push({type:'pan',c})},panBy(){},on(){},off(){},zoomIn(){},zoomOut(){}}),tileLayer:layer,marker:layer,divIcon:x=>x,polyline:layer,circle:layer,latLngBounds:x=>x};
    },{routeId:navigationRouteId,plan:navigationPlan,stop:navigationStop});
   }
   await context.route('**/*',async route=>{
    const request=route.request(),u=new URL(request.url());
    if(u.origin!==origin){await route.abort();return;}
    if(!u.pathname.startsWith('/api/')){await route.continue();return;}
    if(identityCase&&u.pathname==='/api/companies'&&request.method()==='GET'){await route.fulfill({json:{items:[{id:identityId,cnpj:identityCnpj,legal_name:'Empresa demonstrativa',trade_name:'Pet QA',city:'São Paulo',state:'SP',field_status:'pending',registration_state:'pending'}],hasMore:false}});return;}
    if(identityCase&&u.pathname==='/api/companies/identity'&&request.method()==='PATCH'){
     const d=request.postDataJSON();assert.equal(d.id,identityId);assert.equal(d.cnpj,'04252011000110');identityAttempts++;
     if(identityAttempts===1){await route.fulfill({status:409,json:{error:'Este CNPJ já existe na base.'}});return;}
     identityCnpj=d.cnpj;await route.fulfill({json:{ok:true,cnpj:identityCnpj}});return;
    }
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
    if(navigationCase&&u.pathname==='/api/campo/'+navigationRouteId+'/trecho'&&request.method()==='POST'){await route.fulfill({json:{geometry:{type:'LineString',coordinates:[[-46.63,-23.55],[-46.63,-23.5443],[-46.63,-23.10]]},steps:[{instruction:'Conversão de teste',type:0,distance_m:634,duration_s:60,at:[-46.63,-23.5443],route_index:1}],distance_m:50000,duration_s:3600,estimated:true}});return;}
    if(navigationCase&&u.pathname==='/api/campo/localizacao'&&request.method()==='POST'){await route.fulfill({json:{active:true}});return;}
    if(navigationCase&&u.pathname==='/api/campo/visita'&&request.method()==='POST'){
     const d=request.postDataJSON();
     if(d.action==='arrive'&&d.stop_id===stopId&&typeof d.accuracy==='number'&&d.accuracy<=500){arrivalAttempts++;if(arrivalAttempts===1){await route.fulfill({status:503,json:{error:'Falha sintética de chegada'}});return;}await route.fulfill({json:{id:arrivalVisitId}});return;}
     if(d.action==='finish'&&d.visit_id===arrivalVisitId&&d.worker_count===7){finished=true;await route.fulfill({json:{ok:true,route_completed:true}});return;}
     await route.fulfill({status:400,json:{error:'Visita sintética inválida'}});return;
    }
    if(navigationCase&&u.pathname==='/api/campo/foto'&&request.method()==='POST'){photoAttempts++;await route.fulfill(photoAttempts===1?{status:503,json:{error:'Falha sintética de fotografia'}}:{json:{ok:true}});return;}
    if(request.method()!=='GET'){await route.fulfill({status:403,json:{error:'Mutação bloqueada no teste sintético'}});return;}
    const user={id:'00000000-0000-4000-8000-000000000010',name:'Usuário QA',email:'qa@example.invalid',role};
    if(u.pathname==='/api/me'){await route.fulfill(role==='public'?{status:401,json:{error:'Sem sessão'}}:{json:{user}});return;}
    if(u.pathname==='/api/configuracoes'){await route.fulfill({json:{profile:user,administrator:role==='admin',company_count:0,auth_provider:'QA'}});return;}
    if(u.pathname==='/api/rotas'){await route.fulfill({json:{items:role==='agent'?[mockRoute]:[]}});return;}
    if(u.pathname==='/api/access-requests'&&role==='public'){await route.fulfill({status:401,json:{error:'Sem sessão'}});return;}
    if(navigationCase&&u.pathname==='/api/campo/'+navigationRouteId){await route.fulfill({json:{...fixtures[u.pathname],presence:{active:true,last_seen_at:new Date().toISOString()}}});return;}
    await route.fulfill({json:fixtures[u.pathname]||{items:[],hasMore:false}});
   });
   const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
   const key=size.name+'-'+role+'-'+url.replace(/[^a-z0-9]+/gi,'-').slice(0,65);
   try{
    await page.goto(base+url,{waitUntil:'domcontentloaded',timeout:15000});
    const shell=page.locator(role==='public'?'main':'.app-shell');
    await shell.first().waitFor({state:'visible',timeout:15000});
    await page.waitForTimeout(400);
    if(identityCase){
     const trigger=page.getByRole('button',{name:'Identificar CNPJ',exact:true});await trigger.waitFor({state:'visible'});await trigger.scrollIntoViewIfNeeded();await trigger.click();
     const dialog=page.getByRole('dialog',{name:'Identificar CNPJ'});await dialog.waitFor({state:'visible'});
     assert.equal(await dialog.evaluate(el=>el.matches(':modal')),true);
     const input=dialog.getByRole('textbox',{name:'CNPJ confirmado'});assert.equal(await input.evaluate(el=>el===document.activeElement),true);
     await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});await trigger.click();await dialog.waitFor({state:'visible'});
     await input.fill('00000000000000');await dialog.getByRole('button',{name:'Confirmar CNPJ'}).click();await dialog.getByRole('alert').waitFor();assert.equal(identityAttempts,0);
     await input.fill('04.252.011/0001-10');await dialog.getByRole('button',{name:'Confirmar CNPJ'}).click();await dialog.getByText('Este CNPJ já existe na base.',{exact:true}).waitFor();
     await dialog.getByRole('button',{name:'Confirmar CNPJ'}).click();await dialog.waitFor({state:'hidden'});await page.getByText('CNPJ identificado: 04.252.011/0001-10',{exact:true}).waitFor();assert.equal(identityAttempts,2);assert.equal(await trigger.count(),0);
    }
    if((role==='admin'||role==='supervisor')&&url==='/dashboard'){
     const attention=page.getByRole('region',{name:'Atenção operacional'});
     await attention.getByRole('link',{name:/Endereços pendentes/}).waitFor({state:'visible'});
     await attention.getByText('Produtividade de hoje',{exact:true}).click();
     await attention.getByText('Quantidade confirmada em 1 de 2 visitas.',{exact:true}).waitFor({state:'visible'});
     assert.equal(await attention.getByText('7',{exact:true}).count(),1);
    }
    if(role==='admin'&&url==='/dashboard'&&(size.name==='mobile'||size.name==='tablet-portrait')){
     await page.getByRole('button',{name:'Abrir todas as funções'}).click();
     const menu=page.getByRole('dialog',{name:'Áreas de trabalho'});
     await menu.waitFor({state:'visible'});
     const opening=await menu.evaluate(el=>{const a=el.getAnimations().find(a=>a.effect?.getTiming().duration===540);const frames=a?.effect?.getKeyframes?.()||[];return {active:!!a,from:frames[0]?.scale,to:frames.at(-1)?.scale}});assert.ok(opening.active&&opening.from!==opening.to,'Menu não realizou expansão geométrica: '+JSON.stringify(opening));
     assert.equal(await menu.evaluate(el=>el.classList.contains("motion-dock-sheet")&&el.classList.contains('motion-morph-surface')),true);assert.equal(await page.locator('.horizon-motion-progress').count(),1);
     assert.equal(await page.locator(".motion-dock-indicator").getAttribute("aria-hidden"),"true");assert.equal(await page.locator(".glass-dock-reflection").count(),1);
     const palette=await menu.evaluate(el=>{const style=getComputedStyle(el),dock=getComputedStyle(document.querySelector('.glass-dock'));return {background:style.backgroundColor,heading:getComputedStyle(el.querySelector('h2')).color,blur:style.backdropFilter,dockBlur:dock.backdropFilter,reflection:style.backgroundImage,supported:CSS.supports('backdrop-filter','blur(1px)'),reducedTransparency:matchMedia('(prefers-reduced-transparency: reduce)').matches,highContrast:matchMedia('(prefers-contrast: more)').matches};});
     assert.equal(palette.heading,'rgb(36, 33, 30)');assert.ok(palette.reflection.includes('gradient'));
     if(palette.supported){assert.equal(palette.reducedTransparency,false,'Fixture deve usar transparência normal: '+JSON.stringify(palette));assert.equal(palette.highContrast,false,'Fixture deve usar contraste normal: '+JSON.stringify(palette));assert.ok(palette.blur.includes('blur('),'Desfoque do menu ausente: '+JSON.stringify(palette));assert.ok(palette.dockBlur.includes('blur('),'Desfoque do dock ausente: '+JSON.stringify(palette));assert.match(palette.background,/^rgba\(/,'Superfície opaca: '+JSON.stringify(palette));}
     await page.emulateMedia({contrast:'more'});const contrast=await menu.evaluate(el=>({blur:getComputedStyle(el).backdropFilter,background:getComputedStyle(el).backgroundColor}));assert.equal(contrast.blur,'none');assert.equal(contrast.background,'rgb(255, 255, 255)');await page.emulateMedia({contrast:'no-preference'});

     await menu.getByRole('button',{name:'Fechar',exact:true}).click();const closing=page.locator('.dock-more-root[data-motion-closing=true]');await closing.waitFor({state:'attached',timeout:2000});assert.ok(await closing.locator('.motion-dock-sheet').evaluate(el=>getComputedStyle(el).animationName==='hm-deck-dismiss'));await menu.waitFor({state:'hidden'});
    }
    if(role==='admin'&&url==='/dashboard'){
     await page.getByRole('button',{name:'Buscar área de trabalho'}).click();
     const search=page.getByRole('dialog',{name:'Ir para uma área'});
     await search.waitFor({state:'visible'});assert.ok(await search.evaluate(el=>getComputedStyle(el).animationName==='hm-surface-open'||matchMedia('(prefers-reduced-motion: reduce)').matches),'Busca sem transição de abertura');
     await search.getByRole('textbox').fill('pagamentos');
     await search.getByRole('link',{name:'Reembolsos'}).waitFor({state:'visible'});
     assert.equal(await search.getByRole('link').count(),1);
     await search.getByRole('button',{name:'Fechar busca'}).click();
     if(size.name==='mobile'){
      const supported=await page.evaluate(()=>{if(typeof document.startViewTransition!=='function'||matchMedia('(prefers-reduced-motion: reduce)').matches)return false;const start=document.startViewTransition.bind(document);window.__horizonNativeMotion={started:0,ready:0};document.startViewTransition=(callback)=>{window.__horizonNativeMotion.started++;const transition=start(callback);void transition.ready.then(()=>{window.__horizonNativeMotion.ready++}).catch(()=>{});return transition};return true});
      await page.getByRole('navigation',{name:'Áreas principais'}).getByRole('link',{name:'Captação'}).click();await page.waitForURL('**/empresas');await page.locator('[data-horizon-screen="/empresas"]').waitFor({state:'visible',timeout:15000});await page.waitForFunction(()=>!document.documentElement.classList.contains('horizon-native-transition'),{},{timeout:5000});
      if(supported){const result=await page.evaluate(()=>window.__horizonNativeMotion);assert.ok(result.started===1&&result.ready===1,'Transição nativa não foi exibida: '+JSON.stringify(result));}
     }
    }
    if(role==='agent'&&url==='/configuracoes'){
     await page.getByRole('button',{name:'Verificar recursos do dispositivo'}).click();
     await page.getByText('Rascunho temporário permitido',{exact:true}).waitFor({state:'visible'});
    }
    if(navigationCase){
     await page.getByText('Conversão de teste',{exact:true}).waitFor({state:'visible',timeout:15000});
     await page.waitForFunction(()=>window.__mapCalls.some(x=>x.type==='view'&&x.zoom>=15&&Math.abs(x.c[0]+23.55)<.01));
     const arrival=page.getByRole('button',{name:'Cheguei ao local',exact:true});await arrival.waitFor({state:'visible'});
     const sheet=page.locator('.crew-mapfirst-sheet');
     assert.equal(await sheet.getAttribute('data-sheet-level'),'compact');
     const assertSheet=async()=>{const layout=await sheet.evaluate(el=>{const b=el.getBoundingClientRect(),children=Array.from(el.children).filter(x=>x.getClientRects().length).map(x=>{const r=x.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom}});return {display:getComputedStyle(el).display,direction:getComputedStyle(el).flexDirection,overflow:el.scrollWidth-el.clientWidth,left:b.left,right:b.right,viewport:document.documentElement.clientWidth,stacked:children.every((r,i)=>i===0||r.top>=children[i-1].bottom-2),inside:children.every(r=>r.left>=b.left-1&&r.right<=b.right+1)}});assert.equal(layout.display,'flex');assert.equal(layout.direction,'column');assert.ok(layout.overflow<=2&&layout.inside&&layout.stacked&&layout.left>=-1&&layout.right<=layout.viewport+1,JSON.stringify(layout));};await assertSheet();
     const glass=await sheet.evaluate(el=>({blur:getComputedStyle(el).backdropFilter,reflection:getComputedStyle(el).backgroundImage,supported:CSS.supports('backdrop-filter','blur(1px)')}));
     assert.ok(glass.reflection.includes('gradient'));if(glass.supported)assert.ok(glass.blur.includes('blur('),'Painel não apresenta material de vidro');
     const theme=await page.locator('.crew-route-map').evaluate(el=>{const probe=document.createElement('div');probe.className='leaflet-container';const tile=document.createElement('div');tile.className='leaflet-tile-pane';probe.appendChild(tile);el.appendChild(probe);const style={background:getComputedStyle(probe).backgroundColor,filter:getComputedStyle(tile).filter};probe.remove();return style});
     assert.equal(theme.background,'rgb(24, 26, 28)');assert.ok(theme.filter.includes('invert(1)'), 'Tema escuro não aplicado aos tiles');
     const discovery=page.getByRole('button',{name:'Adicionar empresa encontrada',exact:true});assert.equal(await discovery.count(),0);
     assert.equal(await page.getByRole('link',{name:'Abrir a próxima empresa no Waze'}).count(),0);
     const mapBox=await page.locator('.crew-route-map').boundingBox(),root=await page.locator('.crew-root').boundingBox(),compact=await sheet.boundingBox();
     assert.ok(mapBox&&root&&compact&&mapBox.width>=root.width-3&&mapBox.height>=root.height-3,'Mapa não ocupa a tela toda');
     assert.ok(compact.height<root.height*.36+3,'Painel compacto muito alto');
     await page.getByRole('button',{name:'Expandir detalhes',exact:true}).click();assert.equal(await sheet.getAttribute('data-sheet-level'),'details');
     await page.getByRole('link',{name:'Abrir a próxima empresa no Waze'}).waitFor({state:'visible'});
     await page.getByRole('button',{name:'Mais opções',exact:true}).click();assert.equal(await sheet.getAttribute('data-sheet-level'),'actions');
     assert.equal(await sheet.getAttribute('data-motion-panel'),'enabled');
     await sheet.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{}))));
     const expanded=await sheet.boundingBox();assert.ok(expanded&&compact&&expanded.height>=compact.height,'Painel expandido não pode diminuir');await assertSheet();
     await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await sheet.locator('.motion-field-reveal').evaluate(el=>getComputedStyle(el).animationName),'none');await page.emulateMedia({reducedMotion:'no-preference'});
     await discovery.waitFor({state:'visible'});assert.equal((await discovery.innerText()).trim(),'Adicionar empresa');
     await page.getByRole('button',{name:'Liberar o mapa',exact:true}).click();assert.equal(await sheet.getAttribute('data-sheet-level'),'compact');
     await page.getByRole('button',{name:'Expandir detalhes',exact:true}).click();await page.getByRole('button',{name:'Mais opções',exact:true}).click();
     await page.getByRole('button',{name:'Ver percurso completo',exact:true}).click();await page.waitForFunction(()=>window.__mapCalls.at(-1)?.type==='fit');assert.equal(await sheet.getAttribute('data-sheet-level'),'compact');
     await page.getByRole('button',{name:'Voltar à navegação',exact:true}).click();await page.waitForFunction(()=>{const x=window.__mapCalls.at(-1);return x?.type==='view'&&x.zoom>=15&&Math.abs(x.c[0]+23.55)<.01});
     await arrival.click();const confirm=page.getByRole('dialog',{name:'Você chegou à empresa?'});await confirm.waitFor({state:'visible'});assert.equal(await confirm.evaluate(el=>el.classList.contains('motion-morph-surface')),true);assert.ok(await confirm.evaluate(el=>el.getAnimations().some(a=>a.effect?.getTiming().duration===540)),'A confirmação não iniciou a expansão geométrica');
     const sim=confirm.getByRole('button',{name:'Simular chegada (QA)',exact:true});
     assert.equal(await sim.count(),0);const slider=confirm.getByRole('button',{name:'SIM, CHEGUEI'});await slider.waitFor({state:'visible'});await confirm.evaluate(el=>Promise.all(el.getAnimations({subtree:true}).filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))));const sliderBox=await slider.boundingBox();assert.ok(sliderBox);await page.mouse.move(sliderBox.x+25,sliderBox.y+sliderBox.height/2);await page.mouse.down();await page.mouse.move(sliderBox.x+sliderBox.width*.35,sliderBox.y+sliderBox.height/2,{steps:5});await page.mouse.up();assert.equal(arrivalAttempts,0);await slider.click();
     await confirm.getByRole('alert').filter({hasText:'Registro não confirmado: Falha sintética de chegada'}).waitFor({state:'visible',timeout:15000});assert.equal(arrivalAttempts,1);
     await confirm.evaluate(el=>Promise.all(el.getAnimations({subtree:true}).filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))));const retryBox=await confirm.getByRole('button',{name:'SIM, CHEGUEI'}).boundingBox();assert.ok(retryBox);await page.mouse.move(retryBox.x+20,retryBox.y+retryBox.height/2);await page.mouse.down();await page.mouse.move(retryBox.x+retryBox.width-20,retryBox.y+retryBox.height/2,{steps:12});await page.mouse.up();await page.getByText('FOTO DA FACHADA',{exact:true}).waitFor({state:'visible',timeout:15000});assert.equal(arrivalAttempts,2);
     // Generate a valid photo fixture with the same browser decoder used by the app.
     const jpeg=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=320;canvas.height=240;const ctx=canvas.getContext('2d');ctx.fillStyle='#ddd';ctx.fillRect(0,0,320,240);ctx.fillStyle='#555';ctx.fillRect(50,50,220,160);ctx.fillStyle='#ff7900';ctx.fillRect(70,65,180,30);return canvas.toDataURL('image/jpeg',.85).split(',')[1]});
     await page.locator('input[type=file]').setInputFiles({name:'fachada-teste.jpg',mimeType:'image/jpeg',buffer:Buffer.from(jpeg,'base64')});
     await page.getByText('Falha sintética de fotografia',{exact:true}).waitFor({state:'visible',timeout:15000}).catch(async e=>{throw Error('Foto não atingiu a API simulada: '+(await page.locator('.crew-form-panel').innerText()).slice(0,800)+'; '+e.message)});
     const retryPhoto=page.getByRole('button',{name:'TENTAR ENVIAR A MESMA FOTO'});await retryPhoto.waitFor({state:'visible',timeout:15000});assert.equal(photoAttempts,1);await retryPhoto.click();await page.getByRole('heading',{name:'Registrar visita',exact:true}).waitFor({state:'visible',timeout:15000});assert.equal(photoAttempts,2);
     const q=page.locator('.horizon-question');assert.equal(await q.count(),4);for(let i=0;i<await q.count();i++){await q.nth(i).locator('.navigator-answer').first().click();assert.equal(await q.nth(i).locator('input[type=radio]:checked').count(),1)}
     await page.locator('#crew-workers').fill('7');const submit=page.getByRole('button',{name:'Concluir visita'});await submit.click();await page.getByText('VISITA ENVIADA!',{exact:true}).waitFor({state:'visible',timeout:15000});assert.equal(finished,true);assert.equal(await page.locator('.motion-success-check').count(),1);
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
    if(dimensions.width>dimensions.viewport+4){observations.push({key,overflow:dimensions.width-dimensions.viewport});if(size.tablet)assert.fail('Overflow horizontal no tablet: '+(dimensions.width-dimensions.viewport)+'px');}
    await page.screenshot({path:path.join(output,key+'.png'),animations:'disabled',timeout:5000});
    checked++;console.log('BROWSER OK',key);
   }catch(e){const diagnostic=navigationCase?{arrivalAttempts,photoAttempts,finished,screen:(await page.locator('body').innerText().catch(()=>'' )).slice(0,1200)}:undefined;failures.push({key,error:e instanceof Error?e.message:String(e),errors,diagnostic});console.error('BROWSER FALHA',key,e instanceof Error?e.message:e);if(diagnostic)console.error('DIAGNÓSTICO SINTÉTICO',JSON.stringify(diagnostic));await page.screenshot({path:path.join(output,key+'-failure.png'),animations:'disabled',timeout:5000}).catch(()=>{});}
   finally{await context.close();if(recordMotion&&page.video())await page.video().saveAs(path.join(output,'motion-'+key+'.webm'));}
  }
 }
}finally{await browser.close();}
console.log('BROWSER RESUMO',JSON.stringify({checked,failed:failures.length,overflow:observations}));
if(failures.length){console.error(JSON.stringify(failures,null,2));process.exit(1)}
