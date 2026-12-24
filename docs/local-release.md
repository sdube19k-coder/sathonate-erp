# Sathonate India local edition 6

This release runs on one Windows workstation. Start Launch.cmd in E:\Sathonate ERP and visit http://127.0.0.1:8787. If already running, open the link directly. Use the original folder for the existing workspace. A clean extracted package creates a separate workspace.

See [verification and recovery](validation.md) for coverage and limitations.

See [edition 5 changes and outstanding scope](module-audit.md).

## First use

1. Create the owner on the local setup screen. Under Security set up a time-based authenticator. Save the one-time recovery key separately before enabling it. Recovery signs you in once. Reconfigure the authenticator if the original device is lost. No reset email or helpdesk is configured.
2. There are no employee records preloaded. In Access create the required roles before enrolling employees. Grant Stores for inventory and production, Commerce for the catalog and checkout, Dispatch for scheduling and Field for technician visits. Independent approvals require another authorized user. Do not share the owner login.
3. Leave India GST unconfigured until the registration and place of supply are known. The sample invoice seal is not an authorized company stamp. The ERP does not transmit returns or payments.
4. Keep backups on protected storage. See [the guide](../RUN.md). A verified backup should be tested while signed in to the same Windows profile.

## Data protection

New application writes protect the workspace snapshot using Windows DPAPI under the signed-in Windows user's profile. The SQLite structure, exports and offline forms are not encrypted by this feature. Old backups and pre-upgrade database pages may contain unencrypted data. Do not assume another Windows account or PC can decrypt a backup. Retain and test Windows profile recovery independently. Local processes running as the same Windows account remain in the trust boundary.

Security supports account session counts, revocation of other sessions, password changes, optional authenticator enrollment, replay protection and a one-use recovery code. MFA changes revoke other sessions. Sessions expire after eight hours. This does not supply centralized identity, mandatory MFA, a tamper-proof audit service or an independent security assessment.

## Tax and payroll

- Payroll supports location-specific drafts. Enter the two-letter country code, work region and a reference to the coverage decision. Missing coverage details prevent approval. Location and payroll settings are captured on each draft. There is no default registration or automatic enrollment.
- For India, enter reviewed PF, pension and ESI contribution bases, select the applicable employee coverage options and record reviewed state deductions and employer welfare amounts. The application calculates the selected employee and employer amounts and produces a contribution register. Do not include those deductions again in Other. For an overseas worker enter the reviewed INR equivalent and locally determined other deductions. India-specific settings are rejected. Overseas compliance, multiple local payment currencies, tax treaties and foreign returns are not implemented.
- Invoices → signed invoice → INV-01 draft produces a single-line domestic B2B review document. Confirm eligibility, party data, PINs, unit, amounts and portal validation before use. An authorized IRP must generate the real IRN and signed QR. India GST records externally obtained references and filing acknowledgments. These are unverified records, not a filing service.
- For optional invoice evidence, an administrator configures a verified certificate fingerprint. A signer downloads the exact canonical JSON file, obtains a detached RSA PKCS#1 v1.5 SHA-256 signature outside the ERP and attaches the base64 signature and public PEM certificate. No private key goes into the application. The ERP verifies the pinned certificate, validity interval, usage and signature. It does not verify revocation, supply a legal timestamp, sign the PDF or certify legal acceptance. Payment allocations are excluded from the signed JSON.
- The [India reference notes](india.md) describe the supported tax assumptions and official sources. No government, payroll-provider, bank or signing-provider account is connected.

## Level 4 workflows

| Area | What works locally | Limits |
|---|---|---|
| Sales | Workspace search, missing-action and duplicate flags, call outcomes, contact time history, atypical deal values, weighted forecasts and reviewed AI drafts | Forecasting and contact timing use simple rules. AI is advisory. |
| Page configuration | Add, order, revise and publish dashboard buttons using counts and threshold rules. Export and import JSON manifests. Re-publish a prior revision to roll back. | No execution of arbitrary code, external plug-in runtime or third-party SDK. |
| Purchasing | Compare vendor prices, lead times and ratings. Approve another person's request, receive in partial lots and match the full gross bill. | One SKU per requisition. The match checks vendor and total, not purchase taxes or line-by-line matching. |
| Stock | Warehouse balances, keyboard barcode lookup, lot transfers, reorder notices and commerce shipment and return records | Use one unit per serialized lot. No automated stock valuation or carrier connection. |
| Manufacturing | Revisioned material lists, planned work orders, component availability checks, inspection, rework and independently accepted output | No finite-capacity production scheduler or accounting for work in progress. |
| Commerce | Local portal listings, point-of-sale reservations, payment references, shipments, cancellations, full refunds, rental returns, events, appointments and loyalty points | Local only. Gross payments post to clearing for reconciliation. No public storefront, payment gateway, automatic invoice issuance or loyalty redemption. |
| Field service | Fleet service data, ordered stops, repairs, maintenance visits, worksheets, one stock lot per visit and named portal sign-off | No GPS optimization. Download the offline HTML form from a visit. Export its notes and import them into the same visit. Review revision conflicts manually. Files contain plaintext. Browser notifications run while the page is open. |

## Local assistant

Launch starts a dedicated Ollama service on loopback port 11453 if the existing Qwen 2.5 1.5B files and Windows Ollama install are present. Model files are in E:\Sathonate ERP\.cache\models. Only use this port for the trusted local instance. The release ZIP excludes Ollama and model weights. The assistant uses the selected salesperson's own opportunity and recent notes. Review all generated text. It cannot send messages or change records.

## Release decision

Local testing only. External filings, official signatures, provider integrations, employee jurisdiction reviews, independent security validation, recovery on a replacement machine and realistic workload testing remain open. Do not expose the server publicly or use this release as the sole payroll or tax system.




