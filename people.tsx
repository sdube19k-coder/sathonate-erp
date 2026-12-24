import { ForeignSummary } from "./global";
import React, { useState } from "react";
import { csv } from "./finance";
function Estimate({ field, money, cents, today }: any) {
  const [r, set] = useState<any>(null),
    [err, fail] = useState("");
  return (
    <>
      <p>
        FY 2026–27 · Resident individual, new regime, salary only. Excludes
        special-rate income and surcharge. Enter the projected full year salary,
        including bonuses.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const v: any = Object.fromEntries(new FormData(e.currentTarget));
          fail("");
          set(null);
          try {
            const res = await fetch("/api", {
              method: "POST",
              headers: { "Content-Type": "application/json", "X-ERP": "1" },
              body: JSON.stringify({
                Action: "estimate",
                Amount: cents(v.Gross),
                Withheld: cents(v.Withheld),
                Start: v.Month,
              }),
            });
            if (!res.ok) throw Error(await res.text());
            const a = await res.json();
            if (!a.Gross) throw Error("Sign in again");
            set(a);
          } catch (e: any) {
            fail(e.message);
          }
        }}
      >
        {field("Gross", "", "number", "Projected salary (₹)")}
        {field("Withheld", 0, "number", "TDS already withheld (₹)")}
        {field("Month", today().slice(0, 7), "month", "First remaining month")}
        <button>Estimate tax</button>
      </form>
      {err && <aside>{err}</aside>}
      {r && (
        <article>
          {Object.entries({
            Taxable: "Taxable after standard deduction",
            Tax: "Slab tax",
            Relief: "Rebate or marginal relief",
            Cess: "Health and education cess",
            Annual: "Annual tax estimate",
            Remaining: "Remaining tax",
            Monthly: "Monthly estimate",
          }).map(([k, v]) => (
            <section key={k}>
              {v}
              <strong>{money(r[k])}</strong>
            </section>
          ))}
          <small>
            Review before entering TDS on the monthly draft. No withholding or
            filing occurs here.
          </small>
        </article>
      )}
    </>
  );
}
export function People({
  s,
  page,
  title,
  x,
  field,
  form,
  open,
  send,
  today,
  money,
  cents,
  card,
  row,
  can,
}: any) {
  const [tab, choose] = useState("Requests");
  const hr = can("People"),
    btn = (n: string, a?: any) => (
      <button className="soft" onClick={() => open(n, a)}>
        {n}
      </button>
    );
  const groups: Record<string, string[]> = {
    Requests: ["HR request", "Travel"],
    Development: [
      "Goal",
      "Training",
      "Skill",
      "Certification",
      "Review",
      "Feedback",
      "Recognition",
    ],
    Library: ["Policy", "Knowledge", "Survey"],
  };
  if (title === "Import payments") return <PaymentImport send={send} />;
  if (title === "Tax estimate")
    return <Estimate {...{ money, cents, today, field }} />;
  if (title === "Settlement")
    return form(
      "payReview",
      <>
        <p>Record an existing payment. No bank transfer is sent.</p>
        {field("End", "", "text", "Payment reference")}
      </>,
      "Record settlement",
      (v: any) => ({ ...v, Name: "Settled", Target: x.ID }),
    );
  if (title === "Payslip")
    return (
      <>
        <img className="wordmark" src="/wordmark.png" alt="Sathonate" />
        <h3>
          {x.Employee} · {x.Month}
        </h3>
        <p>
          {x.Status} · {x.Attendance} attendance minutes · {x.Minutes} approved
          work minutes
        </p>
        {x.Foreign && <ForeignSummary r={x} />}
        {!x.Foreign && x.Rules?.Country && (
          <p>
            {x.Rules.Country} · {x.Rules.Region} · PF {money(x.Rules.PF)} · ESI{" "}
            {money(x.Rules.ESI)} · Professional tax {money(x.Rules.PT)} ·
            Welfare {money(x.Rules.LWF)} · Other {money(x.Rules.Other)}
            <br />
            Employer PF {money(x.Rules.EmployerPF)} · EPS {money(x.Rules.EPS)} ·
            ESI {money(x.Rules.EmployerESI)} · Welfare{" "}
            {money(x.Rules.CompanyLWF)}
          </p>
        )}
        {x.Loss > 0 && (
          <p>
            Contract base {money(x.ContractBase)} · Unpaid days {x.UnpaidDays} ·
            Reduction {money(x.Loss)}
          </p>
        )}
        {["Base", "Bonus", "Deductions", "TDS"].map((k) => (
          <section key={k}>
            {k}
            <strong>{money(x[k] || 0)}</strong>
          </section>
        ))}
        <section>
          Net salary
          <strong>
            {money(x.Base + x.Bonus - x.Deductions - (x.TDS || 0))}
          </strong>
        </section>
        <p>
          Approved on {x.ApprovedOn}{" "}
          {x.SettledOn && " · Settled " + x.SettledOn}
        </p>
        <button className="controls" onClick={() => window.print()}>
          Print / Save PDF
        </button>
      </>
    );
  if (title === "Vacancy")
    return form(
      "vacancy",
      <>
        {field("Position")}
        {field("Team")}
        {field("Seats", 1, "number")}
      </>,
      "Open vacancy",
      (v: any) => ({ Vacancy: { ...v, Seats: +v.Seats } }),
    );
  if (title === "Interview")
    return (
      <>
        {card(
          "Scorecards",
          (s.scores || []).filter((a: any) => a.Candidate === x.ID),
          (a: any) => row(a.Interviewer, a.Notes, a.Rating + "/5"),
        )}
        {form(
          "score",
          <>
            {field("Amount", "3", ["1", "2", "3", "4", "5"], "Rating out of 5")}
            {field("Name", "", "text", "Assessment")}
          </>,
          "Save score",
          (v: any) => ({ ...v, Target: x.ID, Amount: +v.Amount }),
        )}
      </>
    );
  if (title === "Offer")
    return form(
      "offer",
      <>
        {field("Name", x.Offer, "text", "Offer terms or document reference")}
        {field("Start", x.JoinDate, "date", "Expected start date")}
      </>,
      "Save offer",
      (v: any) => ({ ...v, Target: x.ID }),
    );
  if (title === "Enroll hire")
    return form(
      "hire",
      <>
        <p>
          {x.Name} · {x.Position} · {x.Email}
        </p>
        <p>{x.Offer}</p>
        {field("Team")}
        {field(
          "Password",
          "",
          "password",
          "Initial password · 12 characters minimum",
        )}
      </>,
      "Create employee account",
      (v: any) => ({ ...v, Target: x.ID }),
    );
  if (title === "New record")
    return form(
      "record",
      <>
        {field("Kind", "", x.kinds, "Category")}
        {hr && x.personal && field("Employee", s.me, s.staff)}
        {field("Title")}
        <label>
          Details
          <textarea required name="Body" rows={4} />
        </label>
        {field("Due", "", "date", "Target or expiry date", true)}
      </>,
      "Save record",
      (v: any) => ({ Record: v }),
    );
  if (title === "Respond")
    return form(
      "respond",
      x.Kind === "Survey" ? (
        field("Name", x.Answers?.[s.me], "text", "Named response visible to HR")
      ) : (
        <>
          {field("Name", "Approved", ["Approved", "Rejected"], "Decision")}
          {field("End", "", "text", "Response")}
        </>
      ),
      "Save response",
      (v: any) => ({ ...v, Target: x.ID }),
    );
  if (page === "Payroll") {
    const runs: any[] = s.payroll || [],
      ready = runs.filter((a) => a.Status === "Approved");
    return (
      <>
        <header>
          {btn("Tax estimate")}
          <button
            className="soft"
            disabled={!runs.length}
            onClick={() =>
              csv("contributions", [
                [
                  "Employee",
                  "Month",
                  "Status",
                  "Country",
                  "Region",
                  "PF",
                  "Employer PF",
                  "EPS",
                  "ESI",
                  "Employer ESI",
                  "PT",
                  "Welfare",
                  "Employer welfare",
                  "TDS",
                ],
                ...runs.map((r) => [
                  r.Employee,
                  r.Month,
                  r.Status,
                  r.Rules?.Country,
                  r.Rules?.Region,
                  ...[
                    "PF",
                    "EmployerPF",
                    "EPS",
                    "ESI",
                    "EmployerESI",
                    "PT",
                    "LWF",
                    "CompanyLWF",
                  ].map((k) => (r.Rules?.[k] || 0) / 100),
                  r.TDS / 100,
                ]),
              ])
            }
          >
            Contribution register
          </button>
          {btn("Import payments")}
          <button
            disabled={!ready.length}
            onClick={() =>
              csv("approved-payroll", [
                [
                  "Employee",
                  "Month",
                  "Gross INR",
                  "TDS INR",
                  "Other INR",
                  "Net INR",
                ],
                ...ready.map((r) => [
                  r.Employee,
                  r.Month,
                  (r.Base + r.Bonus) / 100,
                  r.TDS / 100,
                  r.Deductions / 100,
                  (r.Base + r.Bonus - r.Deductions - r.TDS) / 100,
                ]),
              ])
            }
          >
            Export approved CSV
          </button>
        </header>
        {card("Payment review", runs, (r: any) =>
          row(
            r.Employee +
              " · " +
              r.Month +
              (r.Foreign
                ? " · " +
                  r.Foreign.Currency +
                  " " +
                  (r.Foreign.Net / 100).toFixed(2)
                : ""),
            r.Status +
              " · " +
              (r.Attendance / 60).toFixed(1) +
              " attendance hours",
            r.Status !== "Draft" && btn("Payslip", r),
            r.Employee !== s.me &&
              (r.Status === "Draft" && r.PreparedBy !== s.me ? (
                <button
                  onClick={() =>
                    send("payReview", { Name: "Approved", Target: r.ID })
                  }
                >
                  Approve
                </button>
              ) : (
                r.Status === "Approved" && btn("Settlement", r)
              )),
          ),
        )}
        <details>
          <summary>Compensation history</summary>
          {[...(s.payHistory || [])].reverse().map((r: any, i: number) => (
            <section key={i}>
              {r.Month} · {r.Employee} · {r.Status}
              <b>{money(r.Base + r.Bonus - r.Deductions - r.TDS)}</b>
            </section>
          ))}
        </details>
      </>
    );
  }
  if (page === "Recruitment")
    return (
      <>
        {btn("Vacancy")}
        {card("Open positions", s.vacancies || [], (v: any) =>
          row(v.Position, v.Team, v.Seats + " remaining", v.Status),
        )}
        {(s.candidates || [])
          .filter((c: any) => c.Stage !== "Hired")
          .map((c: any) => (
            <section key={c.ID}>
              <div>
                {c.Name}
                <small>
                  {c.Position} · {c.Stage}
                </small>
              </div>
              {btn("Interview", c)}
              {btn("Offer", c)}
              {c.Offer && can("Admin") && btn("Enroll hire", c)}
            </section>
          ))}
      </>
    );
  if (page !== "Employee hub") return null;
  const kinds =
    groups[tab]?.filter(
      (k) =>
        hr ||
        ![
          "Policy",
          "Knowledge",
          "Survey",
          "Recognition",
          "Review",
          "Feedback",
        ].includes(k),
    ) || [];
  return (
    <>
      <div className="tabs">
        {[...Object.keys(groups), "My records"].map((k) => (
          <button
            key={k}
            className={tab === k ? "" : "soft"}
            onClick={() => choose(k)}
          >
            {k}
          </button>
        ))}
      </div>
      {kinds.length > 0 &&
        btn("New record", { kinds, personal: tab === "Development" })}
      {tab === "My records" ? (
        <>
          {card("Payslips", s.slips || [], (a: any) =>
            row(a.Month, a.Status, btn("Payslip", a)),
          )}
          {card("Assigned equipment", s.assigned || [], (a: any) =>
            row(a.Name, a.Code),
          )}
        </>
      ) : (
        card(
          tab,
          [...(s.records || [])]
            .reverse()
            .filter((r: any) => groups[tab].includes(r.Kind)),
          (r: any) => (
            <section>
              <div>
                <small>
                  {r.Kind} · {r.Employee === "*" ? "Everyone" : r.Employee} ·{" "}
                  {r.Date}
                </small>
                <b>{r.Title}</b>
                <p>{r.Body}</p>
                {r.Due && <small>Target {r.Due}</small>}
                {r.Response && (
                  <small>
                    {r.Reviewer} · {r.Response}
                  </small>
                )}
                {r.Kind === "Survey" &&
                  Object.entries(r.Answers || {}).map(([n, a]) => (
                    <p key={n}>
                      {n} · {String(a)}
                    </p>
                  ))}
                {r.Kind === "Policy" && hr && (
                  <small>
                    Acknowledged by {r.Acknowledged?.join(", ") || "nobody yet"}
                  </small>
                )}
              </div>
              <em>{r.Status}</em>
              {(r.Kind === "Survey" ||
                (r.Status === "Pending" && hr && r.Employee !== s.me)) &&
                btn("Respond", r)}
              {r.Kind === "Policy" && !r.Acknowledged?.includes(s.me) && (
                <button
                  onClick={() =>
                    send("respond", { Name: "Acknowledge", Target: r.ID })
                  }
                >
                  Acknowledge
                </button>
              )}
              {["Goal", "Training"].includes(r.Kind) &&
                r.Status === "Active" && (
                  <button
                    onClick={() =>
                      send("respond", { Name: "Completed", Target: r.ID })
                    }
                  >
                    Complete
                  </button>
                )}
            </section>
          ),
        )
      )}
    </>
  );
}

function PaymentImport({ send }: any) {
  const [raw, set] = useState(""),
    [error, fail] = useState("");
  return (
    <>
      <p>
        Import confirmed transactions only. This records salary settlements and
        cash postings. It cannot initiate a transfer.
      </p>
      <small>UTF-8 CSV · up to 250 transactions · amount in rupees</small>
      <p>Employee,Month,Net INR,Reference</p>
      <input
        type="file"
        accept=".csv,text/csv"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          set("");
          fail("");
          if (!file) return;
          if (file.size > 48000) {
            fail("Split into files under 48 KB");
            return;
          }
          try {
            set(await file.text());
          } catch {
            fail("Unable to read file");
          }
        }}
      />
      <label>
        Review before posting
        <textarea readOnly rows={7} value={raw} />
      </label>
      {error && <aside>{error}</aside>}
      <button
        disabled={!raw}
        onClick={() => send("settlements", { Name: raw })}
      >
        Confirm settlements
      </button>
    </>
  );
}
