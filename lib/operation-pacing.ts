/** Limites locais: sem armazenar coordenadas ou consultar serviços externos. */
export function canTransmitGps(timestamp:number|null|undefined,now:number):boolean{
 return typeof timestamp==='number'&&Number.isFinite(timestamp)&&timestamp>0&&Number.isFinite(now)&&now>=timestamp&&now-timestamp<=30000;
}
export function centralPollDelay(activeRoutes:number,failures:number,recentAgents:number):number{
 if(failures>0)return Math.min(120000,30000*2**Math.min(failures,2));
 return activeRoutes>0||recentAgents>0?30000:60000;
}
