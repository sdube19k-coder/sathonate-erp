# Sathonate ERP | Product and engineering plan

The India local edition is available. See [setup and recovery](RUN.md). Project root for documentation, source and local build outputs is E:\Sathonate ERP. The [capability register](docs/capabilities.md) tracks scope by release. This document describes the target system. See [current build and limitations](RUN.md) for implemented features and [the dashboard preview](docs/dashboard.png) for the current UI.

## What the first production release must prove

A manager creates a sales team, gives a new hire access and checks attendance. The hire wins a deal. Delivery sees what was promised, Finance sees what can be billed, and the client receives a consistent signed invoice. Leadership can distinguish sales won, work delivered, money invoiced and cash received.

### 1. Set up the company

Create company profile, branches, working calendars, currencies, document series, teams and reporting lines. Invite employees by email with employee ID, manager, location, start date, shift and one or more time-bounded roles. Require verified activation. Suspend sessions and transfer open work on exit. Retain historical ownership.

Build a role editor with module rows, action columns, record scope and field masking. Include preview as employee, effective permission explanation, change history and approval for privilege escalation. Separate read, create, edit, delete, assign, approve, issue, sign, send, export and administer. Default deny. Combine allowed scopes per action, with explicit restrictions taking precedence. Team membership alone grants no privileges.

| Starter role | Default access | Boundary |
|---|---|---|
| Employee | Own attendance, leave, profile and assigned tasks | Cannot approve own corrections |
| Manager | Direct reports, approvals and team summaries | No payroll by default |
| HR | Employee lifecycle, attendance policies and corrections | No deal or invoice permissions |
| Sales rep | Own leads, contacts, deals and won client details in Money | Cannot change payment records, tax settings or sign |
| Sales lead | Team pipeline, reassignment, discounts within limit | No signing by default |
| Delivery | Assigned engagements, tasks, milestones, client contacts | No margins or banking details |
| Finance | Billing profiles, invoice drafts, issuance and receipts | Signing requires separate grant |
| Signer | Approved invoices for assigned company | Cannot extract original stamp files through asset endpoints |
| Administrator | Teams, roles, integrations and policies | No implicit payroll or signing rights |
| Leadership | Authorized aggregate reports and drill-down | Read only by default |

Apply the same server checks to search, reports, files, links, exports, automation and background jobs. Record both acting user and delegated identity. Test cross-team access using direct IDs and bulk requests.

### 2. Work a day

Today shows shift, clock in/out, breaks, elapsed time, leave balance, pending approvals and exceptions. Store events in UTC with shift timezone and policy version. Handle overnight shifts, holidays, missing punches, late arrivals, early departures and overtime. Prevent double punches on retry. Employees request corrections with reasons. Managers approve or reject with comments. Preserve original events and adjustments. Lock approved periods before payroll export. Keep location collection off by default.

### 3. Convert a deal

Capture lead source, contact, company, owner, next action, expected value, currency and target close date. Qualify, discover, propose, negotiate, then close won or lost. Configure pipelines by team. Require reason on loss and agreed scope, amount, billing contact, delivery owner and start target on win.

On win, in one transaction, resolve or create account and contact, mark the account as a client, create one engagement per deal, record the commercial snapshot and queue delivery and finance notifications. Use a unique source deal key. Flag ambiguous matches for review. Never auto-merge by company name. Repeating conversion returns the original result. Reopening requires a reason and reconciliation of existing work and bills.

### 4. Open Money → Clients

Show one row per converted account with sales owner, contacts, active projects, milestones due, contract value, invoiced, collected, outstanding and overdue by currency. Hide restricted columns and their filters. Sales updates contacts, handoff notes and client details directly. Route changes to verified billing identity through Finance. Display missing billing information as an actionable queue.

Open a client for Overview, Deals, Work, Invoices, Payments, Files and Timeline. Each engagement has its own owner, dates, checklist, acceptance evidence and status history.

Planned → Started → Development → QA → Completed → Delivered → Maintenance → Closed

Allow on hold, cancellation and reopening with reasons. Completed means internally ready. Delivered requires handover evidence. Maintenance is optional with start, expiry, renewal owner and service terms. Billing can precede delivery for advances. A paid invoice never changes project status.

### 5. Create, sign and collect

1. Choose client, project and optional milestone. Copy current billing details into a draft. Use one company-controlled template with live preview and consistent logo, line table, totals, payment instructions and signature area.
2. Permit editing all draft values including invoice number, dates, reference, addresses, descriptions, quantities, units, prices, discounts, tax rates and amounts, currency, exchange rate, advance, rounding, totals, terms and notes. Turn manual total changes into explicit, reasoned adjustments. Validate uniqueness, allowed numbering rules and reconciled totals before approval.
3. Calculate on the Go server with decimal arithmetic and explicit currency rounding. Example without tax rules for a particular country. Two units at 5,000 less 1,000 discount plus 10% tax gives 9,900. A 2,000 advance leaves 7,900 payable.
4. Approval freezes a version. Any draft change resets approval. Sign requires a separate permission and fresh authentication. Show the exact preview, apply the approved company stamp and signer image server-side, save immutable PDF, template version, hash, signer, timestamp and audit event. Prevent duplicate signing on retry. A visible stamp is a visual approval mark. Certificate-based signing is a separate integration if required.
5. Issue the approved signed version once. Sending is a separate action with recipient confirmation, delivery log and safe retries. Preserve issued originals. Correct through linked revisions or credit notes according to applicable rules. Separate document state from collection status.
6. Allocate receipts across invoices, handle partial payments, overpayments, credits, reversals and refunds. Derive overdue balances from due dates and remaining amounts. Reconcile client totals against allocations. Never sum unrelated currencies without a documented conversion basis.

## Interface direction

Responsive web application with a collapsible dark navy sidebar, light workspace, teal actions, readable tabular figures and text alongside status colors. Use keyboard navigation, visible focus and accessible contrast. Provide global search, quick create, saved views, activity history and approval inbox. Mobile prioritizes attendance and sales follow-ups.

| Screen | Most important content | Primary action |
|---|---|---|
| Today | My shift, next calls, blockers and approvals | Clock in or resume work |
| Sales | Pipeline board or table, aging, next action and owner | Move deal |
| Money | Won clients, unbilled milestones, overdue balances | Open client |
| Client | Engagement timeline beside billing summary | Create invoice |
| Invoice | Editable fields alongside paginated print preview | Submit, sign or issue by state |
| Admin | Permission matrix and affected employees | Preview access before saving |

## Engineering decisions proposed

Use a Go modular monolith with separate API and worker processes, PostgreSQL, private object storage, React and TypeScript. Start with one Sathonate organization and branch-aware records. Keep domain logic in Go. Publish versioned OpenAPI contracts. Use migrations, generated typed queries, transactional outbox, idempotency keys and retriable jobs with a failed-job queue. Generate PDFs from versioned HTML and print CSS with embedded fonts. Keep local source, build caches and artifacts on E.

Core relationships. Employee links to identity, memberships, shifts and attendance events. Account has many contacts and deals. Won deal creates an engagement with milestones and tasks. Account owns invoices with versioned lines, approvals and signed files. Payment allocations connect receipts and invoices. Audit events reference actor, resource, change and request ID.

### Delivery order and exit tests

| Stage | Deliverable | Exit test |
|---|---|---|
| R0 | Go skeleton, design system, database, auth, RBAC, audit and CI | Two teams isolated, revocation immediate, migrations tested |
| R1a | Staff enrollment, shifts, leave and attendance | Overnight shift and approved correction survive period lock |
| R1b | Sales, Money client list and work tracking | Two wins for one client create two projects, retry creates none extra |
| R1c | Invoice editor, approval, signing, issuing, PDF and receipts | Concurrent issue cannot duplicate a number, signed version remains unchanged, balance reconciles |
| R1d | Reports, migration rehearsal and pilot | HR, Sales, Delivery and Finance sign off on representative records |
| R2 | Advanced CRM, communications, automation and service | Run end-to-end campaigns, approvals and support escalation with permission tests |
| R3 | Accounting, people operations and advanced analytics | Reconcile a complete period against approved reference records |
| R4 | Extended ERP, AI and ecosystem | Release each module only after domain-specific pilot and controls |

### Production gates for every release

- Review threat model, MFA, session revocation, least privilege, secrets rotation, encryption, file scanning, rate limits and redaction. Audit sensitive reads and changes. Restrict access to audit history.
- Run unit, database, API, browser, accessibility, concurrency and PDF layout tests, including long client names, many lines, page breaks and missing stamp assets. Test role changes during queued exports.
- Separate development, staging and production. Require reviewed migrations, rollback rehearsal, dependency scans, structured logs, metrics, alerts and named incident owners.
- Proposed pilot targets pending workload validation are 99.9% monthly availability, p95 ordinary reads under 500 ms at 100 concurrent users, at most 15 minutes of data loss and recovery within four hours. Verify with load tests and isolated backup restores.
- Validate import counts, duplicate resolution, opening balances and data retention. Run a parallel billing cycle before switching. Obtain qualified review of local invoice, payroll, privacy and retention requirements before activating affected features.

### Decisions needed before affected modules go live

Confirm legal entities and tax jurisdictions, currencies, fiscal year, invoice sample and numbering, signing authority and type, employee counts, attendance policies, existing data sources, hosting region and required integrations. Use synthetic examples until approved assets and configuration are available. No real signatures in Git.


