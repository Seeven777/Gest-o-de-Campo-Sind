/** Limites locais: sem armazenar coordenadas ou consultar serviços externos. */
export function canTransmitGps(timestamp:number|null|undefined,now:number):boolean{
 return typeof timestamp==='number'&&Number.isFinite(timestamp)&&timestamp>0&&Number.isFinite(now)&&now>=timestamp&&now-timestamp<=30000;
}
export function centralPollDelay(activeRoutes:number,failures:number,recentAgents:number):number{
 if(failures>0)return Math.min(120000,30000*2**Math.min(failures,2));
 return activeRoutes>0||recentAgents>0?30000:60000;
}

/** Server allows modest transport delay and device clock skew; does not certify location. */
export function canAcceptGpsPing(timestamp:unknown,now:number):boolean{
 return typeof timestamp==='number'&&Number.isFinite(timestamp)&&timestamp>0&&Number.isFinite(now)&&timestamp<=now+5000&&now-timestamp<=45000;
}

/** Monitoramento dedicado: prioriza GPS ativo e evita consultas ociosas. */
export function locationPollDelay(recentAgents:number,failures:number):number{
 if(failures>0)return Math.min(120000,15000*2**Math.min(failures,3));
 return recentAgents>0?15000:60000;
}
