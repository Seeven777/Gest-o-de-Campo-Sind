/** Fail closed: only the named QA preview and exact QA database endpoint. */
export function fieldSimulationAllowed(env:Readonly<Record<string,string|undefined>>=process.env):boolean{
 if(env.VERCEL_ENV!=='preview'||env.VERCEL_GIT_COMMIT_REF!=='feat/campo-ux-v2-20261201')return false;
 try{
  const url=new URL(env.DATABASE_URL||'');
  return (url.protocol==='postgresql:'||url.protocol==='postgres:')&&
   ['ep-muddy-smoke-b6bo7wsg.c-2.sa-east-1.aws.neon.tech','ep-muddy-smoke-b6bo7wsg-pooler.c-2.sa-east-1.aws.neon.tech'].includes(url.hostname);
 }catch{return false}
}
