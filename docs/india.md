# India calculation notes

This build uses configured inputs for a limited set of domestic transactions. Confirm the registration, supply classification, rate, place of supply, invoice series, payroll eligibility and applicable reporting duties independently before use. The examples are regression tests, not tax advice.

## GST

The [GST portal welcome kit](https://tutorial.gst.gov.in/downloads/news/welcome_kit_for_new_taxpyers.pdf) describes invoice particulars. [CBIC rule 46](https://cbic-gst.gov.in/pdf/01042019-CGST-Rules-2017-Part-A-Rules.pdf#page=51) provides the numbering reference. The [GST portal outward supplies guide](https://tutorial.gst.gov.in/userguide/returns/Creation_of_Outward_Supplies_Return_in_GSTR-1.htm) describes place of supply and the tax columns. The software does not infer a legally correct place of supply or select a rate from the description.

The server calculates in paise. For a taxable value of ₹10,000 and a manually entered rate of 18%, the ordinary same-state test gives ₹900 CGST and ₹900 SGST. A different state gives ₹1,800 IGST. UTGST replaces SGST for the applicable supported union territories. Registered invoices use a supplied 4, 6 or 8 digit classification. This is a format check, not validation of the code or the length required for a particular business. GSTIN checks verify syntax, state prefix and checksum only.

## Payroll

The tax estimate references the [2026 budget memorandum](https://www.indiabudget.gov.in/doc/memo.pdf#page=9), [Income Tax Department salary guidance](https://www.incometaxindia.gov.in/income-from-salary) and [Income-tax Act 2025, section 156](https://www.incometaxindia.gov.in/documents/20117/43006/Income-tax-Act-2025_2026_2026-08-25_10-41-45_a1d3cd_en.pdf/b6240d88-c54c-d2b6-04ee-5703d0bcde4f#page=195).

The resident salary-only model deducts up to ₹75,000 from projected gross salary and rounds taxable income to ₹10. It applies 0%, 5%, 10%, 15%, 20%, 25% in successive ₹4 lakh bands and 30% above ₹24 lakh. The rebate offsets ordinary tax through ₹12 lakh taxable income. Marginal relief limits tax immediately above that threshold to the excess over ₹12 lakh when applicable. A 4% cess applies after relief. Rounded annual tax less prior withholding is spread over remaining months including the specified month. This is a planning estimate, not a full annual return or withholding determination.

Test cases cover projected gross ₹12,75,000, ₹12,75,010, ₹13,00,000, ₹16,75,000 and ₹24,75,000. The model rejects years beyond FY 2026–27 and taxable income above ₹50 lakh. No tax filing, challan, digital signature, e-invoice or live payroll service is integrated.

## Contribution and e-invoice references for release 2

The [EPFO report](https://pmvbry-cdn.epfindia.gov.in/wp-content/uploads/2025/08/Annual_Report_2023-24.pdf#page=83) describes contribution splits. The [Cabinet announcement on the wage ceiling](https://www.pmindia.gov.in/en/news_updates/cabinet-approves-enhancement-of-epfo-wage-ceiling-from-rs-15000-to-rs-25000-per-month/) is not treated as a universal effective-date determination. Check the applicable [EPFO notices](https://unifiedportal-emp.epfindia.gov.in/epfo/) and [Ministry of Labour wage guidance](https://www.labour.gov.in/static/uploads/2026/03/a4ccf4c6d97c4f1f36a6d83f8c64213d.pdf). Enter reviewed contributory wages after ceilings and exclusions. PF uses the selected 12% or 10% rate, pension uses 8.33% of the specific pension wage, and employer PF is the remainder. Higher pension, special categories, administrative fees and EDLI are not automated.

The standard ESI calculations use 0.75% employee and 3.25% employer, with a selectable employee exemption and upward rupee rounding. Review eligibility, continuation and actual contribution records using [ESIC guidance](https://esic.gov.in/attachments/publicationfile/79b91f03d8b280e6dc6da3537617ef26.pdf) and the [ESIC contribution help file](https://portal.esic.gov.in/InsuranceGlobalWebV4/ESICInsurancePortal/Documents/consolidated_mc_%26_edit_mc_helpfile.pdf). No automatic state tax determination is made.

Document drafts use the [published e-invoice schema](https://einvoice6.gst.gov.in/content/notified-e-invoice-schema/). The [GSTN overview](https://tutorial.gst.gov.in/downloads/news/e_invoice_overview.pdf) explains reporting and registration. Review exports with the [returns offline tool](https://tutorial.gst.gov.in/downloads/invoiceuploadofflineutility.pdf) and [GSTR-3B workflow](https://tutorial.gst.gov.in/userguide/returns/GSTR3B.htm). The ERP neither creates government identifiers nor validates the authenticity of manually entered acknowledgments.
