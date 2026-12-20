import { directoryProfileType } from './directoryProfileType.js';
import { businessCategories } from './vendorCategoryMap.js';

export const labels = Object.freeze({
  all: 'All categories',
  mail: 'Political Direct Mail & Printing',
  consultants: 'Political Consultants',
  businesses: 'Political Businesses',
  organizations: 'Political Organizations',
  review: 'Needs review',
});

export function vendorCategory(row) {
  const { type } = directoryProfileType(row);
  if (type === 'political_committee' || type === 'website_identified_organization') return 'organizations';
  if (type !== 'business') return 'review';
  // Only use a domain after the existing identity validator has checked its provenance.
  const domain = new URL(row.website).hostname.toLowerCase().replace(/^www\./, '');
  return businessCategories['directory:web:' + domain] ?? 'review';
}

export function filterDirectory(profiles, category = 'all', query = '') {
  const term = query.trim().toLowerCase();
  const counts = Object.fromEntries(Object.keys(labels).map(key => [key, 0]));
  const matches = [];
  for (const row of profiles) {
    const key = vendorCategory(row);
    counts.all++;
    counts[key]++;
    if (category !== 'all' && key !== category) continue;
    if (!term || [row.vendor_name, row.name, row.website, row.email, row.phone,
        directoryProfileType(row).committeeId, labels[key]]
        .some(value => String(value ?? '').toLowerCase().includes(term))) matches.push(row);
  }
  return { counts, matches };
}
