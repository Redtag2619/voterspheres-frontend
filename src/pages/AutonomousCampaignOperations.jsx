import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useWorkspace } from "../context/WorkspaceContext.jsx";
import {
  fetchAutonomousCampaignOperations,
} from "../api/autonomousCampaignOperationsApi";

import PageShell from "../components/ui/PageShell";
import SectionCard from "../components/ui/SectionCard";
import StatCard from "../components/ui/StatCard";
import Badge from "../components/ui/Badge";
import EmptyState from "../components/ui/EmptyState";
import ResponsiveRow from "../components/ui/ResponsiveRow";

function arr(value) {
  return Array.isArray(value) ? value : [];
}

function number(value, fallback = 0) {
  const next = Number(value);
  return Number.isFinite(next) ? next : fallback;
}

function pct(value) {
  return value == null ? "Not reported" : `${Math.round(number(value))}%`;
}

function labelize(value = "") {
  return String(value || "")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function tone(value = "") {
  const next = String(value || "").toLowerCase();
  if (["critical", "high"].includes(next)) return "danger";
  if (["medium", "monitoring", "watch", "pending_approval"].includes(next)) return "accent";
  if (["active", "stable", "complete", "completed", "queued"].includes(next)) return "active";
  return "info";
}

function ScoreCard({ title, value, subtitle, inverse = false }) {
  const width = Math.max(0, Math.min(100, number(value)));

  return (
    <div className="auto-score-card">
      <div className="auto-score-head">
        <span>{title}</span>
        <strong>{pct(value)}</strong>
      </div>
      <p>{subtitle}</p>
      <div className={inverse ? "auto-score-bar inverse" : "auto-score-bar"}>
        <i style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

function planCreatedLabel(value) {
  if (!value) return "Not reported";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not reported" : date.toLocaleString();
}
function PlanRow({ plan, active, onClick }) {
  return (
    <button
      type="button"
      className={active ? "auto-row is-active" : "auto-row"}
      onClick={onClick}
    >
      <ResponsiveRow
        title={`${plan.title || "Untitled plan"} — Plan #${plan.id}`}
        subtitle={`Created: ${planCreatedLabel(plan.created_at)} · ${plan.executive_summary || plan.recommendation || "No stored summary."}`}
        meta={[
          { label: "Plan Type", value: labelize(plan.plan_type) },
          { label: "Geographic Scope", value: plan.state_name || plan.geographic_scope || "National Coverage" },
          { label: "Automation Readiness Percentage", value: pct(plan.automation_readiness_percentage) },
          { label: "Operational Impact Percentage", value: pct(plan.impact_percentage) },
        ]}
      />
      <div className="auto-plan-identity">Risk: {pct(plan.risk_percentage)} · Status: {labelize(plan.status || "not reported")}</div>
    </button>
  );
}

function AlertRow({ alert }) {
  return (
    <div className="auto-panel-row">
      <ResponsiveRow
        title={alert.title}
        subtitle={alert.description}
        meta={[
          { label: "Trigger Source", value: alert.trigger_source || "Autonomous Campaign Operations" },
          { label: "Geographic Scope", value: alert.state_name || "National Coverage" },
          { label: "Executive Alert Level", value: labelize(alert.severity || "monitoring") },
          { label: "Recommended Response", value: alert.recommended_response || "Executive review required." },
        ]}
        alert={String(alert.severity || "").toLowerCase() === "high" ? "vs-live-dot" : "vs-live-dot-warning"}
      />
    </div>
  );
}

function TaskRow({ task }) {
  return (
    <div className="auto-task-row">
      <div>
        <strong>{task.title || "Autonomous operations task"}</strong>
        <p>{task.description || "Task details unavailable."}</p>
        <div className="auto-chip-row">
          <Badge tone="info">Owner: {task.owner || "Executive Operations"}</Badge>
          <Badge tone={tone(task.priority)}>Priority: {labelize(task.priority || "medium")}</Badge>
          <Badge tone={tone(task.status)}>Status: {labelize(task.status || "queued")}</Badge>
          <Badge tone="accent">Due: {task.due_window || "72 hours"}</Badge>
        </div>
      </div>
    </div>
  );
}

function PlaybookRow({ playbook }) {
  const executionSteps = arr(playbook.execution_steps);
  const riskControls = arr(playbook.risk_controls);

  return (
    <div className="auto-panel-row">
      <ResponsiveRow
        title={playbook.title}
        subtitle={playbook.description}
        meta={[
          { label: "Playbook Type", value: labelize(playbook.playbook_type || "campaign response") },
          { label: "Activation Condition", value: playbook.activation_condition || "Executive activation condition unavailable." },
          { label: "Playbook Status", value: labelize(playbook.status || "active") },
        ]}
      />

      <div className="auto-two-col">
        <div>
          <div className="auto-subhead">Execution Steps</div>
          <ul>
            {executionSteps.length ? executionSteps.map((step) => <li key={step}>{step}</li>) : <li>No execution steps available.</li>}
          </ul>
        </div>
        <div>
          <div className="auto-subhead">Risk Controls</div>
          <ul>
            {riskControls.length ? riskControls.map((control) => <li key={control}>{control}</li>) : <li>No risk controls available.</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default function AutonomousCampaignOperations() {
  const { activeWorkspace, activeWorkspaceId, loadingWorkspaces } = useWorkspace();
  const workspaceId = !loadingWorkspaces && activeWorkspace && String(activeWorkspace.id) === String(activeWorkspaceId) ? activeWorkspaceId : null;
  const loadVersion = useRef(0);
  const reviewRef = useRef(null);
  const [planVisit, setPlanVisit] = useState(0);
  const [loadError, setLoadError] = useState("");
  useEffect(() => {
    if (!planVisit) return;
    reviewRef.current?.focus({ preventScroll: true });
    reviewRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
  }, [planVisit]);
  const [data, setData] = useState(null);
  const [activePlanId, setActivePlanId] = useState(null);
  const [loading, setLoading] = useState(true);
  const loadData = useCallback(async () => {
    const version = ++loadVersion.current;
    if (!workspaceId) { setData(null); setLoading(false); setLoadError(""); return; }
    setLoading(true); setLoadError("");
    try {
      const result = await fetchAutonomousCampaignOperations(workspaceId);
      if (version !== loadVersion.current) return;
      setData(result);
      const rows = arr(result.plans);
      setActivePlanId(current => rows.some(item => String(item.id) === String(current)) ? current : rows[0]?.id ?? null);
    } catch (error) {
      if (version !== loadVersion.current) return;
      setData(null); setActivePlanId(null);
      setLoadError(error?.response?.data?.error || error?.message || "Operations data unavailable.");
    } finally { if (version === loadVersion.current) setLoading(false); }
  }, [workspaceId]);
  useEffect(() => {
    setData(null); setActivePlanId(null);
    loadData();
    return () => { loadVersion.current++; };
  }, [loadData]);
  const scopedData = data && String(data.workspace_id) === String(workspaceId) ? data : null;
  const plans = arr(scopedData?.plans);
  const alerts = arr(scopedData?.alerts);
  const playbooks = arr(scopedData?.playbooks);
  const summary = scopedData?.summary || {};

  const activePlan = useMemo(() => {
    return plans.find((item) => String(item.id) === String(activePlanId)) || plans[0] || null;
  }, [plans, activePlanId]);

  return (
    <PageShell
      eyebrow="Autonomous Campaign Operations"
      title="Autonomous Campaign Operations"
      description="Review stored campaign operations plans, their reported metrics, and linked task records."

    >
      <style>{`
        .auto-plan-identity{margin-top:10px;line-height:1.6;font-size:12px;white-space:normal;overflow-wrap:anywhere;color:var(--vs-text-muted,#94a3b8)}
        .auto-toolbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
        }

        .auto-toolbar-actions {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
          justify-content: flex-end;
        }

        .auto-layout {
          display: grid;
          grid-template-columns: minmax(460px, 1fr) minmax(0, 1.45fr);
          gap: 22px;
          align-items: start;
        }

        .auto-row,
        .auto-panel-row,
        .auto-task-row,
        .auto-score-card {
          border: 1px solid var(--vs-exec-border, var(--vs-border));
          border-radius: 18px;
          background: rgba(15, 23, 42, 0.52);
          min-width: 0;
        }

        .auto-row {
          width: 100%;
          padding: 15px;
          text-align: left;
          color: inherit;
          cursor: pointer;
        }

        .auto-row:hover,
        .auto-row.is-active {
          border-color: rgba(251, 146, 60, 0.46);
          background: rgba(251, 146, 60, 0.08);
        }

        .auto-row .vs-responsive-meta,
        .auto-panel-row .vs-responsive-meta {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px 18px;
        }

        .auto-command-panel {
          border: 1px solid rgba(251, 146, 60, 0.30);
          border-radius: 24px;
          background:
            radial-gradient(circle at top right, rgba(251, 146, 60, 0.14), transparent 36%),
            linear-gradient(135deg, rgba(15, 23, 42, 0.72), rgba(2, 6, 23, 0.55));
          padding: 20px;
        }

        .auto-command-panel h3 {
          margin: 8px 0 10px;
          font-size: 24px;
          line-height: 1.24;
          color: var(--vs-text);
        }

        .auto-source-row,
        .auto-chip-row {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
          margin-top: 12px;
        }

        .auto-score-grid {
         display: grid;
         grid-template-columns: repeat(2, minmax(0, 1fr));
         gap: 18px;
       }

        .auto-score-card {
         padding: 18px;
         display: grid;
         gap: 10px;
         min-height: 132px;
       }

        .auto-score-head {
         display: grid;
         grid-template-columns: minmax(0, 1fr) auto;
         gap: 14px;
         align-items: start;
       }

        .auto-score-head span {
         color: var(--vs-text-muted);
         font-size: 10px;
         font-weight: 950;
         text-transform: uppercase;
         letter-spacing: 0.09em;
         line-height: 1.45;
         white-space: normal;
         overflow-wrap: anywhere;
       }

        .auto-score-head strong {
         color: var(--vs-text);
         font-size: 24px;
         font-weight: 950;
         white-space: nowrap;
       }

        .auto-score-card p {
         margin: 0;
         color: var(--vs-text-muted);
         font-size: 12px;
         line-height: 1.55;
       }

        .auto-score-bar {
          height: 8px;
          border-radius: 999px;
          background: rgba(148, 163, 184, 0.16);
          overflow: hidden;
        }

        .auto-score-bar i {
          display: block;
          height: 100%;
          border-radius: inherit;
          background: linear-gradient(90deg, #fb923c, #22c55e);
        }

        .auto-score-bar.inverse i {
          background: linear-gradient(90deg, #f59e0b, #ef4444);
        }

        .auto-panel-row,
        .auto-task-row {
          padding: 15px;
        }

        .auto-task-row strong {
          color: var(--vs-text);
        }

        .auto-task-row p {
          margin: 6px 0 0;
          color: var(--vs-text-muted);
          line-height: 1.55;
        }

        .auto-two-col {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
          margin-top: 14px;
        }

        .auto-subhead {
          color: var(--vs-text);
          font-size: 12px;
          font-weight: 900;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          margin-bottom: 8px;
        }

        .auto-two-col ul {
          margin: 0;
          padding-left: 18px;
          color: var(--vs-text-muted);
          line-height: 1.65;
        }

        @media (max-width: 1280px) {
          .auto-layout {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 1100px) {
          .auto-score-grid {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 900px) {
          .auto-row .vs-responsive-meta,
          .auto-panel-row .vs-responsive-meta,
          .auto-two-col {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <div className="auto-toolbar">
        <div className="vs-chip-row">
          <Badge tone={scopedData ? "info" : "warning"}>{scopedData ? "Stored Operations Records" : "Operations data not loaded"}</Badge>
          <Badge tone="accent">Stored Plan Review</Badge>
          <Badge tone="info">Task Records</Badge>
        </div>

        <div className="auto-toolbar-actions">
          <button type="button" className="vs-button vs-button-secondary" onClick={loadData} disabled={loading || !workspaceId}>
            {loading ? "Refreshing Operations..." : "Refresh Operations"}
          </button>
          <button type="button" className="vs-button vs-button-secondary" disabled title="Sample seeding is disabled. Existing records are preserved.">Sample seeding unavailable</button>
          <button type="button" className="vs-button vs-button-secondary" disabled title="This endpoint created fixed templates, not AI-generated plans.">Template generation unavailable</button>
          <Link className="vs-button vs-button-secondary" to="/national-political-digital-twin">
            National Digital Twin
          </Link>
          <Link className="vs-button vs-button-secondary" to="/command-center">
            Command Center
          </Link>
        </div>
      </div>

      {!workspaceId ? <div className="vs-banner" role="status">{loadingWorkspaces ? "Loading workspaces…" : "Select an available workspace to review operations."}</div> : null}
      {loadError ? <div className="vs-banner vs-banner-danger" role="alert">{loadError}</div> : null}
      <div className="vs-banner">Existing records may include sample or repeated template plans. Every record is preserved and identified separately; reported percentages are not independently verified live measurements.</div>

      <div className="vs-grid-4">
        <StatCard label="Stored Operation Plans" value={scopedData ? summary.activeOperationPlans ?? plans.length : "Unavailable"} subtext="Individual stored records, including repeated templates" />
        <StatCard label="Queued Autonomous Tasks" value={scopedData ? summary.queuedAutonomousTasks ?? 0 : "Unavailable"} subtext="Stored queued task records; no automatic conversion" />
        <StatCard label="Average Automation Readiness Percentage" value={scopedData && plans.length ? pct(summary.averageAutomationReadinessPercentage) : "Not reported"} subtext="Average readiness across active autonomous plans" />
        <StatCard label="Average Execution Risk Percentage" value={scopedData && plans.length ? pct(summary.averageExecutionRiskPercentage) : "Not reported"} subtext={`${summary.highPriorityAlerts ?? 0} high priority autonomous alerts`} />
      </div>

      <div className="auto-layout">
        <SectionCard
          title="Autonomous Operations Plan Queue"
          subtitle="Stored plan history. Identical titles can represent different records; use plan ID and creation time to distinguish them."
          right={<Badge tone="info">{plans.length} Operation Plans</Badge>}
        >
          {loading ? (
            <EmptyState text="Loading Autonomous Campaign Operations..." />
          ) : plans.length ? (
            <div className="vs-stack">
              {plans.map((plan) => (
                <PlanRow
                  key={plan.id || plan.title}
                  plan={plan}
                  active={String(activePlan?.id) === String(plan.id)}
                  onClick={() => { setActivePlanId(plan.id); setPlanVisit(value => value + 1); }}
                />
              ))}
            </div>
          ) : (
            <EmptyState text="No autonomous campaign operation plans are currently available." />
          )}
        </SectionCard>

        <div className="vs-stack" ref={reviewRef} tabIndex={-1} style={{ scrollMarginTop: 180 }} role="region" aria-label="Selected autonomous plan">
          <SectionCard
            title={activePlan ? `Plan #${activePlan.id} — ${activePlan.title}` : "Executive Autonomous Operations Command View"}
            subtitle={activePlan ? `Created: ${planCreatedLabel(activePlan.created_at)} · Selected stored plan and its linked tasks.` : "Choose a stored plan to review its linked tasks."}
            right={activePlan ? <Badge tone={tone(activePlan.status || activePlan.priority)}>{labelize(activePlan.status || "not reported")}</Badge> : null}
          >
            {activePlan ? (
              <div className="vs-stack">
                <div className="auto-command-panel">
                  <div className="vs-page-eyebrow">Recommended Autonomous Operations Plan</div>
                  <h3>{activePlan.recommendation || activePlan.title}</h3>
                  <p className="vs-page-subtitle" style={{ margin: 0 }}>
                    {activePlan.executive_summary || "No executive summary is currently available."}
                  </p>
                  <div className="auto-source-row">
                    {arr(activePlan.source_modules).map((source) => (
                      <Badge key={source} tone="accent">{source}</Badge>
                    ))}
                  </div>
                </div>

                <div className="auto-score-grid">
                  <ScoreCard title="Automation Readiness Percentage" value={activePlan.automation_readiness_percentage} subtitle="Readiness for executive-approved automation." />
                  <ScoreCard title="Operational Impact Percentage" value={activePlan.impact_percentage} subtitle="Projected campaign execution value." />
                  <ScoreCard title="Recommendation Confidence Percentage" value={activePlan.confidence_percentage} subtitle="Reliability of this autonomous recommendation." />
                  <ScoreCard title="Execution Risk Percentage" value={activePlan.risk_percentage} subtitle="Operational downside or approval risk." inverse />
                </div>
              </div>
            ) : (
              <EmptyState text="No autonomous operations plan is currently selected." />
            )}
          </SectionCard>

          <SectionCard
            title="Selected Plan Task Records"
            subtitle="Tasks linked to the selected plan. No approval or Command Center conversion is performed here."
            right={<Badge tone="info">{arr(activePlan?.tasks).length} Queued Tasks</Badge>}
          >
            {arr(activePlan?.tasks).length ? (
              <div className="vs-stack">
                {arr(activePlan.tasks).map((task) => (
                  <TaskRow key={task.id || task.title} task={task} />
                ))}
              </div>
            ) : (
              <EmptyState text="No autonomous tasks are currently queued for this plan." />
            )}
          </SectionCard>

          <SectionCard
            title="Autonomous Risk Triggers"
            subtitle="Risk-triggered alerts generated by the autonomous campaign operations layer."
            right={<Badge tone="danger">{alerts.length} Alerts</Badge>}
          >
            {alerts.length ? (
              <div className="vs-stack">
                {alerts.map((alert) => (
                  <AlertRow key={alert.id || alert.title} alert={alert} />
                ))}
              </div>
            ) : (
              <EmptyState text="No autonomous campaign operations alerts are currently available." />
            )}
          </SectionCard>

          <SectionCard
            title="Campaign Response Playbooks"
            subtitle="Approval-safe campaign response playbooks available to the autonomous operations layer."
            right={<Badge tone="accent">{playbooks.length} Playbooks</Badge>}
          >
            {playbooks.length ? (
              <div className="vs-stack">
                {playbooks.map((playbook) => (
                  <PlaybookRow key={playbook.id || playbook.title} playbook={playbook} />
                ))}
              </div>
            ) : (
              <EmptyState text="No autonomous campaign playbooks are currently available." />
            )}
          </SectionCard>
        </div>
      </div>
    </PageShell>
  );
}
