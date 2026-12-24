# India local edition 6 verification

This Windows build targets a single workstation. Start Launch.cmd from the existing E drive workspace. The first visitor creates the owner. The health endpoint should return the X-Sathonate-Release header India-local-6.

## Repeat the checks

Run validate.ps1 from the source workspace on E with the local assistant listening on 127.0.0.1 port 11453. The development workspace needs Go with toolchain download enabled, npm dependencies from package-lock.json, Edge, the local model files and govulncheck.exe under .cache/bin. The browser suites create temporary workspaces under .cache using synthetic identities. The model test sends fictional data only. The validation script rebuilds dist and writes a candidate under .cache. It leaves erp.exe and erp.db in place.

## Browser coverage

| Area | Checks |
| --- | --- |
| Overview, Workspace, Access, People, Security | Customize dashboard, publish widgets, check visibility, suspend and re-enable staff, revoke sessions |
| Recruitment, Payroll, Employee hub, Attendance, Expenses | Hire, approve and settle pay, view payslip as employee, clock in and out, approve leave, review requests and claims |
| Sales, Forecast, Quotes, Automation, Money, Invoices | Log contact, draft local summary, convert opportunity, trigger work, sign and collect part payment |
| Work, Timesheets, Management, Activity | Customer support request, staff time entry, approval, management visibility and history |
| Stores, Production, Commerce, Field service | Compare bids, receive in parts, assemble, inspect, dispatch, record client signoff and reserve inventory |
| Books, Ledger, India GST | Journal, bank match, asset allocation, vendor bill, export, domestic invoice, tax register and estimate |

The tests sample workflows across all 27 navigation areas and the client portal. They do not cover every combination of permissions, browser, invoice or tax jurisdiction. API and storage tests also exercise MFA, authorization, stale writes, replay prevention, encrypted restore, damaged backups and certificate attestation.

## Recovery

The source archive excludes databases, caches, model weights, installed dependencies and executables. The application archive excludes the live workspace. Both live on E and share the drive's failure risk. The database uses Windows profile protection. Recovery on another account or machine remains unverified. Keep an independently protected copy of the source and business data before relying on this installation.

Four backend files were reconstructed after corruption. Tests validate current behavior. Byte-for-byte equivalence to earlier releases and migration of populated historical workspaces have not been established. An incomplete experimental recovery helper was isolated from the build. Use the verified backup and restore procedure in RUN.md.

Review all statutory and provider limitations in RUN.md before entering real data.


## Edition 5 migration rehearsal

A separate Go test built with the archived edition 4 source created a synthetic protected workspace with an approved absence and partially paid signed invoice. Edition 5 opened that copy, preserved its version, balance and absence status, generated a legacy PDF and verified a fresh backup. See migration5.txt. This covers a representative upgrade on this Windows account only.

