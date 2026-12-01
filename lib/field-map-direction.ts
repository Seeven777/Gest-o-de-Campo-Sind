/** Cartography only: never interpret a straight connection as a driving route. */
type Position={lat:number;lon:number};
export function validMapPosition(p:Position|null|undefined):p is Position{
 return !!p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180&&!(p.lat===0&&p.lon===0);
}
export function roadMapPoints(coords:readonly (readonly number[])[]|null|undefined):number[][]{
 if(!coords||coords.length<2||!coords.every(c=>Array.isArray(c)&&validMapPosition({lat:c[1],lon:c[0]})))return [];
 return coords.map(c=>[c[1],c[0]]);
}
export function directionMapPoints(current:Position|null|undefined,target:Position|null|undefined,enabled:boolean,hasRoad:boolean):number[][]{
 if(!enabled||hasRoad||!validMapPosition(current)||!validMapPosition(target))return [];
 if(current.lat===target.lat&&current.lon===target.lon)return [];
 return [[current.lat,current.lon],[target.lat,target.lon]];
}
