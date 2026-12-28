import {safeWebsite} from './consultantDirectoryRead.mjs';

/**
 * Source-linked opportunity workflow accepts numeric vendor IDs, not canonical
 * web keys or legacy consultant IDs. Do not derive an opportunity ID from names.
 * This is a UI eligibility check; the existing workflow re-reads the source
 * and enforces firm access and duplicate protection on save.
 */
export function marketplaceOpportunityVendorId(row){
  if(!row||row.source!=='sourced_company_directory'||row._demo===true||row.directory_review_status!=='curated_identity_metadata_reconciled')return null;
  const website=safeWebsite(row.website);
  if(!website||row.directory_key!=='directory:web:'+new URL(website).hostname.replace(/^www\./,''))return null;
  const value=row.vendor_id;
  if(typeof value!=='string'&&typeof value!=='number')return null;
  const key=String(value);
  if(!/^[1-9]\d{0,9}$/.test(key)||!Number.isSafeInteger(Number(key))||Number(key)>2147483647)return null;
  return key;
}

export function marketplaceWebsiteLabel(value){
  const url=safeWebsite(value);
  return url?new URL(url).hostname.replace(/^www\./,''):null;
}

export function paginationLabel(data){
  if(!data)return '';
  if(!data.results.length)return data.total?'No profiles on this page. Return to the previous page or clear filters.':'No curated profiles match these filters.';
  const format=n=>n.toLocaleString('en-US');
  return 'Showing '+format(data.offset+1)+'–'+format(data.offset+data.results.length)+' of '+format(data.total)+' matching profiles';
}
