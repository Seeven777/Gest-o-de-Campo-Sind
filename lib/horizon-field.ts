import type {FieldPlan} from '../components/field-navigation-map';
type Stop={id:string;street?:string|null;street_number?:string|null;city?:string|null;state?:string|null;lat?:number|null;lon?:number|null;checkout_at?:string|null};
export function hasCoordinates(s:Pick<Stop,'lat'|'lon'>){return s.lat!=null&&s.lon!=null&&Number.isFinite(Number(s.lat))&&Number.isFinite(Number(s.lon))&&Math.abs(Number(s.lat))<=90&&Math.abs(Number(s.lon))<=180&&!(Number(s.lat)===0&&Number(s.lon)===0);}
export function hasUsableAddress(s:Stop){return Boolean(s.street?.trim()&&s.city?.trim()&&s.state?.trim());}
export function addressOnlyPlan(stops:Stop[]):FieldPlan{
 const points=stops.filter(hasCoordinates).map(s=>({id:s.id,lat:Number(s.lat),lon:Number(s.lon)}));
 return {order:stops.map(s=>s.id),points,geometry:{type:'LineString',coordinates:[]},distance_m:null,duration_s:null,partial:points.length<stops.length,route_warning:'Navegação por endereço: não há percurso viário calculado. Confira o destino no Waze.'};
}
