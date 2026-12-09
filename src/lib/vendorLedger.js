export const ledgerStatus = value => ({partial:'Partial archive — collection paused',archive_finished_unpublished:'Archive scan finished — unpublished',archive_finished:'Archive scan finished',not_available_yet:'Period not available yet',not_started:'Collection not started',no_data:'No records returned within scan scope',abandoned:'Scan abandoned'}[value] || 'Archive status unknown');
export function ledgerResponse(data={}) {
 if(data.ok!==true||!Array.isArray(data.records)||typeof data.available!=='boolean')throw new Error('Invalid archive response');
 if(data.available&&(!Number.isInteger(data.examined)||data.examined<0||typeof data.has_more!=='boolean'||(data.has_more&&typeof data.next_cursor!=='string')))throw new Error('Invalid archive window');
 return data;
}
export const ledgerFlag = value => value===null||value===undefined?'Not reported':String(value);
export function ledgerRecordKey(row) { return JSON.stringify([row.record_key,row.source_payload_sha256]); }
export function appendLedgerRows(previous,next){const seen=new Set(previous.map(ledgerRecordKey));return [...previous,...next.filter(row=>{const key=ledgerRecordKey(row);if(seen.has(key))return false;seen.add(key);return true;})];}
