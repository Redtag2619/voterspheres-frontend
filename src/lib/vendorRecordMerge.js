export function mergeByVendorName(primaryRows = [], fecRows = []) {
  const map = new Map();
  const companyProfiles = [];

  primaryRows.forEach((row) => {
    if (row.source === "sourced_company_directory") { companyProfiles.push({...row, opportunity_record_id: row.id}); return; }
    const key = String(row.name || row.vendor_name || "").toLowerCase();
    if (key) map.set(key, {...row, opportunity_record_id: row.id});
  });

  fecRows.forEach((row) => {
    const key = String(row.name || row.vendor_name || "").toLowerCase();
    if (!key) return;

    if (!map.has(key)) {
      map.set(key, row);
      return;
    }

    const existing = map.get(key);
    map.set(key, {
      ...row,
      ...existing,
      fec_contract_value: row.contract_value,
      fec_transaction_count: row.transaction_count,
      committee_clients: existing.committee_clients || row.committee_clients,
      source: existing.source || row.source,
    });
  });

  return [...companyProfiles, ...map.values()];
}
