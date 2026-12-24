import React, { useState } from "react";
import { csv } from "./finance";

export function FrozenPDF({ x, s, send, can }: any) {
  const [err, fail] = useState("");
  if (!x.Signer) return null;
  const hash = s.archives?.[x.ID];
  async function get() {
    try {
      const res = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-ERP": "1" },
        body: JSON.stringify({ Action: "archive", Target: x.ID }),
      });
      if (!res.ok || res.headers.get("X-Archive-SHA256") !== hash)
        throw Error("Archive unavailable or invalid");
      const data = await res.arrayBuffer();
      const digest = Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", data)),
      )
        .map((v) => v.toString(16).padStart(2, "0"))
        .join("");
      if (digest !== hash) throw Error("Archive integrity check failed");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([data], { type: "application/pdf" }),
      );
      a.download = "invoice-" + x.Number.replace(/[^a-z0-9_-]/gi, "-") + ".pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) {
      fail(String(e));
    }
  }
  return hash ? (
    <div>
      <button onClick={get}>Download archived PDF</button>
      <small style={{ overflowWrap: "anywhere" }}>SHA-256 · {hash}</small>
      {err && <aside>{err}</aside>}
    </div>
  ) : can?.("Finance") ? (
    <button onClick={() => send("archiveLegacy", { Target: x.ID })}>
      Archive earlier invoice
    </button>
  ) : null;
}
export function LocalTools({
  page,
  s,
  can,
  field,
  form,
  send,
  money,
  today,
}: any) {
  if (page === "Overview" && s.inbox?.length)
    return (
      <article>
        <h3>Sales notifications</h3>
        {s.inbox.map((n: any) => (
          <section key={n.ID}>
            {n.Text}
            <button onClick={() => send("readNotice", { Target: n.ID })}>
              Dismiss
            </button>
          </section>
        ))}
      </article>
    );
  if (page === "Automation")
    return (
      <article>
        <header>
          <h3>Execution history</h3>
          <button onClick={() => send("processScheduled")}>
            Run due actions
          </button>
        </header>
        <small>
          Checks each minute while running. Overdue actions catch up on startup.
          Disabling a rule cancels its queued actions.
        </small>
        {[...(s.executions || [])].reverse().map((x: any) => (
          <section key={x.ID}>
            <div>
              {x.Rule.Title}
              <small>
                {x.Rule.Action || "Task"} · {x.RunOn} · {x.Owner}
              </small>
            </div>
            {x.Status}
            {x.Status === "Unavailable" && (
              <button onClick={() => send("retryRule", { Target: x.ID })}>
                Retry
              </button>
            )}
            {x.Status === "Scheduled" && (
              <button onClick={() => send("cancelRule", { Target: x.ID })}>
                Cancel action
              </button>
            )}
          </section>
        ))}
      </article>
    );
  if (page === "Attendance")
    return (
      <article>
        <h3>Leave balances</h3>
        {s.balances
          ?.filter((b: any) => b.Plan.Start)
          .map((b: any) => (
            <section key={b.Employee}>
              <div>
                {b.Employee}
                <small>
                  Opening {b.Opening} · Earned {b.Earned} · Taken {b.Used} ·
                  Reserved {b.Reserved}
                </small>
              </div>
              <b>{b.Available} days available</b>
            </section>
          ))}
        {!s.balances?.some((b: any) => b.Plan.Start) && (
          <p>No accrual plan assigned. Leave requests remain unclassified.</p>
        )}
        {can("People") && (
          <details>
            <summary>Configure leave accrual</summary>
            <p>
              Whole days credited at the start of each month. January carryover
              uses the selected cap. Active requests lock the plan.
            </p>
            {form(
              "planLeave",
              <>
                {field("Email", "", s.leaveStaff, "Plan employee")}
                {field(
                  "Start",
                  today().slice(0, 7),
                  "month",
                  "First credit month",
                )}
                <div className="grid">
                  {field("Monthly", 1, "number", "Days per month")}
                  {field("Opening", 0, "number", "Opening days")}
                  {field("Carry", 0, "number", "Carryover limit")}
                  {field("Schedule", "Weekdays", ["Weekdays", "All days"])}
                </div>
                {field(
                  "Holidays",
                  "",
                  "text",
                  "Excluded dates, comma-separated YYYY-MM-DD",
                  true,
                )}
              </>,
              "Save leave plan",
              (v: any) => ({
                Email: v.Email,
                Plan: {
                  Start: v.Start,
                  Monthly: +v.Monthly,
                  Opening: +v.Opening,
                  Carry: +v.Carry,
                  Weekdays: v.Schedule === "Weekdays",
                  Holidays: v.Holidays.split(",")
                    .map((k: string) => k.trim())
                    .filter(Boolean),
                },
              }),
            )}
          </details>
        )}
      </article>
    );
  if (page === "Payroll")
    return <PayRegister {...{ s, form, field, today, money }} />;
  return null;
}
function PayRegister({ s, form, field, today, money }: any) {
  const [month, choose] = useState(today().slice(0, 7));
  const rows = (s.payroll || [])
    .filter((r: any) => r.Month === month)
    .map((r: any) => {
      const p = r.Rules || {},
        gross = r.Base + r.Bonus;
      return [
        r.Employee,
        r.Status,
        p.Country,
        p.Region,
        r.PaidDays || 0,
        r.UnpaidDays || 0,
        (r.Loss || 0) / 100,
        gross / 100,
        r.Deductions / 100,
        r.TDS / 100,
        (gross - r.Deductions - r.TDS) / 100,
        (p.PF || 0) / 100,
        (p.EmployerPF || 0) / 100,
        (p.EPS || 0) / 100,
        (p.ESI || 0) / 100,
        (p.EmployerESI || 0) / 100,
        (p.PT || 0) / 100,
        (p.LWF || 0) / 100,
        (p.CompanyLWF || 0) / 100,
      ];
    });
  return (
    <article>
      <details>
        <summary>Monthly payroll register</summary>
        <label>
          Register month
          <input
            type="month"
            value={month}
            onChange={(e) => choose(e.target.value)}
          />
        </label>
        <p>
          {rows.length} runs including drafts · Net{" "}
          {money(
            rows.reduce((a: number, r: any) => a + Math.round(r[10] * 100), 0),
          )}
        </p>
        {rows.map((r: any) => (
          <section key={r[0]}>
            <div>
              {r[0]} · {r[1]}
              <small>
                Paid days off {r[4]} · Unpaid {r[5]} · Pay reduction{" "}
                {money(r[6] * 100)}
              </small>
            </div>
            {money(r[10] * 100)}
          </section>
        ))}
        <button
          disabled={!rows.length}
          onClick={() =>
            csv("payroll-" + month, [
              [
                "Employee",
                "Status",
                "Country",
                "Region",
                "Paid leave",
                "Unpaid leave",
                "Reduction INR",
                "Gross",
                "Deductions",
                "TDS",
                "Net",
                "PF",
                "Employer PF",
                "Pension",
                "ESI",
                "Employer ESI",
                "PT",
                "LWF",
                "Employer LWF",
              ],
              ...rows,
            ])
          }
        >
          Export payroll register
        </button>
      </details>
      <details>
        <summary>Prepare next month</summary>
        <p>
          Copies domestic base salaries from approved or settled payroll for
          active employees without a run. Review allowances, deductions and
          statutory coverage again before approval.
        </p>
        {form(
          "rollPayroll",
          <>
            {field("Start", month, "month", "Copy from month")}
            {field(
              "Divisor",
              30,
              "number",
              "Days for unpaid leave calculation",
            )}
          </>,
          "Create next drafts",
          (v: any) => ({ Start: v.Start, Plan: { Monthly: +v.Divisor } }),
        )}
      </details>
    </article>
  );
}
