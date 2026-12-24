import { TaxDesk } from "./security";
import React, { useState } from "react";
export function csv(name: string, rows: (string | number)[][]) {
  const data = rows
    .map((row) =>
      row
        .map((x) => {
          let v = String(x ?? "");
          if (typeof x === "string" && /^\s*[=+@-]/.test(v)) v = "'" + v;
          return '"' + v.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff", data], { type: "text/csv;charset=utf-8" }),
  );
  a.download = name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const states =
  "01 Jammu and Kashmir|02 Himachal Pradesh|03 Punjab|04 Chandigarh|05 Uttarakhand|06 Haryana|07 Delhi|08 Rajasthan|09 Uttar Pradesh|10 Bihar|11 Sikkim|12 Arunachal Pradesh|13 Nagaland|14 Manipur|15 Mizoram|16 Tripura|17 Meghalaya|18 Assam|19 West Bengal|20 Jharkhand|21 Odisha|22 Chhattisgarh|23 Madhya Pradesh|24 Gujarat|26 Dadra and Nagar Haveli and Daman and Diu|27 Maharashtra|29 Karnataka|30 Goa|31 Lakshadweep|32 Kerala|33 Tamil Nadu|34 Puducherry|35 Andaman and Nicobar Islands|36 Telangana|37 Andhra Pradesh|38 Ladakh".split(
    "|",
  );
function state(name: string, value: string, label: string) {
  return (
    <label>
      {label}
      <select required name={name} defaultValue={value || ""}>
        <option value="">Select state or territory</option>
        {states.map((n) => (
          <option key={n} value={n.slice(0, 2)}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
}
export function TaxFields({ x, s, field }: any) {
  const p = s.taxProfile,
    g = x.GST || {};
  if (!p?.Registration)
    return (
      <aside>
        Sample billing only. Set up the supplier in Finance → India GST before
        using live tax details.
      </aside>
    );
  return (
    <>
      <small>
        {p.LegalName} · {p.GSTIN || p.Registration} · One tax rate and
        classification per invoice
      </small>
      {state("POS", g.POS, "Place of supply")}
      {field(
        "BillingAddress",
        g.BillingAddress,
        "text",
        "Customer billing address",
      )}
      {field(
        "BuyerGSTIN",
        g.BuyerGSTIN,
        "text",
        "Customer GSTIN if registered",
        true,
      )}
      {p.Registration === "Regular" && field("HSN", g.HSN, "text", "HSN / SAC")}
    </>
  );
}
export function TaxLines({ x, money, row }: any) {
  const g = x.GST;
  if (!g?.Seller?.Registration)
    return row(
      "Sample tax",
      x.Tax / 100 + "%",
      money(x.Total - x.Qty * x.Rate + x.Discount),
    );
  return (
    <>
      {row(
        "Taxable base",
        g.HSN && "HSN / SAC " + g.HSN,
        money(x.Qty * x.Rate - x.Discount),
      )}
      {["CGST", "SGST", "UTGST", "IGST"]
        .filter((k) => g[k] > 0)
        .map((k) => (
          <React.Fragment key={k}>
            {row(k, x.Tax / (k === "IGST" ? 100 : 200) + "%", money(g[k]))}
          </React.Fragment>
        ))}
    </>
  );
}
export function Supplier({ x }: any) {
  const g = x.GST,
    p = g?.Seller;
  if (!p?.Registration) return <h2>Sathonate · Sample invoice</h2>;
  return (
    <>
      <h1>{p.LegalName}</h1>
      <p>
        {p.Address} · {states.find((n) => n.startsWith(p.State))}
      </p>
      <p>{p.GSTIN ? "GSTIN " + p.GSTIN : "Unregistered supplier"}</p>
      {p.GSTIN && <strong>TAX INVOICE · Reverse charge No</strong>}
      <p>Place of supply · {states.find((n) => n.startsWith(g.POS))}</p>
    </>
  );
}
const totals = (a: any[], get: (x: any) => number) =>
  a.reduce((n, x) => n + get(x), 0);
export function Finance({
  page,
  title,
  x,
  s,
  field,
  form,
  can,
  open,
  send,
  money,
  cents,
  today,
  row,
  card,
}: any) {
  const [period, set] = useState(today().slice(0, 7)),
    [tab, select] = useState("Statements");
  const f = s.finance || {},
    p = s.taxProfile || {},
    cats = s.chart || {},
    accounts = Object.keys(cats).sort(),
    j: any[] = s.journal || [];
  const pick = (
    <label>
      Period
      <input
        type="month"
        value={period}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
  const button = (name: string, data?: any) => (
    <button onClick={() => open(name, data)}>{name}</button>
  );
  const amount = (n = "Amount", label = "Amount (₹)", value: any = "") =>
    field(n, value, "number", label);
  if (title === "Filing receipt")
    return form(
      "filing",
      <>
        <p>
          {x.Kind} · {x.Period} · {x.GSTIN}
        </p>
        {field("Reference", "", "text", "External filing ARN")}
        {field("Date", today(), "date")}
      </>,
      "Record acknowledgment",
      (v: any) => ({ Filing: { ...x, ...v } }),
    );
  if (title === "IRP receipt")
    return form(
      "registerIRN",
      <>
        <p>
          {x.Number} · Record the result from the authorized IRP after checking
          it against this invoice. Unverified reference only.
        </p>
        {field("IRN")}
        {field("Ack", "", "text", "Acknowledgment number")}
        {field("Date", today(), "date")}
      </>,
      "Save reference",
      (v: any) => ({ Target: x.ID, Registration: v }),
    );
  if (title === "Supplier profile")
    return form(
      "profile",
      <>
        {field("LegalName", p.LegalName, "text", "Registered legal name")}
        {field("Address", p.Address)}
        {field("Registration", p.Registration, ["Regular", "Unregistered"])}
        {state("State", p.State, "Supplier state")}
        {field(
          "GSTIN",
          p.GSTIN,
          "text",
          "GSTIN for regular registration",
          true,
        )}
        <small>
          Confirm registration independently. Changing the profile requires
          saving open drafts again.
        </small>
      </>,
      "Save profile",
      (v: any) => ({ Profile: v }),
    );
  if (title === "New account")
    return form(
      "account",
      <>
        {field("Name")}
        {field(
          "Target",
          "Asset",
          ["Asset", "Liability", "Equity", "Income", "Expense"],
          "Account class",
        )}
      </>,
      "Create account",
    );
  if (title === "Journal entry")
    return form(
      "journal",
      <>
        {field("Date", today(), "date")}
        {field("Reference")}
        {field("Debit", "Cash", accounts)}
        {field("Credit", "Opening equity", accounts)}
        {amount()}
      </>,
      "Post entry",
      (v: any) => ({ Posting: { ...v, Amount: cents(v.Amount) } }),
    );
  if (title === "Reverse posting")
    return form(
      "reverse",
      field("Name", "", "text", "Reason"),
      "Post opposite entry",
      (v: any) => ({ ...v, Target: String(x.i) }),
    );
  if (title === "Match statement")
    return form(
      "match",
      <>
        <p>
          {x.Reference} · {money(x.Amount)}
        </p>
        {field("Date", x.Date, "date", "Statement date")}
        {field("Reference", "", "text", "Bank transaction reference")}
        {amount("Amount", "Absolute bank amount (₹)")}
        {field("Direction", "Incoming", ["Incoming", "Outgoing"])}
      </>,
      "Match entry",
      (v: any) => ({
        Match: {
          Index: x.i,
          Date: v.Date,
          Reference: v.Reference,
          Amount: cents(v.Amount) * (v.Direction === "Incoming" ? 1 : -1),
        },
      }),
    );
  if (title === "Close period")
    return form(
      "close",
      <aside>
        Locks all posting dates through the selected month. There is no reopen
        action.{field("Start", period, "month", "Through month")}
        {field("Name", "", "text", "Type CLOSE to confirm")}
      </aside>,
      "Lock period",
    );
  if (title === "Vendor invoice")
    return form(
      "vendor",
      <>
        {field("Vendor")}
        {field("Reference")}
        {field("Due", today(), "date")}
        {field("Center", "", "text", "Cost center")}
        {field(
          "Account",
          "Purchases",
          accounts.filter((k) => cats[k] === "Expense"),
        )}
        {field("Currency", "INR", ["INR", "USD", "EUR", "GBP"])}
        {field("Foreign", "", "number", "Foreign amount if applicable", true)}
        {amount("Amount", "Total invoice including GST (₹)")}
        {field("GSTIN", "", "text", "Vendor GSTIN", true)}
        <small>
          Enter only reviewed, eligible domestic input credits in INR. Leave
          other amounts at zero.
        </small>
        <div className="grid">
          {["CGST", "SGST", "IGST", "UTGST"].map((k) => (
            <React.Fragment key={k}>
              {amount(k, "Input " + k, 0)}
            </React.Fragment>
          ))}
        </div>
      </>,
      "Record bill",
      (v: any) => ({
        Vendor: {
          ...v,
          CGST: cents(v.CGST),
          SGST: cents(v.SGST),
          IGST: cents(v.IGST),
          UTGST: cents(v.UTGST),
          Amount: cents(v.Amount),
          Foreign: cents(v.Foreign),
        },
      }),
    );
  if (title === "Record settlement")
    return form(
      "vendorPay",
      amount("Amount", "Actual INR paid", x.Amount / 100),
      "Record payment",
      (v: any) => ({ Target: x.ID, Amount: cents(v.Amount) }),
    );
  if (title === "Set budget")
    return form(
      "budget",
      <>
        {field("Month", period, "month")}
        {field("Center", "", "text", "Cost center")}
        {amount("Limit", "Monthly vendor spend limit (₹)")}
      </>,
      "Save budget",
      (v: any) => ({ Budget: { ...v, Limit: cents(v.Limit) } }),
    );
  if (title === "Buy asset")
    return form(
      "asset",
      <>
        {field("Name")}
        {field("Code", "", "text", "Asset tag")}
        {field("Center", "", "text", "Cost center")}
        {amount("Cost", "Cash purchase price (₹)")}
        {field("Months", 36, "number", "Useful life in months")}
      </>,
      "Record purchase",
      (v: any) => ({ Asset: { ...v, Months: +v.Months, Cost: cents(v.Cost) } }),
    );
  if (title === "Allocate asset")
    return form(
      "assignAsset",
      field(
        "Email",
        x.Employee,
        ["", ...s.staff],
        "Employee · blank returns to stock",
        true,
      ),
      "Update assignment",
      (v: any) => ({ ...v, Target: x.ID }),
    );
  if (page === "India GST") {
    const bills = (s.bills || []).filter(
      (b: any) =>
        b.Signer &&
        b.Date.startsWith(period) &&
        b.GST?.Seller?.Registration === "Regular",
    );
    const purchases = (f.Vendors || []).filter(
      (b: any) => b.Date?.startsWith(period) && b.GSTIN,
    );
    const keys = ["CGST", "SGST", "UTGST", "IGST"];
    return (
      <>
        <header>
          {pick}
          {can("Admin") && button("Supplier profile")}
        </header>
        <article>
          <h3>{p.LegalName || "Supplier setup required"}</h3>
          <p>
            {p.GSTIN ||
              p.Registration ||
              "Only sample invoices are available until configured."}
          </p>
          <small>
            Domestic forward-charge taxable supplies only. This register
            excludes unsigned drafts, imports, exports, SEZ, reverse charge,
            cess, credits and exempt supplies.
          </small>
        </article>
        <div className="grid">
          {keys.map((k) => (
            <article key={k}>
              <small>{k}</small>
              <h2>{money(totals(bills, (b) => b.GST[k]))}</h2>
            </article>
          ))}
        </div>
        {card("Output and recorded input credit", keys, (k: string) =>
          row(
            k,
            "Output " + money(totals(bills, (b) => b.GST[k])),
            "Input " + money(totals(purchases, (b) => b[k] || 0)),
          ),
        )}
        <button
          className="soft"
          disabled={!purchases.length}
          onClick={() =>
            csv("GST-purchases-" + period, [
              ["Date", "GSTIN", "Vendor", "Reference", "Gross INR", ...keys],
              ...purchases.map((b: any) => [
                b.Date,
                b.GSTIN,
                b.Vendor,
                b.Reference,
                b.Amount / 100,
                ...keys.map((k) => b[k] / 100),
              ]),
            ])
          }
        >
          Export purchase register
        </button>
        <TaxDesk {...{ s, period, bills, open, money }} />
        {card("Outward supplies", bills, (b: any) =>
          row(
            b.Number + " · " + b.Client,
            b.GST.BuyerGSTIN || "Unregistered buyer",
            money(b.Total),
          ),
        )}
        <button
          disabled={!bills.length}
          onClick={() =>
            csv("GST-outward-" + period, [
              [
                "Supplier GSTIN",
                "Invoice",
                "Date",
                "Buyer",
                "Recipient GSTIN",
                "POS",
                "HSN/SAC",
                "Taxable INR",
                "Rate %",
                ...keys,
                "Invoice total",
              ],
              ...bills.map((b: any) => [
                b.GST.Seller.GSTIN,
                b.Number,
                b.Date,
                b.Client,
                b.GST.BuyerGSTIN,
                b.GST.POS,
                b.GST.HSN,
                (b.Qty * b.Rate - b.Discount) / 100,
                b.Tax / 100,
                ...keys.map((k) => b.GST[k] / 100),
                b.Total / 100,
              ]),
            ])
          }
        >
          Export review CSV
        </button>{" "}
        <small>For reconciliation only. No GST filing or IRN generation.</small>
      </>
    );
  }
  if (page !== "Books") return null;
  const entries = j.map((a, i) => ({ ...a, i })),
    during = entries.filter((a) => a.Date.startsWith(period)),
    through = entries.filter((a) => a.Date.slice(0, 7) <= period);
  const balance = (list: any[], k: string) =>
    totals(list, (a) =>
      a.Debit === k ? a.Amount : a.Credit === k ? -a.Amount : 0,
    );
  const group = (list: any[], kind: string) =>
    totals(
      accounts.filter((k) => cats[k] === kind),
      (k) => balance(list, k),
    );
  const report = (name: string, rows: [string, number][]) =>
    card(name, rows, ([k, n]: any) => row(k, "", money(n)));
  const cash = entries.filter((a) => a.Debit === "Cash" || a.Credit === "Cash");
  const matches: any[] = f.Matches || [];
  return (
    <>
      <div className="tabs">
        {["Statements", "Accounts", "Bank", "Payables", "Assets"].map((k) => (
          <button
            key={k}
            className={k === tab ? "" : "soft"}
            onClick={() => select(k)}
          >
            {k}
          </button>
        ))}
      </div>
      <header>
        {pick}
        <small>Closed through {f.Closed || "no periods"}</small>
        {button("Close period")}
      </header>
      {tab === "Statements" && (
        <>
          {report("Income statement", [
            ["Revenue and gains", -group(during, "Income")],
            ["Expenses", group(during, "Expense")],
            ["Net result", -group(during, "Income") - group(during, "Expense")],
          ])}
          {report("Balance sheet · month end", [
            ["Assets", group(through, "Asset")],
            ["Liabilities", -group(through, "Liability")],
            [
              "Equity including accumulated results",
              -group(through, "Equity") -
                group(through, "Income") -
                group(through, "Expense"),
            ],
          ])}
          {report("Cash movement", [
            [
              "Opening cash",
              balance(through, "Cash") - balance(during, "Cash"),
            ],
            [
              "Receipts",
              totals(during, (a) => (a.Debit === "Cash" ? a.Amount : 0)),
            ],
            [
              "Payments",
              totals(during, (a) => (a.Credit === "Cash" ? a.Amount : 0)),
            ],
            ["Closing cash", balance(through, "Cash")],
          ])}
          {report("Outstanding balances", [
            ["Receivables", balance(through, "Receivables")],
            ["Vendor bills", -balance(through, "Vendor payable")],
            ["Expense claims", -balance(through, "Employee payable")],
            ["Salary payable", -balance(through, "Salary payable")],
          ])}
        </>
      )}
      {tab === "Accounts" && (
        <>
          {button("New account")} {button("Journal entry")}
          {card("Accounts · closing debit less credit", accounts, (k: string) =>
            row(k, cats[k], money(balance(through, k))),
          )}
          {card(
            "Manual postings",
            during.filter((a) => a.Reference.startsWith("Manual / ")),
            (a: any) =>
              row(
                a.Reference,
                a.Date,
                money(a.Amount),
                button("Reverse posting", a),
              ),
          )}
        </>
      )}
      {tab === "Bank" &&
        card("Cash entries · all periods", cash, (a: any) => {
          const m = matches.find((b) => b.Index === a.i);
          return row(
            a.Reference,
            a.Date,
            money(a.Debit === "Cash" ? a.Amount : -a.Amount),
            m ? <em>{m.Reference}</em> : button("Match statement", a),
          );
        })}
      {tab === "Payables" && (
        <>
          {button("Vendor invoice")} {button("Set budget")}
          {card("Vendor bills · all periods", f.Vendors || [], (v: any) =>
            row(
              v.Vendor + " · " + v.Reference,
              v.Center +
                " · Due " +
                v.Due +
                " · " +
                v.Currency +
                " " +
                v.Foreign / 100,
              money(v.Amount),
              v.Status === "Open" ? (
                button("Record settlement", v)
              ) : (
                <em>Paid {money(v.Paid)}</em>
              ),
            ),
          )}
          {card(
            "Vendor spend by cost center",
            (f.Budgets || []).filter((b: any) => b.Month === period),
            (b: any) => {
              const used = totals(
                (f.Vendors || []).filter(
                  (a: any) =>
                    a.Date?.startsWith(period) &&
                    a.Center.toLowerCase() === b.Center.toLowerCase(),
                ),
                (a) => a.Amount,
              );
              return row(
                b.Center,
                money(used) + " of " + money(b.Limit),
                money(b.Limit - used) + " left",
              );
            },
          )}
        </>
      )}
      {tab === "Assets" && (
        <>
          {button("Buy asset")}
          {card("Asset register", f.Assets || [], (a: any) =>
            row(
              a.Code + " · " + a.Name,
              (a.Employee || "Unassigned") +
                " · " +
                a.Count +
                "/" +
                a.Months +
                " months · " +
                money(a.Cost - a.Accumulated) +
                " book value",
              button("Allocate asset", a),
              a.Count < a.Months && (
                <button
                  className="soft"
                  onClick={() => send("depreciate", { Target: a.ID })}
                >
                  Post next month
                </button>
              ),
            ),
          )}
        </>
      )}
    </>
  );
}
