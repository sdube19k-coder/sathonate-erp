# Local edition 7 scope review

This review compares the 27 navigation areas with all 59 rows of the [original register](capabilities.md) and the first-release workflow in README.md. Each section below describes a working path and remaining work. Coverage of a screen means a representative browser journey exercised it. It does not establish full vendor parity or complete production acceptance of any register row.

| Module | Register | Local capability | Remaining scope or limitation |
|---|---|---|---|
| Overview | SYS06 BI01 | Role dashboard, hidden cards, clock actions and monthly agenda | Unified inbox and additional saved filters |
| Workspace | CRM16 CRM17 CRM20 CRM21 SYS09 | Search, widgets, publish, owned call notes and local AI drafts | Custom schemas, mentions, deployment promotion, extension SDK |
| Management | BI01 BI02 BI03 | Workforce, projects and revenue views | Custom reports, cohort analysis, scheduled delivery and capacity planning |
| Employee hub | HR01 HR07 HR08 | Reviews, learning, surveys, policy acknowledgments, onboarding and exit checklists | Evidence files and workflow templates |
| Attendance | HR02 HR03 HR04 | Clock, breaks, missed shifts, overnight calculation, leave review, monthly accrual, holidays, recurring zoned rosters and cover approvals | Effective-dated policy changes, paid overtime rules, paired swaps and biometrics |
| Timesheets | DEL03 | Entries, daily limits and approval | Rate cards, billable allocation, capacity plans and margins |
| Sales | CRM01 CRM02 CRM03 CRM04 CRM07 CRM08 CRM09 CRM10 SYS05 | CSV preview, duplicate checks, ownership, account contacts, source conversion, lost reason, contact history and message drafts | Campaign enforcement, custom pipelines, forms, campaign consent, suppression, mailbox and channel integrations |
| Quotes | CRM11 CRM12 CRM13 | Revisions, priced lines, acceptance and invoice conversion | Rules for bundles, margin thresholds, price tiers and contracts |
| Forecast | CRM06 CRM20 | Monthly targets, weighted pipeline, expected close and deal risks | Historical quota snapshots, territories, round robin, commission and historical snapshots |
| Stores | OPS01 OPS02 | Purchasing, bids, partial receipts, lot tracking, transfers and bill matching | Serial numbers, camera scanning, automatic replenishment and supplier scorecards |
| Production | OPS03 | Material revisions, planned jobs, consumption and quality review | Equipment maintenance, repair and capacity scheduling |
| Commerce | OPS04 CRM11 | Product reservations, rentals, bookings, events and loyalty | Public storefront, settlement integration and independent reconciliation |
| Field service | OPS05 SYS10 | Dispatch, worksheet import, parts, client signoff | Route optimization, automatic offline sync and device management |
| Work | DEL01 DEL03 CRM18 | Milestones, tasks, support, resolutions, prerequisites and time logs | Gantt, service timers, escalation and satisfaction surveys |
| Money | CRM05 FIN01 DEL01 DEL02 CRM19 | Explicit repeat accounts, totals, ownership, stages, renewals, portal milestones and support | Billing identity review, handover evidence, shared attachments and portal quote approval |
| Invoices | FIN02 FIN03 FIN04 FIN05 FIN06 | Common print layout, approval reset, image snapshots, certificate checks, receipts, aging, portal PDF printing and protected append-only PDF archive | External retention, issue and delivery log, credit notes, recurring billing and provider signing |
| Expenses | FIN08 | Claims, review and reimbursement | Foreign exchange, receipt files and policy limits |
| Ledger | FIN07 | Double entries and CSV | Bank feeds and multi-line manual journal editor |
| Books | FIN07 FIN08 FIN09 | Vendor bills, match, assets, depreciation, budgets, statements and close | Exchange differences, full statutory reports and bank integration |
| India GST | FIN09 FIN06 | Domestic register, invoice export and filing evidence | GST provider, automated returns, IRN issuance and special supply classes |
| Recruitment | HR06 | Vacancy, interview, offer and employee enrollment | External careers page and delivery tracking |
| Payroll | HR05 | Draft rollover, attendance, unpaid-day reductions, contribution register, independent approval, settlement, slips, international currencies, exchange rates and configurable bands | Certified country rules, annual reconciliation, provider sync and filing |
| People | SYS01 HR01 | Directory, team, role, suspension and activation | Branches, reporting hierarchy, calendars, employee documents and invitations |
| Automation | CRM14 CRM15 SYS07 | Event and close-date rules, conditions, delayed jobs, owner notifications, task and field actions, history and bounded retry | Visual transition designer, external webhooks and escalation chains |
| Access | SYS03 SYS08 | Module preview, role editing, assignment, sales transfer and scoped responses | Field masking, delegated administration, temporary roles and record-level access simulation |
| Activity | SYS04 | Searchable action history, CSV export and protected backup checks | Independent audit storage, external monitoring and cross-machine recovery |
| Security | SYS02 SYS04 SYS07 SYS08 | MFA, recovery key, revocation, password checks and protected artwork | SSO, OAuth integrations, provisioning, mandatory MFA policy and device inventory |

## Using the additions

- Sales accepts the five columns in its CSV template, up to 250 rows within the API payload limit. The server validates again on import. Client and project matches ignore case and outer whitespace. Access can transfer sales ownership. A repeat project can reference an existing won project from the same salesperson. Previous name-only groups appear separately unless an explicit account ID already exists.
- Attendance closes the working segment at break start. Ending the break starts another segment. Submit a missing completed interval in India time for independent People review. A correction cannot overlap recorded time or a break. Re-save a pay draft if attendance changes before approval.
- In Money, enter service renewal dates and notes. The list highlights overdue renewals and the next 30 days. Stage history and individual receipts begin with this version. Historical balances remain available.
- In Security an administrator with signing access can supply an authorized stamp. Each signer supplies their own signature. Only small PNGs are supported. Without a configured stamp, demonstration signing retains the sample mark. With a stamp, Finance approves the revision before the signer confirms their password. A draft edit resets approval. Signed images remain visible in the signed copy and can be reproduced by recipients. The artwork is separate from certificate verification.
- The client portal can print signed invoices for its linked project. The new archive download retrieves the frozen copy. See [edition 5](edition-5.md). No document is sent externally.




