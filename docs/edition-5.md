# Local edition 5

Use Launch.cmd on E and open http://127.0.0.1:8787. Use a private Windows profile. This edition targets a single local workstation. Keep an independently protected copy of the database and Windows recovery materials.

## Automation

Administrators can create rules for a new opportunity, a stage change, a saved quote, a win, delivery and the expected close date. Choose a task, a salesperson notification or an update to the next action. The text accepts {client} and {project}. Source, stage and minimum INR value filters combine. Delays and task deadlines use calendar days in India time. A task deadline starts from execution.

Rules apply to future events. A close-date rule also considers existing overdue open opportunities and runs once for each deal, rule and target date. The local scheduler checks each minute and catches up on startup. Run due actions checks immediately. Delayed actions recheck conditions and ownership. Review filtered, unavailable, scheduled, completed or cancelled rows in Automation. Retry an unavailable action after correcting its owner. Completed actions cannot be replayed. Disabling cancels queued actions. Notifications appear on Overview for the current salesperson. No external message is sent.

## Attendance

People access is required to assign an individual plan in Attendance. Enter the first credit month, opening days, monthly days, January carryover cap and workweek. The optional holiday list accepts dates separated by commas. Confirm policy with the business before assigning plans. Use whole days only. The opening amount applies once. An active classified leave request locks its plan. This release does not migrate historical unclassified leave into a new plan.

A credit is earned at the start of each month. January carries the smaller of the previous available balance and the cap. Pending paid requests reserve credits. Rejection releases them. Employees submit one month per request, up to next month. Weekday plans exclude weekends. All plans exclude listed holidays. Employees without a plan retain the earlier unclassified workflow.

## Payroll

Review attendance, time approvals and leave before payroll. A paid day does not reduce pay. Each approved unpaid day reduces the contract base using the divisor entered by Payroll. The reduction rounds to paise once for the month. The default of 30 is an editable example. Confirm the actual divisor and contribution bases before approval. A reduction covering the entire month requires manual review outside this workflow.

Pending corrections or classified leave block approval. Re-save stale drafts before independent approval. Payroll approval locks classified leave, corrections and time reviews for that month. The register includes drafts and is intended for reconciliation. Exports contain confidential amounts and are not encrypted. Keep the files on a protected volume.

Prepare next month copies contract base from approved and settled rows for active employees. It skips existing runs. Bonuses, deductions, contributions, coverage, withholding and approvals must be reviewed again. Payroll remains INR based. No new jurisdiction rates, filing, government submission, bank transfer or provider sync are implied.

## Archived invoices

Signing creates a PDF, stores its SHA-256 digest, protects the data using Windows DPAPI and saves the file in the same SQLite transaction as the invoice and ledger entries. Failed storage rolls back the transaction. SQLite triggers reject ordinary update, delete and replacement operations. These are application and database controls. A privileged machine operator can still replace or alter the database. No independent write-once storage, trusted timestamp or external notarization is provided.

Use Download archived PDF for the original frozen bytes. The server verifies the signed record and PDF digest, and the browser checks the download digest. Later receipts do not rewrite the archived invoice. The print option renders the current screen and may differ. For a signed invoice from an earlier build Finance can explicitly create a one-time archive using the current template. It cannot recover original historical printed bytes.

Backups include the archive and verify protected file integrity. Clients can retrieve signed archived invoices only for their linked project. The archive uses Go Regular and an English-language layout. Check names and addresses for glyph support before relying on it for non-Latin text. Certificate attestation is separate from the visual stamp and saved PDF.

## Testing

The source workspace includes validate.ps1. It uses the local model on port 11453 and isolated synthetic workspaces for Edge. New tests cover scheduled jobs, authorization and retry, holidays and carryover, reduction and rollover, duplicate archive writes, backup verification and client access. The original [module audit](module-audit.md) lists the broader remaining scope.
