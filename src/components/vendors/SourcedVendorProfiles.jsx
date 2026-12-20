import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { directoryProfileType } from '../../lib/directoryProfileType.js';
import { loadSourcedVendorProfiles } from '../../lib/sourcedVendorProfiles.js';
import { filterDirectory, labels, vendorCategory } from '../../lib/vendorCategories.js';
import VendorOpportunityAction from './VendorOpportunityAction.jsx';
import styles from './VendorCategories.module.css';

function Contact({ vendor }) {
  const info = directoryProfileType(vendor);
  const key = vendorCategory(vendor);
  return (
    <article className={styles.card}>
      <span className={styles.tag} data-kind={key}>{labels[key]}</span>
      <h3>{vendor.vendor_name || vendor.name}</h3>
      {info.type === 'website_identified_organization' &&
        <p>Identified by its official website. No federal committee registration supplied.</p>}
      {info.type === 'review' ? <p>Review this contact’s identity before creating an opportunity.</p>
        : <VendorOpportunityAction vendor={vendor} />}
      {info.registrationUrl && <p>
        <a href={info.registrationUrl} target="_blank" rel="noopener noreferrer">
          View FEC committee registration · {info.committeeId}
        </a>
      </p>}
    </article>
  );
}

export default function SourcedVendorProfiles() {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(6);
  const [revision, setRevision] = useState(0);
  const [category, setCategory] = useState('all');
  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    setError('');
    loadSourcedVendorProfiles(api.vendors, controller.signal)
      .then(data => { if (!controller.signal.aborted) setResult(data); })
      .catch(e => { if (!controller.signal.aborted) setError(e?.message || 'Unable to load contacts.'); });
    return () => controller.abort();
  }, [revision]);

  const { matches, counts } = filterDirectory(result?.profiles || [], category, query);
  function clear() {
    setCategory('all');
    setQuery('');
    setShown(6);
  }

  return (
    <section className={styles.panel} aria-labelledby="sourced-company-heading" id="sourced-company-profiles">
      <div className={styles.header}>
        <h2 id="sourced-company-heading">Vendor directory</h2>
        <button type="button" className="vs-button vs-button-secondary" onClick={() => setRevision(n => n + 1)}>Refresh contacts</button>
      </div>
      <div className={styles.controls}>
        <label>Vendor category
          <select className="vs-input" value={category} onChange={e => {setCategory(e.target.value); setShown(6);}}>
            {Object.entries(labels).map(([id, text]) =>
              id === 'review' && !counts.review && category !== id ? null :
              <option key={id} value={id}>{text}{result ? ' (' + counts[id] + ')' : ''}</option>)}
          </select>
        </label>
        <label>Search contacts
          <input className="vs-input" type="search" value={query} placeholder="Name, committee ID, website, email or phone"
            onChange={e => {setQuery(e.target.value); setShown(6);}} />
        </label>
        <button type="button" className="vs-button vs-button-secondary" onClick={clear}>Clear filters</button>
      </div>
      {error ? <p role="alert">Unable to load contacts. {error} Use Refresh contacts to retry.</p>
        : !result ? <p role="status">Loading saved contacts…</p> : <>
          <p role="status">{matches.length ? 'Showing ' + Math.min(shown, matches.length) + ' of ' + matches.length : '0 matches'} · {counts.all} saved profiles</p>
          {result.incomplete && <p role="alert">Directory read limit reached. Counts reflect only loaded profiles.</p>}
          {!matches.length && <p>{counts.all ? 'No matching contacts. Try another category or clear filters.' : 'No saved contacts returned.'}</p>}
          <div className={styles.grid}>
            {matches.slice(0, shown).map(v => <Contact key={v.id} vendor={v} />)}
          </div>
          {shown < matches.length && <button type="button" className="vs-button vs-button-secondary"
            onClick={() => setShown(n => n + 6)}>Show more profiles ({matches.length - shown} remaining)</button>}
        </>}
      <p className={styles.note}>Categories apply to saved contacts only. Map and spending filters are separate. A registration or name match does not establish a link to FEC payments.</p>
    </section>
  );
}
