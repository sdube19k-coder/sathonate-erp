# Sathonate ERP · India local edition

See [the module audit and feature guide](docs/module-audit.md).

## Open the workspace

Start with [release 6](docs/local-release.md). Use the existing copy in E:\Sathonate ERP. Double-click Launch.cmd, keep its console open and visit [the workspace](http://127.0.0.1:8787). Stop the server with Ctrl+C. Run one copy only. Moving the application without its erp.db creates a separate workspace.

Only the first local visitor can create the owner. Set a unique password of 12–72 bytes. Use a private Windows account. A browser on another device cannot connect. Do not expose this port through a proxy, router or tunnel. Sessions expire after eight hours or a restart. A password change revokes other sessions. Six failed attempts for an account temporarily block further attempts.

This build is for local evaluation. Use synthetic data until the registration, access controls, financial policy and backup plan have been reviewed. New workspace snapshots are encrypted using Windows DPAPI. Keep the original Windows profile and recovery materials. Plaintext exports require separate protection. See [release 6 security and setup](docs/local-release.md).

## Set up India billing

1. In **India GST → Supplier profile**, choose Regular or Unregistered. Enter the exact legal name, supplier address and state. A regular registration requires a GSTIN. Format and checksum validation do not check live registration status. The empty default profile produces sample documents only.
2. In **Sales** save a deal with a billing contact. Record a win, or accept an open quotation with its approval reference. In **Money** open the client to see delivery progress. Clients currently group by exact display name. Avoid using the same name for unrelated parties.
3. Open **Invoices** for accepted quotes, or create a manual invoice from Money. Enter one classification and GST rate for the whole document. Use separate documents for mixed classifications. Enter the actual place of supply independently of the buyer's address. Confirm numbering and registration before signing. Manually edited numbers are checked for uniqueness within each April–March year. Confirm consecutive numbering separately.
4. Review tax components on the draft. The optional detached signature is separate from the visual seal. A domestic regular supply uses IGST for different states and CGST with SGST or UTGST for the same state or territory. Components round independently to paise. This path covers ordinary forward-charge taxable supplies only. Unregistered profiles require zero GST. Special supplies, exempt items, reverse charge, cess, SEZ and exports are outside this calculator.
5. **Sign** locks the version using the current password, the approved artwork configured under Security or a sample seal if unconfigured. It posts receivables, revenue and tax on the signing date. Print or save as PDF through the browser. This is not a certificate signature or a government e-invoice. Do not issue sample-marked documents as official invoices.
6. Select a month in **India GST**. The outward register groups signed regular invoices by invoice date. In **Books → Payables** record vendor bills inclusive of GST. Enter only eligible credit manually reviewed against supporting records. The purchase register uses the posting month. Export both worksheets for reconciliation. These files are not GSTN filing payloads. They do not perform GSTR-2B matching, credit utilization, GSTR-1 / GSTR-3B filing, IRN creation or e-way bill generation.

## Finance

- **Ledger** shows monthly journal activity and a CSV download. **Books** shows a closing balance sheet, monthly income, cash movements and balances. Entries begin at the first recorded posting. There is no historical backfill. A manual opening journal needs an approved migration plan to prevent duplicate amounts.
- **Accounts** supports additional account classes, single debit/credit pairs and opposite postings for manual journals. **Bank** matches a cash posting to a unique statement reference and exact signed amount. This is a manual one-to-one check, without a bank connection.
- Match cash postings and post due depreciation before closing. Closing locks all dates through the selected completed month. Back up first. No reopen option is provided. Asset purchases debit equipment and credit cash. Monthly straight-line depreciation starts in the purchase month and accounts for residual paise on the final installment.
- Vendor budgets compare the gross booked INR amount with the monthly cost center limit. Foreign settlement compares the actual INR payment to the booked amount. No exchange-rate feed is used. An employee cannot approve their own expense. Settlement buttons record payments already made outside the ERP.

## Employees and payroll

- Owners enroll employees, assign a team and choose one role. Grant Payroll, People, Finance, Stores and Management deliberately. Management can see business-wide project figures. People can see personnel records, named survey responses and time entries. Payroll access is separate. New employees can change their password in the sidebar.
- **Recruitment** tracks vacancies, applications, scores, offer terms and joining date. An owner with People and Admin can enroll an offered candidate. The job title and team must match an open vacancy to decrement its seats.
- **Employee hub** includes HR and travel requests, goals, skills, training, certifications, reviews, feedback, recognition, policies, acknowledgment, knowledge posts, named surveys, assigned equipment and payslips. HR decisions require a different employee from the requester.
- **Attendance** tracks shifts, leave and reviews. **Work** records time. **Timesheets** requires another People reviewer. Payroll snapshots completed shift minutes clipped to IST month boundaries and approved work entries separately. Saving the draft again refreshes both. No automatic salary proration is applied.
- **Payroll → Tax estimate** supports resident individuals with ordinary salary only in FY 2026–27 under the new regime. Gross salary is limited to ₹50,75,000. It uses a ₹75,000 standard deduction, progressive slabs, rebate or marginal relief, 4% cess and a remaining-month projection. Review the result before entering TDS manually. It excludes surcharge, old regime, special-rate and other income, relief for arrears and individualized benefits.
- Pay drafts use base pay, bonus, other deductions and salary TDS. PF, EPS and ESI compute from selected coverage and reviewed wage bases. State professional tax and welfare fund values need manual review. See [coverage notes](docs/local-release.md). The preparer and recipient cannot approve. At least two distinct Payroll users are needed to approve a third employee's draft. Approval posts costs and liabilities and makes a printable payslip available. Salary history is under Payroll.
- **Export approved CSV** provides the unprocessed list. **Import payments** records bank-confirmed settlements only. Use UTF-8 CSV with this exact header and one transaction per row. Do not include thousands separators. Each row must match an approved employee, month, net INR and unused reference. Bad batches are rejected together. There is no provider API or funds transfer.

```csv
Employee,Month,Net INR,Reference
person@example.org,2026-12,54000.00,EXAMPLE-0001
```

## Sales, operations and management

- **Sales** highlights missing actions, overdue closes and likely duplicates based on matching project and client names. Message drafts open the user's email or WhatsApp app. Opening a WhatsApp link shares its draft with the provider. No automatic sending. **Forecast** uses fixed stage weights. **Quotes** keeps revisions and accepted lines.
- **Automation** creates tasks for new opportunities, saved quotes, wins and delivery. A win creates a kickoff milestone. **Money → Client access** creates one local project login for status, signed balances and tickets. This does not grant remote access.
- **Management** estimates project contribution from pre-tax billed value less approved hours at a user-provided blended rate. It excludes overhead and other costs. Headcount and retention use account activation events from this release. Approved hours compared with completed attendance are a utilization proxy. Available capacity uses a manual assumption.
- **Stores** supports one item per purchase request, separate approval, full receipt with lot or serial, warehouse moves, reorder alerts and matching by vendor and gross bill value. Use quantity one for serialized items. Receiving does not post inventory valuation. See [Level 4 workflows](docs/local-release.md) for production, local commerce, field visits, AI and supplier comparison.

## Backups and recovery

On the first launch each IST day with an initialized database, the app creates a verified startup copy under backups. This does not schedule backups while the app stays open. Use an additional protected, separate storage location for disaster recovery. No automatic pruning or cloud transfer occurs.

From PowerShell in the workspace, use a fresh filename for each snapshot.

```powershell
.\erp.exe -backup .\backups\before-close.db
.\erp.exe -verify .\backups\before-close.db
```

To rehearse recovery without replacing your files, copy erp.exe, dist and Launch.cmd into a new empty folder on E. Copy a verified snapshot into that folder as erp.db. Stop the original instance. Use the new copy to verify the owner login, recent invoice and journal totals. Keep the original intact until the recovery has been accepted. Never extract a release over a running workspace.

## Developer validation

With Go 1.26, Node 24 and local Edge available, run the following from the source directory after stopping the app. The compiled edition requires neither Go nor Node.

```powershell
. .\env.ps1
npm.cmd ci
.\build.ps1
$env:ERP_UI_TEST='1'
$env:ERP_LAYOUT_TEST='1'
go test -count=1 -v ./...
go vet ./...
```

The browser tests use a separate in-memory workspace and synthetic transactions. See [release notes](docs/local-release.md) and [India calculation references](docs/india.md).




[Edition 5 operating guide](docs/edition-5.md) covers scheduled rules, leave accruals, payroll and PDF retention.

[Edition 6 operating guide](docs/edition-6.md) covers time zones, recurring shifts, cover requests and international payroll.
[Edition 7 planning guide](docs/edition-7.md) covers contacts, sales targets, calendars, task dependencies and employee checklists.
