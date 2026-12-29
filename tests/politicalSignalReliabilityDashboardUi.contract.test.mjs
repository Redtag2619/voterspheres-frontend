import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {SOURCE_IDS,validateReliabilityDashboard} from "../src/lib/politicalSignalReliabilityDashboardRead.mjs";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const t="2026-12-29T10:00:00.000Z";
const counts={active:0,critical:0,warning:0,resolved:0};
const run={runs_in_window:0,history_truncated:false,running_or_interrupted:0,unconfirmed_terminal_runs:0,successful_runs:0,failed_runs:0};
function fixture(){return {schema:"ni24-reliability-dashboard-v1",ok:true,as_of:t,read_only:true,source_probes_performed:false,health:"no_active_alerts",stored_state:{...counts},projected_state:{...counts},policy:{consecutive_failures_critical:3,confirmed_success_max_age_hours:72},inventory:{total:0,news:0,non_news:0,fec_or_fundraising:0,source_groups:0,news_recorded_72h:0,news_recorded_7d:0,fec_recorded_7d:0,dedupe_index_verified:true},run_window_per_kind:100,runs:{news:{...run},fec:{...run}},sources:SOURCE_IDS.map(source_id=>({source_id,latest_status:"no_history",known_attempts:0,successful_attempts:0,failed_attempts:0,unconfirmed_runs:0,last_success_at:null,last_failure_at:null,consecutive_failures:null,failure_streak_lower_bound:false,recovery_events_in_window:0})),alerts:[],active_conditions:[],unknown_conditions:["RSS_SAMPLE_STALE:campaign_finance"],retained_active_unobserved:[]};}
test("valid bounded payload preserves absent ingestion outcomes and explicitly unknown RSS",()=>{const d=fixture();assert.equal(validateReliabilityDashboard(d),d);assert.equal(d.sources[0].last_success_at,null);assert.equal(d.source_probes_performed,false);});
test("stored condition and projected clearing remain separate",()=>{
 const d=fixture();d.alerts=[{alert_key:"NEWS_MISSING_LINK:firm",code:"NEWS_MISSING_LINK",scope:"firm",state:"active",severity:"warning",reason:"NEWS_MISSING_LINK",activation_count:1,first_detected_at:t,last_observed_at:t,last_changed_at:t}];d.stored_state={active:1,critical:0,warning:1,resolved:0};d.projected_state.resolved=1;assert.equal(validateReliabilityDashboard(d),d);
});
test("inconsistent, missing or unsafe report fails closed",()=>{
 for(const mutate of [d=>d.read_only=false,d=>d.source_probes_performed=true,d=>d.inventory.total=1,d=>d.sources.pop(),d=>d.sources[0].successful_attempts=1,d=>d.runs.news.runs_in_window=101,d=>d.projected_state.active=1,d=>d.unknown_conditions.push("bogus"),d=>d.as_of="2026-02-31T00:00:00.000Z"]){const d=fixture();mutate(d);assert.throws(()=>validateReliabilityDashboard(d));}
});
test("one exact GET endpoint, no workspace injection, no import or retry side effects",()=>{
 const api=read("src/services/api.js"),page=read("src/pages/IntelligenceReliabilityDashboard.jsx");
 assert.match(api,/http\.get\("\/political-signals\/reliability", \{ signal, skipWorkspaceInjection: true \}\)/);
 assert.match(page,/new AbortController/);assert.match(page,/controller\.abort\(\)/);assert.match(page,/response\?\.generation===generation/);
 assert.match(page,/api\.politicalSignalReliability\(controller\.signal\)/);assert.doesNotMatch(page,/api\.(post|put|delete|ingest)|dangerouslySetInnerHTML|setInterval/);
});
test("existing page keeps navigation; only dual-entitled admin capability can mount the reliability view",()=>{
 const page=read("src/pages/PoliticalNarrativeIntelligence.jsx");
 assert.match(page,/cap\?\.all_signals&&cap\?\.news_narratives&&cap\?\.import_news/);
 assert.match(page,/reliabilityVisible\?<IntelligenceReliabilityDashboard/);
 assert.match(page,/key=\{JSON\.stringify\(\[scope,user\.id,user\.firm_id,token\]\)\}/);
 assert.match(page,/to="\/political-signals"/);assert.match(page,/to="\/narrative-intelligence"/);
});
test("read-only assessment explicitly separates stored alerts, unknown probes, source outcomes and scheduled status",()=>{
 const page=read("src/pages/IntelligenceReliabilityDashboard.jsx"),css=read("src/pages/styles/IntelligenceReliabilityDashboard.css");
 for(const label of ["Stored active alerts","Current active conditions","Live RSS availability","Scheduled cron execution is not independently verified","Current assessment differs from stored state","Running / interrupted","Recovery events in window"])assert.ok(page.includes(label));
 assert.match(css,/--ni24-highlight:#fb923c/);assert.match(css,/\.ni24 :focus-visible/);assert.match(css,/@media\(max-width:620px\)/);
 assert.doesNotMatch(css,/(^|\})\s*(body|:root|html|\.vs-button|\.vs-section-card)\b/);
});
