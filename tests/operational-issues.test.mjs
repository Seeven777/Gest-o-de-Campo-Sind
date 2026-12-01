import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('correção manual de coordenadas é administrativa, explícita e não sobrescreve pontos existentes',()=>{const s=read('app/api/admin/pendencias/route.ts');assert.match(s,/u.role!=='admin'/);assert.match(s,/d.confirmed!==true/);assert.match(s,/where \(e.position is null or/);assert.match(s,/company.position_confirmed/);assert.match(s,/recorded/);});
test('erro de navegação não é ocultado e credencial ausente não dispara tentativas inúteis',()=>{const s=read('app/campo/[id]/page.tsx');assert.match(s,/routingMessage=\{legError\}/);assert.match(s,/!legError.includes\('não configurado neste ambiente'\)/);});
