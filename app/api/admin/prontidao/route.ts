import {NextResponse} from 'next/server';
import {currentIdentity} from '@/lib/access';
import {db} from '@/lib/db';
import {isConfiguredService} from '@/lib/release-readiness';
import {getSchemaReadiness} from '@/lib/schema-readiness';

export const dynamic='force-dynamic';
export async function GET(){
 const user=await currentIdentity();
 if(!user)return NextResponse.json({error:'Entre em sua conta.'},{status:401});
 if(user.role!=='admin')return NextResponse.json({error:'Diagnóstico reservado ao administrador.'},{status:403});
 try{
  const schema=await getSchemaReadiness();
  const [counts]=await db().query(`select count(*)::int as missing from route_stops s join routes r on r.id=s.route_id join establishments e on e.id=s.establishment_id where r.status in ('published','in_progress') and (e.position is null or (ST_X(e.position::geometry)=0 and ST_Y(e.position::geometry)=0)) and not exists(select 1 from visits v where v.stop_id=s.id and v.checkout_at is not null)`);
  const [conflicts]=await db().query(`select count(*)::int as agents from (select agent_id from routes where status='in_progress' group by agent_id having count(*)>1) duplicated`);
  const checks=[
    {label:'Migração 008 — confirmação sindical',ready:schema.cadastro&&schema.rolesCadastro},
    {label:'Migração 009 — RH e reembolsos',ready:schema.rh&&schema.rolesRh},
    {label:'Migração 010 — trabalhadores e empresas em campo',ready:schema.fieldDiscovery},
    {label:'Fotografia privada — formato da credencial compatível (não confirma conexão)',ready:isConfiguredService(process.env.BLOB_READ_WRITE_TOKEN,'blob')},
    {label:'Roteirização pelas ruas — formato da credencial compatível (não confirma conexão)',ready:isConfiguredService(process.env.OPENROUTESERVICE_API_KEY,'routing')},
    {label:'Retenção de evidências — segredo da rotina configurado (agendamento apenas em produção)',ready:isConfiguredService(process.env.CRON_SECRET,'cron')},
    {label:'Jornada única por agente — '+Number(conflicts?.agents??0)+' conflitos',ready:Number(conflicts?.agents??0)===0},
    {label:'Endereços nas rotas ativas — '+Number(counts?.missing??0)+' sem coordenadas',ready:Number(counts?.missing??0)===0},
  ];
  const ready=checks.every(c=>c.ready);
  return NextResponse.json({
   ready,
   environment:process.env.VERCEL_ENV==='production'?'production':process.env.VERCEL_ENV==='preview'?'preview':'development',
   checks,
   required_order:['008_perfil_cadastro.sql','009_rh_reembolsos.sql','010_campo_trabalhadores.sql'],
   message:ready?'Configuração básica compatível. Ainda é necessário homologar os processos com usuários.':
    'Existem pendências técnicas ou operacionais. Confira cada item antes da liberação.',
  },{headers:{'Cache-Control':'no-store'}});
 }catch{
  return NextResponse.json({ready:false,error:'Não foi possível verificar a estrutura do Neon. Confirme a conexão antes da publicação.'},
   {status:503,headers:{'Cache-Control':'no-store'}});
 }
}
