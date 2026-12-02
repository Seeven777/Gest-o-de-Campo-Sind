const valid=(lat:number,lon:number)=>Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180&&!(lat===0&&lon===0);
type Coord=readonly [number,number];
type Fix={lat:number;lon:number;accuracy:number};
type Step={instruction:string;type:number;route_index:number;distance_m:number;duration_s:number;at:Coord};
type Leg={geometry:{coordinates:Coord[]};steps:Step[];distance_m:number;duration_s:number};
/** Estimate progress by projecting onto road segments, not sparse vertices. */
export function roadProgress(leg:Leg|null,fix:Fix|null){
 if(!leg||!fix||!valid(fix.lat,fix.lon)||!Number.isFinite(fix.accuracy)||fix.accuracy<0||leg.geometry.coordinates.length<2||!leg.geometry.coordinates.every(p=>valid(p[1],p[0])))return null;
 const pts=leg.geometry.coordinates,scale=Math.cos(fix.lat*Math.PI/180)*111195;
 const xy=(p:Coord)=>[(p[0]-fix.lon)*scale,(p[1]-fix.lat)*111195];
 const cumulative=[0];let best=Infinity,along=0,segmentIndex=1,fraction=0;
 for(let i=1;i<pts.length;i++){
  const a=xy(pts[i-1]),b=xy(pts[i]),dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
  const t=len?Math.max(0,Math.min(1,-(a[0]*dx+a[1]*dy)/(len*len))):0;
  const offset=Math.hypot(a[0]+t*dx,a[1]+t*dy);
  if(offset<best){best=offset;along=cumulative[i-1]+t*len;segmentIndex=i;fraction=t;}
  cumulative.push(cumulative[i-1]+len);
 }
 const total=cumulative[cumulative.length-1];
 if(total<=0)return null;
 const reliable=fix.accuracy<=60;
 const offRoute=reliable&&best>Math.max(120,fix.accuracy*3);
 const matched=reliable&&!offRoute&&best<=Math.max(50,fix.accuracy*2);
 const next=matched?leg.steps.find(s=>s.type!==11&&Number.isInteger(s.route_index)&&s.route_index>=0&&s.route_index<pts.length&&cumulative[s.route_index]>along+8)??leg.steps.find(s=>s.type===10)??null:null;
 const remainingRoadM=matched&&Number.isFinite(leg.distance_m)&&leg.distance_m>=0?Math.max(0,leg.distance_m*(1-along/total)):null;
 const remainingSeconds=matched&&Number.isFinite(leg.duration_s)&&leg.duration_s>=0?Math.max(0,leg.duration_s*(1-along/total)):null;
 return {offRoute,roadProjection:matched?{segmentIndex,fraction}:null,step:next,remainingRoadM,remainingSeconds,distanceToTurn:next&&Number.isInteger(next.route_index)&&next.route_index>=0&&next.route_index<pts.length?Math.max(0,cumulative[next.route_index]-along):null};
}
