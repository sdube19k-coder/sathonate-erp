# Edition 6 local operating guide

## Attendance and staffing

Under Attendance, People users can publish up to 90 shifts in one series. Choose Once, Daily, Weekdays or Weekly. Enter a named IANA zone and local dates on both ends of the shift, including the next date for overnight work. The scheduler keeps the local start time across daylight saving changes. An invalid time, overlap, locked payroll month or conflict with approved leave rejects the series. Review the first and last shift after publishing.

An employee can request cover by entering a colleague's account email. The colleague accepts under Attendance. A separate People reviewer approves after another availability check. The original assignment remains active until approval. For changes to a published occurrence, cancel it and issue a replacement. Cover transfers one assignment at a time.

The roster export uses timestamps with offsets. Planned minutes exclude the scheduled break. Worked minutes use actual punch intervals clipped to the shift. Above-plan minutes support review only. No overtime premium or late penalty is applied automatically. Leave and payroll periods still use India dates. Overnight shifts near month boundaries deserve particular review.

## International payroll

Under Payroll choose International draft. The standard payroll editor continues to use INR. Choose an active employee, work country and region, and a supported two-decimal currency. Enter the reviewed exchange rate in rupees per currency unit with its date and reference. Enter the gross monthly contract base, additional earnings, allowance, employee and employer amounts and other deductions in contract currency.

Enter progressive monthly withholding thresholds in increasing order. The last rate applies to remaining income. The calculation applies the allowance after adjusting base pay for approved unpaid days and adding monthly additional pay. Review the applicable divisor, contribution values and bands for each employee. These are company-supplied inputs. The software does not source or certify jurisdiction rules, determine residency, calculate annual true-ups, or file returns.

Review local net and INR equivalent in the international register before independent approval. Approval posts INR liabilities using the captured rate. Settlement records the payment reference against that INR value. The register includes drafts. Actual bank transfers and realized exchange differences require separate reconciliation. Employees see their own approved payslips. To reuse a prior salary, copy salary and bands and supply fresh exchange and policy references.

## Scope and tests

The world browser journey schedules recurring overnight shifts, transfers coverage across three accounts, creates a synthetic two-band USD draft, checks the CSV, approves and settles it, and reads the employee payslip. Go tests exercise daylight saving gaps, atomic rejection, overlapping shifts and EUR ledger totals. These examples are synthetic and provide no statutory rates.

See [the audit](module-audit.md) for work remaining across all modules and [edition 5](edition-5.md) for archive, leave and scheduling controls.
