/** Detecta ausência e placeholders conhecidos. Não prova conectividade. */
export function isConfiguredService(value:string|undefined,kind:'blob'|'routing'|'cron'){
 const v=value?.trim()||'';
 if(!v||/^(ci[-_]|dummy|placeholder|example|test[-_])/i.test(v)||/ci_invalid|ci-dummy|not-for-production/i.test(v))return false;
 return kind==='blob'?v.startsWith('vercel_blob_rw_')&&v.length>24:kind==='cron'?v.length>=16:v.length>=16;
}
