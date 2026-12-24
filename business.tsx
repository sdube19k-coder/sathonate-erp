import { Coverage, coverage } from "./security";
import React, { useState } from "react";
import { ArrowRight, Download } from "lucide-react";
type Posting = {
  Date: string;
  Reference: string;
  Debit: string;
  Credit: string;
  Amount: number;
};
function Ledger({ s, money }: any) {
  const [month, choose] = useState("");
  const all: Posting[] = s.journal || [];
  const list = all.filter((j) => j.Date.startsWith(month));
  const balances = new Map<string, number>();
  for (const j of list) {
    balances.set(j.Debit, (balances.get(j.Debit) || 0) + j.Amount);
    balances.set(j.Credit, (balances.get(j.Credit) || 0) - j.Amount);
  }
  const rows = Array.from(balances);
  const debit = rows.reduce((n, [, v]) => n + Math.max(0, v), 0);
  const credit = rows.reduce((n, [, v]) => n + Math.max(0, -v), 0);
  const revenue = rows.reduce(
    (n, [k, v]) => n - (s.chart[k] === "Income" ? v : 0),
    0,
  );
  const costs = rows.reduce(
    (n, [k, v]) => n + (s.chart[k] === "Expense" ? v : 0),
    0,
  );
  function download() {
    const csv = [
      ["Date", "Reference", "Debit", "Credit", "Amount INR"],
      ...list.map((j) => [
        j.Date,
        j.Reference,
        j.Debit,
        j.Credit,
        (j.Amount / 100).toFixed(2),
      ]),
    ]
      .map((r) =>
        r
          .map(
            (x) =>
              '"' +
              (/^[\s]*[=+@-]/.test(x) ? "'" : "") +
              x.replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "journal-" + (month || "all") + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <>
      <header>
        <select
          aria-label="Reporting month"
          value={month}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">All months</option>
          {[...new Set(all.map((j) => j.Date.slice(0, 7)))]
            .sort()
            .reverse()
            .map((m) => (
              <option key={m}>{m}</option>
            ))}
        </select>
        <button disabled={!list.length} onClick={download}>
          <Download size={15} /> Export journal
        </button>
      </header>
      <div className="grid">
        {[
          ["Income", revenue],
          ["Expenses", costs],
          ["Net movement", revenue - costs],
        ].map(([k, v]) => (
          <article key={k}>
            <small>{k}</small>
            <h2>{money(v)}</h2>
          </article>
        ))}
      </div>
      <article>
        <h3>Trial balance · period activity</h3>
        <div className="accounts">
          <strong>Account</strong>
          <strong>Debit</strong>
          <strong>Credit</strong>
          {rows.map(([k, v]) => (
            <React.Fragment key={k}>
              <span>{k}</span>
              <span>{money(Math.max(0, v))}</span>
              <span>{money(Math.max(0, -v))}</span>
            </React.Fragment>
          ))}
          <strong>Total</strong>
          <strong>{money(debit)}</strong>
          <strong>{money(credit)}</strong>
        </div>
      </article>
      <article>
        <h3>Journal</h3>
        <p>
          Entries start with Level 3. Signing posts revenue and tax. Payments,
          approved claims and reimbursements post separately.
        </p>
        {[...list].reverse().map((j, i) => (
          <section key={i}>
            <div>
              {j.Debit} <ArrowRight size={14} /> {j.Credit}
              <small>
                {j.Date} · {j.Reference}
              </small>
            </div>
            <b>{money(j.Amount)}</b>
          </section>
        ))}
      </article>
    </>
  );
}
export function Business({
  page,
  title,
  x,
  s,
  can,
  field,
  form,
  money,
  cents,
  today,
  send,
  open,
  card,
  row,
}: any) {
  if (title === "Claim expense")
    return form(
      "expense",
      <>
        {field("Date", today(), "date")}
        {field("Category", "Travel", [
          "Travel",
          "Software",
          "Equipment",
          "Meals",
          "Other",
        ])}
        {field("Reference", "", "text", "Receipt reference")}
        {field("Description")}
        {field("Amount", "", "number", "Amount (₹)")}
      </>,
      "Submit claim",
      (v: any) => ({ Expense: { ...v, Amount: cents(v.Amount) } }),
    );
  if (title === "Candidate")
    return form(
      "candidate",
      <>
        {field("Name", x.Name)}
        {field("Email", x.Email, "email")}
        {field("Position", x.Position)}
        {field("Stage", x.Stage || "Applied", [
          "Applied",
          "Screening",
          "Interview",
          "Offer",

          "Declined",
        ])}
        {field("Notes", x.Notes, "text", "Interview notes", true)}
      </>,
      "Save candidate",
      (v: any) => ({ Candidate: { ID: x.ID, ...v } }),
    );
  if (title === "Pay draft")
    return form(
      "payroll",
      <>
        {x.ID ? (
          <h3>
            {x.Employee} · {x.Month}
          </h3>
        ) : (
          <>
            {field("Employee", "", s.staff)}
            {field("Month", today().slice(0, 7), "month")}
          </>
        )}
        {field(
          "Base",
          (x.ContractBase || x.Base || 0) / 100,
          "number",
          "Base pay (₹)",
        )}
        {field(
          "Divisor",
          x.Divisor || 30,
          "number",
          "Unpaid leave divisor in days (verify policy)",
        )}{" "}
        {field("Bonus", (x.Bonus || 0) / 100, "number", "Additional pay (₹)")}
        {field(
          "Deductions",
          (x.Rules?.Country ? x.Rules.Other : x.Deductions || 0) / 100,
          "number",
          "Other deductions excluding TDS (₹)",
        )}
        <Coverage {...{ x, field }} />
        {field("TDS", (x.TDS || 0) / 100, "number", "Salary TDS (₹)")}
        <small>
          Approved hours are included for review. Saving does not initiate a
          payment.
        </small>
      </>,
      "Save draft",
      (v: any) => ({
        PayRun: {
          ...x,
          ...v,
          Base: cents(v.Base),
          Divisor: +v.Divisor,
          Bonus: cents(v.Bonus),
          Deductions: cents(v.Deductions),
          TDS: cents(v.TDS),
          Rules: coverage(v, cents),
        },
      }),
    );
  if (page === "Ledger") return <Ledger s={s} money={money} />;
  if (page === "Expenses")
    return (
      <>
        <button onClick={() => open("Claim expense")}>+ Claim expense</button>
        {card(
          can("Finance") ? "Company claims" : "My claims",
          [...(s.expenses || [])].reverse(),
          (e: any) =>
            row(
              e.Description + " · " + money(e.Amount),
              e.Date +
                " · " +
                e.Employee +
                " · " +
                e.Category +
                " · " +
                e.Reference,
              <em>{e.Status}</em>,
              can("Finance") &&
                s.me !== e.Employee &&
                (e.Status === "Pending"
                  ? ["Approved", "Rejected"]
                  : e.Status === "Approved"
                    ? ["Reimbursed"]
                    : []
                ).map((k) => (
                  <button
                    key={k}
                    onClick={() =>
                      send("reviewExpense", { Target: e.ID, Name: k })
                    }
                  >
                    {k === "Approved"
                      ? "Approve"
                      : k === "Rejected"
                        ? "Reject"
                        : "Record reimbursement"}
                  </button>
                )),
            ),
        )}
        <small>
          Finance reviews claims submitted by other employees. Recording a
          reimbursement does not transfer funds.
        </small>
      </>
    );
  if (page === "Recruitment")
    return (
      <>
        <button onClick={() => open("Candidate")}>+ Add candidate</button>
        {card("Applicants", s.candidates || [], (c: any) =>
          row(
            c.Name,
            c.Email + " · " + c.Position,
            <em>{c.Stage}</em>,
            c.Stage !== "Hired" && (
              <button className="soft" onClick={() => open("Candidate", c)}>
                Review
              </button>
            ),
          ),
        )}
      </>
    );
  if (page === "Payroll")
    return (
      <>
        <header>
          <p>
            Manual payroll · review the India tax estimate before entering TDS
          </p>
          <button onClick={() => open("Pay draft")}>+ Pay draft</button>
        </header>
        {card(
          "Monthly drafts",
          (s.payroll || []).filter((a: any) => a.Status === "Draft"),
          (r: any) =>
            row(
              r.Employee + " · " + r.Month,
              (r.Minutes / 60).toFixed(1) +
                " approved hours · Gross " +
                money(r.Base + r.Bonus) +
                " · Deductions " +
                money(r.Deductions + (r.TDS || 0)),
              <b>
                Net {money(r.Base + r.Bonus - r.Deductions - (r.TDS || 0))}
              </b>,
              <button
                onClick={() =>
                  open(r.Foreign ? "International draft" : "Pay draft", r)
                }
              >
                Edit
              </button>,
            ),
        )}
      </>
    );
  return null;
}
