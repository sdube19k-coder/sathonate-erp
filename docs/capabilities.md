# Sathonate capability register

Each row is a proposed workstream. Release indicates first planned delivery of the listed scope. Implementation has begun. See [current build and limitations](../RUN.md) for the India local release and initial Level 4 workflows. The [product plan](../README.md) defines the first release in detail.

## Benchmark sources

- Z covers the categories in [Zoho CRM edition comparison](https://www.zoho.com/crm/complete-feature-list.html) and [CRM feature overview](https://www.zoho.com/crm/features.html).
- H draws on [Zoho People](https://www.zoho.com/people/features.html).
- B draws on [Zoho Books project accounting](https://www.zoho.com/us/books/accounting-software/manage-projects/).
- O draws on the [Odoo application catalog](https://www.odoo.com/page/all-apps).
- G draws on [HubSpot guided selling](https://www.hubspot.com/products/sales/ai-guided-selling).
- S identifies Sathonate requirements and proposed implementation details.

References identify inspiration for each area. These are independent product proposals. Vendor-specific limits, regional availability, licensed integrations and individual AI features still need a line-by-line comparison before claiming parity.

| ID | Release | Area | Planned capability | Basis |
|---|---|---|---|---|
| SYS01 | R0 | Organization | Companies, branches, teams, reporting lines, calendars, locale and currency | S |
| SYS02 | R0 | Identity | Invitations, MFA, recovery, session controls, access termination | S |
| SYS03 | R0 | Authorization | Custom roles, profiles, sharing, field restrictions, access preview, approval limits | S Z |
| SYS04 | R0 | Operations | Audit trail, encrypted files, backups, monitoring, deployment and recovery | S |
| HR01 | R1 | People | Employee directory, profiles, manager tree, documents, onboarding tasks and exit checklist | H S |
| HR02 | R1 | Attendance | Mobile and desktop punches, shifts, breaks, late flags, exceptions, corrections, overtime, period lock | H S |
| HR03 | R1 | Absence | Leave types, accrual, carryover, holidays, team calendar, approvals and balances | H |
| CRM01 | R1 | Leads | Manual entry, CSV import, source tracking, deduplication, assignment and qualification | Z |
| CRM02 | R1 | Accounts | Companies, multiple contacts, addresses, relationship history, tags, notes and files | Z |
| CRM03 | R1 | Deals | Multiple pipelines, probability, value, aging, stage rules, competitors, win and loss reasons | Z S |
| CRM04 | R1 | Activities | Calls, tasks, meetings, recurring reminders, calendar and overdue queues | Z |
| CRM05 | R1 | Conversion | One-click win, client matching, repeat projects, handoff checklist and notifications | S |
| DEL01 | R1 | Delivery | Templates, owners, tasks, priorities, dependencies, milestones, blockers, status history and acceptance | S O |
| DEL02 | R1 | Maintenance | Service periods, renewal alerts, client handover and support owner | S |
| FIN01 | R1 | Money | Sales-maintained client register, work views, billing contacts, contracted and unbilled amounts | S |
| FIN02 | R1 | Invoicing | Common print format, editable draft numbers and amounts, adjustments, approval, immutable PDF and corrections | S |
| FIN03 | R1 | Signing | Protected stamp and signature, signer grants, reauthentication, preview, version history and verification | S |
| FIN04 | R1 | Collections | Receipts, allocations, credits, refunds, statements, aging, reminders and outstanding balances | S |
| BI01 | R1 | Reports | Attendance, leave, conversion by source and rep, pipeline value, project delays, billed and received totals | S |
| SYS05 | R1 | Data | Import preview, mapping, row errors, duplicate review, permission-aware export, archive and restore | Z S |
| SYS06 | R1 | Workspace | Role home, inbox, quick actions, global search, saved filters, table, board and calendar | Z S |
| CRM06 | R2 | Sales operations | Territories, round robin, scoring, quotas, weighted forecasts, trends, targets and commission rules | Z |
| CRM07 | R2 | Prospecting | Embedded web forms, validation, attribution, routing, response timers and enrichment integrations | Z |
| CRM08 | R2 | Outreach | Shared and personal mailboxes, templates, merge fields, scheduled mail, sequences, reply detection and suppression | Z |
| CRM09 | R2 | Channels | Calendar sync, phone integration, call logs, chat, SMS, WhatsApp and social inbox through approved providers | Z |
| CRM10 | R2 | Marketing | Campaigns, audience segments, consent, unsubscribe center, nurture journeys, event tracking and ROI | Z |
| CRM11 | R2 | Catalog | Products, services, bundles, price books, units, vendors, stock availability and discounts | Z |
| CRM12 | R2 | Configure and quote | Compatibility rules, guided selection, pricing tiers, margin checks, approval thresholds and quote revisions | Z |
| CRM13 | R2 | Orders | Quote acceptance, sales orders, purchase orders, contracts, renewals and invoice conversion | Z O |
| CRM14 | R2 | Process design | Stage transition designer, checklists, guided scripts, review queues, escalation and multi-step approvals | Z |
| CRM15 | R2 | Automation | Event triggers, conditions, timed actions, field updates, tasks, notifications, webhooks, execution logs and replay | Z |
| CRM16 | R2 | Customization | Custom modules, fields, formulas, layouts, related records, subforms, validation, picklists and alternate views | Z |
| CRM17 | R2 | Collaboration | Team workspaces, requests between teams, mentions, notes, shared feeds, record watchers and delegation | Z |
| CRM18 | R2 | Service | Tickets, queues, priorities, service agreements, escalation, knowledge base, resolutions and satisfaction surveys | Z O |
| CRM19 | R2 | Portals | Client logins, shared milestones, file exchange, quote approvals, invoice downloads and support requests | Z S |
| DEL03 | R2 | Project controls | Gantt views, sprints, capacity, time entries, approvals, budgets, billable hours and project margins | B O |
| FIN05 | R2 | Billing models | Retainers, subscriptions, recurring invoices, milestones, time and materials, payment links and gateway reconciliation | B S |
| FIN06 | R2 | Documents | Certificate signing provider, verification, customer acceptance and contract expiry reminders | S |
| BI02 | R2 | Analytics | Custom reports, dashboard builder, charts, drill-down, scheduled delivery, cohorts and funnel leakage | Z |
| SYS07 | R2 | Connections | Google Workspace, Microsoft 365, email providers, scoped API tokens, OAuth, signed webhooks and integration health | Z |
| SYS08 | R2 | Enterprise access | SSO, directory provisioning, device sessions, network restrictions, delegated admins and sandbox configuration | Z S |
| HR04 | R2 | Workforce | Shift swaps, rosters, remote work, biometric device integration and optional location policies after review | H |
| FIN07 | R3 | Accounting | Chart of accounts, balanced journals, general ledger, receivables, payables, bank reconciliation and period close | O |
| FIN08 | R3 | Financial management | Expenses, reimbursement, vendor bills, budgets, cost centers, assets, depreciation and exchange differences | O |
| FIN09 | R3 | Reporting | Trial balance, income statement, balance sheet, cash flow, tax summaries and jurisdiction-specific exports | O S |
| HR05 | R3 | Payroll | Compensation history, attendance inputs, deductions, payslips, approvals, settlement and payroll provider sync | H |
| HR06 | R3 | Recruiting | Vacancies, candidate pipeline, interview scorecards, offers and employee conversion | O |
| HR07 | R3 | Talent | Goals, reviews, feedback, skills, training, certifications, surveys and recognition | H O |
| HR08 | R3 | Employee services | HR requests, policies, acknowledgments, asset assignment, travel requests and internal knowledge | H O |
| BI03 | R3 | Management | Revenue forecasts, project profitability, retention, utilization, workforce planning and cross-module analysis | B Z |
| CRM20 | R4 | Sales intelligence | Suggested next action, deal risk, best contact time, anomaly detection, forecasting and duplicate suggestions | Z G |
| CRM21 | R4 | AI assistance | Permission-aware search, summaries, email drafts, sentiment, call coaching and human review before external actions | Z G |
| SYS09 | R4 | Extensibility | Visual page designer, custom buttons, widgets, isolated functions, SDKs, extension registry and deployment promotion | Z |
| SYS10 | R4 | Mobility | Offline field visits, sync conflict resolution, route planning, scanning and mobile notifications | Z S |
| OPS01 | R4 | Procurement | Requisitions, vendor comparisons, approvals, receipts, matching and supplier evaluation | O |
| OPS02 | R4 | Inventory | Warehouses, transfers, serials, batches, barcodes, reorder points, shipping and returns | O |
| OPS03 | R4 | Manufacturing | Bills of materials, work orders, planning, quality checks, repairs, maintenance and product revisions | O |
| OPS04 | R4 | Commerce | Website, store, point of sale, rentals, appointments, events and customer loyalty | O |
| OPS05 | R4 | Field operations | Dispatch, visits, service worksheets, parts, fleet management and customer sign-off | O |

## How to establish coverage

Before each release, compare its rows with the relevant vendor edition and regional feature list. For every subfeature record the source date, business owner, user story, build or integration decision, dependency, permission, acceptance test and status. Keep unresolved gaps visible. Check integration availability and ongoing cost before committing to a provider.

A workstream is complete only when each required subfeature has test evidence, an owner, user documentation and operational support. A deferred feature remains a gap. Prioritize capabilities used by actual Sathonate teams before activating specialized operations such as manufacturing.


