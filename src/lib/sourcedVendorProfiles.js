export async function loadSourcedVendorProfiles(list, signal) {
  const profiles = new Map();
  const limit = 100;
  for (let page = 1; page <= 100; page++) {
    const data = await list({page, limit, q:'', search:'', state:'', category:'', status:''}, {signal});
    if (signal?.aborted) throw new Error('Contact profile request cancelled.');
    const rows = Array.isArray(data) ? data : data?.results || data?.vendors || data?.rows;
    if (!Array.isArray(rows)) throw new Error('Vendor directory returned an unsupported response.');
    for (const row of rows) {
      if (row.source !== 'sourced_company_directory') continue;
      if (!/^[1-9]\d*$/.test(String(row.id))) throw new Error('Company profile has no saved vendor identity.');
      profiles.set(String(row.id), {...row, opportunity_record_id:row.id});
    }
    const total = data?.total;
    if (rows.length < limit || total != null && Number.isFinite(Number(total)) && page * limit >= Number(total))
      return {profiles:[...profiles.values()], incomplete:false};
  }
  return {profiles:[...profiles.values()], incomplete:true};
}
