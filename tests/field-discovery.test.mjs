import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeFieldCnpj,validWorkerCount,parseWorkerAnswer,fieldDiscoveryKey} from '../lib/field-discovery.ts';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('quantidade de trabalhadores diferencia zero, desconhecido e resposta ausente',()=>{
 assert.equal(parseWorkerAnswer('0'),0);assert.equal(parseWorkerAnswer('12'),12);assert.equal(parseWorkerAnswer('unknown'),null);assert.equal(parseWorkerAnswer(''),undefined);assert.equal(validWorkerCount(undefined),false);assert.equal(validWorkerCount(null),true);
});
test('quantidade rejeita decimais, negativos, strings e valores acima do limite',()=>{
 for(const v of [-1,1.5,100001,NaN,Infinity,'8',undefined])assert.equal(validWorkerCount(v),false);
 for(const v of ['1.5','-1','1e3','100001',' '])assert.equal(parseWorkerAnswer(v),undefined);
});
test('CNPJ é validado com dígitos verificadores e formatação não altera identidade',()=>{
 assert.equal(normalizeFieldCnpj('04.252.011/0001-10'),'04252011000110');
 for(const v of ['','00000000000000','04252011000111','abc04252011000110',null])assert.equal(normalizeFieldCnpj(v),null);
});
test('chave provisória normaliza acentos e espaços, distingue endereços',()=>{
 assert.equal(fieldDiscoveryKey(['Pet São João','Rua A','1','São Paulo']),fieldDiscoveryKey(['  PET SAO   JOAO ','rua a','1','sao paulo']));
 assert.notEqual(fieldDiscoveryKey(['Pet','Rua A','1','SP']),fieldDiscoveryKey(['Pet','Rua A','2','SP']));
});
test('inclusão de campo é restrita à rota ativa, mantém limite e usa transação/auditoria',()=>{
 const s=read('app/api/campo/[id]/empresas/route.ts');assert.match(s,/user.role!=='agent'/);assert.match(s,/agent_id=\$2 and status='in_progress' for update/);assert.match(s,/isolationLevel:'Serializable'/);assert.match(s,/field.company_added/);assert.match(s,/other.route_date=r.route_date/);assert.match(s,/<49/);
});
test('finalização da visita persiste contagem e bloqueia rota antes de concluir',()=>{
 const s=read('app/api/campo/visita/route.ts');assert.match(s,/validWorkerCount\(workerCount\)/);assert.match(s,/worker_count=\$11/);assert.match(s,/for update of r/);assert.match(s,/sql.transaction/);
});
test('migração permite identidade provisória sem CNPJ falso e mantém chave única',()=>{
 const s=read('neon/010_campo_trabalhadores.sql');assert.match(s,/worker_count integer CHECK/);assert.match(s,/cnpj DROP NOT NULL/);assert.match(s,/CREATE UNIQUE INDEX/);assert.match(s,/source='field_discovery' AND discovery_key IS NOT NULL/);
});
test('cadastro oficial exige identificação e identificação é reservada à central',()=>{
 const s=read('app/api/cadastros/route.ts');assert.match(s,/e\.cnpj is not null/);assert.match(s,/and cnpj is not null for update/);
 const identity=read('app/api/companies/identity/route.ts');assert.match(identity,/\['admin','supervisor'\]/);assert.match(identity,/where id=\$1 and cnpj is null and source='field_discovery'/);assert.match(identity,/23505/);
});
test('nova interface possui campo de contagem, histórico e ação de descoberta',()=>{
 const field=read('app/campo/[id]/page.tsx');assert.match(field,/worker_count:parseWorkerAnswer\(workers\)/);assert.match(field,/Não foi possível confirmar/);assert.match(field,/FieldCompanyDialog/);const panel=read('components/crew-travel-panel.tsx');assert.match(panel,/aria-label="Adicionar empresa encontrada"/);assert.match(panel,/onClick=\{p\.onAddCompany\}/);assert.match(panel,/disabled=\{p\.busy\|\|p\.driving\} onClick=\{p\.onAddCompany\}/);assert.match(read('app/validacoes/page.tsx'),/worker_count/);assert.match(read('app/visitas/page.tsx'),/worker_count/);
});
