/** Camera de navegação local: nunca depende da distância ao destino. */
export function driverZoom(accuracy:number,speed:number|null|undefined,distanceToTurn:number|null|undefined){
 if(!Number.isFinite(accuracy)||accuracy<0)return 12;
 if(accuracy>1000)return 12;
 if(accuracy>500)return 13;
 if(accuracy>60)return 15;
 if(distanceToTurn!=null&&Number.isFinite(distanceToTurn)&&distanceToTurn<=300)return 17;
 return speed!=null&&Number.isFinite(speed)&&speed>=20?15:16;
}
export type RoadProjection={segmentIndex:number;fraction:number};
/** Retorna somente geometria existente, dividida pela projeção confiável do GPS. */
export function remainingRoadPoints(points:number[][],projection:RoadProjection|null|undefined):number[][]{
 if(!projection||points.length<2)return points;
 const {segmentIndex:i,fraction:t}=projection;
 if(!Number.isInteger(i)||i<1||i>=points.length||!Number.isFinite(t)||t<0||t>1)return points;
 const a=points[i-1],b=points[i];
 return [[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],...points.slice(i)];
}
