/** Temporary questionnaire recovery in the current browser tab only. */
const prefix='sind-visit-draft:v1:';
export const DRAFT_TTL=8*60*60*1000;
const choices={
 address_match:['','yes','no','unknown'],operating_status:['','operating','closed','moved','not_found','unknown'],
 pet_activity_match:['','yes','no','unknown'],signage_status:['','yes','no','unknown'],
 regularity_note:['','none_observed','attention','not_evaluated']
} as const;
export type VisitDraftAnswers=Record<keyof typeof choices,string>;
export type VisitDraft={answers:VisitDraftAnswers;workers:string;notes:string};
export function visitDraftKey(agent:string|undefined,route:string|undefined,visit:string|undefined|null){
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 return agent&&route&&visit&&[agent,route,visit].every(x=>uuid.test(x))?prefix+[agent,route,visit].join(':'):null;
}
export function decodeVisitDraft(raw:string|null,now:number):VisitDraft|null{
 if(!raw)return null;
 try{
  const d=JSON.parse(raw);
  if(!d||typeof d.savedAt!=='number'||!Number.isFinite(d.savedAt)||now<d.savedAt||now-d.savedAt>DRAFT_TTL||!d.answers)return null;
  const answers={} as VisitDraftAnswers;
  for(const key of Object.keys(choices) as (keyof typeof choices)[]){
   const value=d.answers[key];if(typeof value!=='string'||!(choices[key] as readonly string[]).includes(value))return null;
   answers[key]=value;
  }
  if(typeof d.workers!=='string'||!(/^(?:\d{0,6}|unknown)$/.test(d.workers))||d.workers!==''&&d.workers!=='unknown'&&Number(d.workers)>100000||typeof d.notes!=='string'||d.notes.length>2000)return null;
  return {answers,workers:d.workers,notes:d.notes};
 }catch{return null;}
}
export function clearVisitDrafts(storage:Pick<Storage,'length'|'key'|'removeItem'>){
 try{for(let i=storage.length-1;i>=0;i--){const key=storage.key(i);if(key?.startsWith(prefix))storage.removeItem(key);}}catch{/* Storage can be disabled. */}
}
export function clearBrowserVisitDrafts(){try{clearVisitDrafts(sessionStorage)}catch{/* Storage can be disabled. */}}
