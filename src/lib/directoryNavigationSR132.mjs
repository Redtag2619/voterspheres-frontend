// Public-data filter routes only. Do not persist private signal text, tokens or tenant IDs.
import {electionCycles, pageSizes, emptyFilters, buildDirectoryQuery} from './publicPowerRankingsDirectory.mjs';
import {ELECTION_MAP_CYCLES} from './electionMapCycleRead.mjs';
import {PAGE_SIZE} from './consultantDirectoryRead.mjs';
import {SPECIALTIES} from './consultantQualificationRead.mjs';

const clean = (value, max) => typeof value === 'string' && value.length <= max &&
  !/[\u0000-\u001f\u007f]/.test(value) ? value.trim() : '';
const pick = (value, values, fallback) => values.includes(value) ? value : fallback;
function params(search) { return new URLSearchParams(search); }
function read(p, key) { const values = p.getAll(key); return values.length === 1 ? values[0] : null; }
function cycleValue(p, cycles) {
  return p.has('cycle') ? pick(read(p,'cycle'), cycles, '') : '2026';
}
function offsetValue(value, limit, max) {
  if (typeof value !== 'string' || !/^(0|[1-9]\d*)$/.test(value)) return 0;
  const n = Number(value);
  return Number.isSafeInteger(n) && n <= max && n % limit === 0 ? n : 0;
}
export const RANKINGS_MAX_OFFSET = 1000000;
export const CONSULTANT_MAX_OFFSET = 10000;
export const CONSULTANT_DEFAULTS = Object.freeze({q:'',contact:'all',specialty:'all',evidence:'all',offset:0,limit:PAGE_SIZE});
export function rankingsSearch(search) {
  const p = params(search);
  const cycle = cycleValue(p, electionCycles);
  const limit = Number(pick(read(p,'rank_limit'),pageSizes.map(String),'50'));
  const state = clean(read(p,'rank_state'),2).toUpperCase();
  const filters = {
    q:clean(read(p,'rank_q'),100), state:/^[A-Z]{2}$/.test(state)?state:'',
    office:clean(read(p,'rank_office'),60),party:clean(read(p,'rank_party'),60)
  };
  return buildDirectoryQuery(cycle,limit,offsetValue(read(p,'rank_offset'),limit,RANKINGS_MAX_OFFSET),filters);
}
export function mapSearch(search) {
  const p = params(search);
  return {cycle:cycleValue(p,ELECTION_MAP_CYCLES),state:clean(read(p,'map_state'),60),office:clean(read(p,'map_office'),60)};
}
export function consultantSearch(search) {
  const p = params(search);
  return {
    q:clean(read(p,'cm_q'),120),contact:pick(read(p,'cm_contact'),['all','complete','partial','missing'],'all'),
    specialty:pick(read(p,'cm_specialty'),['all',...Object.keys(SPECIALTIES)],'all'),
    evidence:pick(read(p,'cm_evidence'),['all','documented','unreviewed'],'all'),
    offset:offsetValue(read(p,'cm_offset'),PAGE_SIZE,CONSULTANT_MAX_OFFSET),limit:PAGE_SIZE
  };
}
// Mutate only route-owned keys; preserve unrelated parameters and their multiplicity.
// An explicit federal cycle change invalidates the candidate selection in shared workflow scope.
function put(p,key,value,omit) {
  if (value === omit || value === '' || value == null) p.delete(key);
  else p.set(key,String(value));
}
function setCycle(p,cycle) {
  if (cycle && read(p,'cycle') !== cycle) {
    if (p.has('cycle') || cycle !== '2026') p.delete('candidate_id');
    p.set('cycle',cycle);
  }
}
function result(p) { const value=p.toString();return value?'?'+value:''; }
export function writeRankingsSearch(search,next) {
  const p=params(search);
  setCycle(p,next.cycle);
  for (const [key,def] of Object.entries(emptyFilters)) put(p,'rank_'+key,next[key],def);
  put(p,'rank_limit',next.limit,50); put(p,'rank_offset',next.offset,0);
  return result(p);
}
export function writeMapSearch(search,next) {
  const p=params(search);
  setCycle(p,next.cycle);
  put(p,'map_state',next.state,'');put(p,'map_office',next.office,'');
  return result(p);
}
export function writeConsultantSearch(search,next) {
  const p=params(search);
  for (const key of ['q','contact','specialty','evidence','offset']) put(p,'cm_'+key,next[key],CONSULTANT_DEFAULTS[key]);
  return result(p);
}
export function pagePosition(offset,limit,total) {
  if (offset>0 && offset>=total) return 'Page outside current results';
  if (total===0) return 'No matching records';
  return 'Page '+(Math.floor(offset/limit)+1).toLocaleString('en-US')+' of '+Math.ceil(total/limit).toLocaleString('en-US');
}
export function canAdvance(offset,limit,total,maxOffset) {
  return offset+limit<total && offset+limit<=maxOffset;
}
