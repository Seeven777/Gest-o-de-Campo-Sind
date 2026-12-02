type ReportRow={campaign?:unknown;start_date?:unknown;end_date?:unknown;routes?:unknown;planned_visits?:unknown;completed_visits?:unknown;costs?:unknown};
export function csvCell(value:unknown):string{
 let s=String(value??'');
 // A CSV quoting boundary does not prevent spreadsheet formulas.
 if(/^[\s\uFEFF]*[=+\-@]/u.test(s)||/^[\t\r\n]/.test(s))s="'"+s;
 return '"'+s.replace(/"/g,'""')+'"';
}
function count(v:unknown){const n=Number(v);return Number.isSafeInteger(n)&&n>=0?String(n):''}
function amount(v:unknown){const s=String(v??'');return /^\d+(?:\.\d+)?$/.test(s)?s.replace('.',','):''}
export function campaignReportCsv(rows:readonly ReportRow[]):string{
 const headers=['Campanha','Início','Fim','Rotas','Visitas planejadas','Visitas realizadas','Despesas aprovadas/pagas'];
 return '\uFEFF'+[headers,...rows.map(r=>[r.campaign,r.start_date,r.end_date,count(r.routes),count(r.planned_visits),count(r.completed_visits),amount(r.costs)])].map(a=>a.map(csvCell).join(';')).join('\r\n');
}
