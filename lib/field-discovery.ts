/** Validação compartilhada de dados de campo; não inventa identificadores fiscais. */
export function normalizeFieldCnpj(value:unknown):string|null {
 if(typeof value!=='string')return null;
 const n=value.trim().replace(/[.\/\-\s]/g,'');
 if(!/^\d{14}$/.test(n)||/^(\d)\1+$/.test(n))return null;
 for(let l=12;l<=13;l++){let sum=0,w=l===12?5:6;for(let i=0;i<l;i++){sum+=Number(n[i])*w;w=w===2?9:w-1}if(Number(n[l])!==(sum%11<2?0:11-sum%11))return null}
 return n;
}
export function validWorkerCount(value:unknown):value is number|null {
 return value===null||typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=100000;
}
export function parseWorkerAnswer(value:string):number|null|undefined {
 if(value==='unknown')return null;
 if(!/^\d+$/.test(value))return undefined;
 const n=Number(value);return validWorkerCount(n)?n:undefined;
}

export function fieldDiscoveryKey(parts:string[]):string {
 return JSON.stringify(parts.map(p=>p.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ')));
}
