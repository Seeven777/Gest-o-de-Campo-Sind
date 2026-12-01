import {NextResponse} from 'next/server';
import {list} from '@vercel/blob';
import {currentIdentity} from '@/lib/access';
import {isConfiguredService} from '@/lib/release-readiness';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export const maxDuration=20;
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(req:Request){
 const u=await currentIdentity();if(!u)return json({error:'Entre em sua conta.'},401);
 if(u.role!=='admin')return json({error:'Acesso administrativo necessário.'},403);
 const origin=req.headers.get('origin');if(origin&&origin!==new URL(req.url).origin)return json({error:'Origem inválida.'},403);
 const raw=process.env.BLOB_READ_WRITE_TOKEN;
 if(!raw?.trim())return json({ok:false,message:'O deployment não recebeu BLOB_READ_WRITE_TOKEN.'},503);
 if(raw!==raw.trim()||/["']/.test(raw)||raw.startsWith('BLOB_READ_WRITE_TOKEN='))return json({ok:false,message:'A variável contém espaços, aspas ou o nome da variável. Cole somente o valor do token, sem aspas.'},503);
 if(!isConfiguredService(raw,'blob'))return json({ok:false,message:'O valor recebido não corresponde ao formato do token de leitura e escrita do Blob ou ainda é uma credencial de teste. Confira o armazenamento horizon-qa-private no painel.'},503);
 try{
  // Read-only, narrowly scoped prefix, no real photo names or URLs returned.
  await list({prefix:'horizon-diagnostics/',limit:1,token:raw,abortSignal:AbortSignal.timeout(12000)});
  return json({ok:true,message:'Credencial aceita pelo Vercel Blob. Ainda é necessário confirmar que o armazenamento é o privado de QA e testar o envio e a leitura de uma fotografia.'});
 }catch(e){
  const name=e instanceof Error?e.name:'';
  if(/access|token|auth|forbidden/i.test(name))return json({ok:false,message:'O Blob recusou a credencial. Confira se o token pertence ao armazenamento privado correto e não foi revogado.'},502);
  return json({ok:false,message:'A credencial tem formato válido, mas a consulta ao Blob falhou. Confira as permissões e a disponibilidade do armazenamento.'},502);
 }
}
