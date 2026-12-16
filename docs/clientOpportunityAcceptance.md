# Client workflow acceptance

Repeat after navigation, opportunity, task, authentication or entitlement changes. Record the date, frontend commit, backend commit, reviewer and PASS / FAIL / BLOCKED for each row. A unit test or build does not establish live acceptance.

## Test accounts and fixtures

Use dedicated test users in two different test firms, A and B, with the plan and permissions needed for the workflow. Do not use a platform operator for client checks. Use an ordinary client account and a firm administrator to verify their different permissions. Keep sessions in separate browser profiles. Do not put tokens, emails or client content in the acceptance report.

Creating fixtures, notes, tasks and stages below writes to those test firms. The automated API checker is separately read-only. Run browser write checks in staging or dedicated test workspaces, not real customer opportunities. Record fixture IDs privately. A fixture must have an eligible saved candidate, consultant, directory or vendor-payee source; do not manufacture research evidence.

## Browser checks

| Check | Action | Expected result |
|---|---|---|
| Navigation | Sign in as client A; open Start here | Guide opens. Primary navigation runs Start, Research, Opportunities, Execution, Reports, More tools; permitted administration remains separate. |
| Role and plan | Repeat as ordinary Starter user, Professional analyst and Enterprise analyst | Research links follow permissions. Pipeline remains subject to its existing Enterprise rule; Command Center follows Professional access. Explicit permissions still apply. Existing administrator plan bypass behavior is unchanged. |
| Administration | Open All Pages and try direct platform admin URLs as firm admin | Only permitted firm user/invite administration is exposed. Platform admin pages are denied. |
| Candidate creation | Open an eligible candidate; click Create opportunity | Preview retains that exact typed source reference. Choose an active firm owner, write next step and save. The saved opportunity opens. |
| Consultant creation | Repeat from consultant research | Consultant or directory reference and attached evidence match the selected source. |
| Vendor creation | Repeat from saved vendor and supported public FEC payee action | Source reference matches the selection. A grouped payee is not relabeled a verified company; no unsupported amounts are inferred. |
| Persistence | Save title, notes, next step and owner; refresh | Values persist. Saved progress reflects server data, not unsaved typing. |
| Existing opportunity | Use Create opportunity again for the same firm/source | Existing linked opportunity opens; a duplicate is not silently created. |
| Assignment | Save owner and next step; create a linked follow-up | Task appears under the opportunity and in Command Center. Task assignment matches saved owner. Open exact task where workspace support permits. Firmwide tasks retain existing Command Center behavior. |
| Maintain | Advance Lead, Prospect, Qualified and Proposal as appropriate; save and refresh | Selected stage persists. Guidance matches saved stage. Unsaved form changes are disclosed. |
| New source information | Use Check for source updates | Available changes are shown separately; notes and stage are retained. No-change and unavailable-source states are distinguishable. No continuous monitoring is implied. |
| Close | Record Won, save and refresh; repeat Lost on a separate fixture | Outcome persists. Record rationale in notes. No automatic payment, task completion or source verification is implied. |
| Foreign access | Open A's saved opportunity URL in B's session | No A record, owner notes, attached copy or task information is returned. Repeat B to A. |
| Owner editing | Open fixture as a different ordinary user in the same firm | Existing owner/admin editing policy is respected. Test foreign-owner assignment rejection without changing a real record. |
| Account switch | Sign out of A, sign into B; revisit pipeline | A's private opportunities are not displayed. Shared public research may remain available. |
| Reports | Open a supporting saved report through its existing page | Correct authorized report opens; missing or unavailable evidence is disclosed. |
| Responsive access | Repeat guide and opportunity actions at phone width; use keyboard Tab/Enter | Steps wrap, links and fields remain usable, focus is visible and no horizontal page overflow is introduced. |

## Read-only API acceptance

The bundled script performs GET requests only: two authenticated identities, anonymous denial, each firm's opportunity list, each account's own saved detail and bidirectional denial of the other firm's saved detail. It requires one existing source-linked opportunity in each firm. Empty fixtures yield INCOMPLETE (exit 2), never a false pass. This does not replace the browser checks or prove all tenant boundaries.

Run from the frontend repository in Windows PowerShell. Obtain each token from its own signed-in test session; do not send tokens in chat. The secure prompts do not print the tokens.

```powershell
$ErrorActionPreference = 'Stop'
Set-Location 'C:\Users\sas26\voterspheres-frontend'
$env:VS_ACCEPTANCE_API_BASE = 'https://voterspheres-backend-2pap.onrender.com/api'
try {
    $tokenA = Read-Host 'Client A test token' -AsSecureString
    $tokenB = Read-Host 'Client B test token, different firm' -AsSecureString
    $env:VS_ACCEPTANCE_CLIENT_A_TOKEN = ([System.Net.NetworkCredential]::new('', $tokenA)).Password
    $env:VS_ACCEPTANCE_CLIENT_B_TOKEN = ([System.Net.NetworkCredential]::new('', $tokenB)).Password
    node scripts/checkClientOpportunityAcceptance.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Client API acceptance failed or is incomplete. Review fixtures and account access.' }
} finally {
    Remove-Item Env:VS_ACCEPTANCE_CLIENT_A_TOKEN -ErrorAction SilentlyContinue
    Remove-Item Env:VS_ACCEPTANCE_CLIENT_B_TOKEN -ErrorAction SilentlyContinue
    Remove-Variable tokenA, tokenB -ErrorAction SilentlyContinue
}
```

Replace the API base with staging when available. API tokens are needed only for this optional live check, not for installer preview, contract tests or frontend build.

## Acceptance record

- Date / reviewer:
- Frontend commit and deployment:
- Backend commit and deployment:
- Test environment:
- Test account role / plan matrix (no credentials):
- Browser checklist: PASS / FAIL / BLOCKED, with rows noted:
- Read-only API checker: PASS / FAIL / INCOMPLETE / NOT RUN:
- Unresolved items:

Do not sign off acceptance while foreign-access checks fail or required browser rows are blocked.
