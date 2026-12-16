export const forecastSourceKeys=['workspaces','tasks','operational_tasks','signals','pipeline','reports','predictions','relationships','coalitions'];
const states=new Set(['available','missing','unscoped','unavailable']);
export function normalizeForecastEvidence(payload,firmId){
 if(!payload||payload.ok!==true||payload.build!=='firm-forecast-evidence-1'||payload.scope!=='firmwide'||!Number.isSafeInteger(Number(firmId))||Number(firmId)<1||Number(payload.firm_id)!==Number(firmId))throw Error('Forecast evidence did not match the signed-in firm or supported API contract.');
 if(!['available','partial','unavailable'].includes(payload.availability)||!['available','partial','unavailable'].includes(payload.forecast_availability))throw Error('Forecast evidence returned invalid coverage.');
 if(!Array.isArray(payload.sources)||payload.sources.length!==forecastSourceKeys.length||new Set(payload.sources.map(s=>s.key)).size!==forecastSourceKeys.length)throw Error('Forecast evidence returned an invalid source list.');
 for(const source of payload.sources){
  if(!forecastSourceKeys.includes(source.key)||!states.has(source.status)||!Array.isArray(source.records))throw Error('Forecast evidence returned invalid source availability.');
  if(source.status==='available'&&(!Number.isSafeInteger(source.count)||source.count<0))throw Error('Forecast evidence returned an invalid count.');
  if(source.status==='available'&&source.records.length>source.count)throw Error('Forecast records exceed the saved count.');
  for(const record of source.records){if(!record||typeof record.title!=='string'||typeof record.id!=='string'||record.kind!==source.key)throw Error('Forecast evidence returned an invalid saved record.');}
  if(source.status!=='available'&&(source.count!==null||source.records.length))throw Error('Unavailable forecast evidence must not contain records or counts.');
 }
 return payload;
}
export function sourceCount(source){return source?.status==='available'?source.count.toLocaleString():'Unavailable';}
export function reportedPercent(value){return typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100?value.toLocaleString(undefined,{maximumFractionDigits:2})+'%':'Not reported';}
export function evidenceDate(value){if(!value)return 'Not recorded';const date=new Date(value);return Number.isNaN(date.getTime())?'Not recorded':date.toLocaleString();}
