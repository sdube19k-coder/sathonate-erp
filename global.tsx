import React, { useState } from "react";
import { csv } from "./finance";
const currencies =
  "USD EUR GBP CAD AUD NZD AED SAR SGD HKD CHF ZAR MYR PHP THB BDT PKR NPR LKR MXN BRL PLN SEK NOK DKK ILS QAR CNY".split(
    " ",
  );
const amount = (x: any, n: number) => x.Currency + " " + (n / 100).toFixed(2);
export function ForeignSummary({ r }: any) {
  const x = r.Foreign;
  if (!x) return null;
  return (
    <article>
      <h3>
        {r.Rules.Country} · {r.Rules.Region} / {x.Currency}
      </h3>
      {Object.entries({
        Salary: x.Salary,
        Additional: x.Additional,
        "Unpaid leave": x.Reduction,
        Withholding: x.Tax,
        "Employee contributions": x.Employee,
        "Other deductions": x.Other,
        "Net pay": x.Net,
        "Employer contributions": x.Employer,
      }).map(([k, n]) => (
        <section key={k}>
          {k}
          <b>{amount(x, n as number)}</b>
        </section>
      ))}
      <small>
        1 {x.Currency} = INR {(x.FX / 1000000).toFixed(6)} · {x.RateDate}
      </small>
    </article>
  );
}
export function ForeignForm({ x, form, field, s, today }: any) {
  const a = x.Foreign || {};
  const [bands, set] = useState<any[]>(a.Bands || [{ Rate: 0, UpTo: 0 }]);
  const minor = (v: any) => Math.round(Number(v) * 100);
  return form(
    "payroll",
    <>
      {x.ID ? (
        <p>
          {x.Employee} · {x.Month}
        </p>
      ) : (
        <div className="grid">
          {field("Employee", x.Employee || "", s.staff)}
          {field("Month", x.Month || today().slice(0, 7), "month")}
        </div>
      )}
      <p>
        Enter monthly amounts in contract currency. Confirm rates, contribution
        amounts and local requirements before approval.
      </p>
      <div className="grid">
        {field(
          "Country",
          x.Rules?.Country,
          "text",
          "Work country · two letters",
        )}
        {field("Region", x.Rules?.Region)}
        {field("Currency", a.Currency || "USD", currencies)}
        {field("RateDate", a.RateDate || today(), "date", "Exchange rate date")}
        <label>
          INR per currency unit
          <input
            name="FX"
            type="number"
            required
            step="0.000001"
            min="0.000001"
            defaultValue={a.FX ? a.FX / 1000000 : ""}
          />
        </label>
        {field("Reference", a.Reference, "text", "Exchange rate source")}
        {Object.entries({
          Salary: "Contract base",
          Additional: "Additional pay",
          Allowance: "Tax-free allowance",
          EmployeeShare: "Employee contribution",
          Employer: "Employer contribution",
          Other: "Other deduction",
        }).map(([k, n]) => (
          <React.Fragment key={k}>
            {field(
              k,
              (a[k === "EmployeeShare" ? "Employee" : k] || 0) / 100,
              "number",
              n,
            )}
          </React.Fragment>
        ))}
        {field("Divisor", x.Divisor || 30, "number", "Unpaid day divisor")}
      </div>
      <h3>Monthly withholding bands</h3>
      <p>
        Apply each rate to the portion above the previous threshold after the
        allowance. Enter zero for no withholding.
      </p>
      {bands.map((b, i) => (
        <div className="grid" key={i}>
          {i === bands.length - 1 ? (
            <b>Remaining income</b>
          ) : (
            field("limit" + i, b.UpTo / 100, "number", "Up to")
          )}
          {field("rate" + i, b.Rate / 100, "number", "Tax rate %")}
        </div>
      ))}
      <button
        type="button"
        className="soft"
        disabled={bands.length >= 16}
        onClick={() => set([...bands, { Rate: 0, UpTo: 0 }])}
      >
        Add band
      </button>
      {bands.length > 1 && (
        <button
          type="button"
          className="soft"
          onClick={() => set(bands.slice(0, -1))}
        >
          Remove last band
        </button>
      )}
      {field(
        "Review",
        x.Rules?.Review,
        "text",
        "Payroll policy review reference",
      )}
    </>,
    "Save international draft",
    (v: any) => ({
      PayRun: {
        ID: x.ID,
        Employee: x.Employee || v.Employee,
        Month: x.Month || v.Month,
        Divisor: +v.Divisor,
        Rules: { Country: v.Country, Region: v.Region, Review: v.Review },
        Foreign: {
          Currency: v.Currency,
          RateDate: v.RateDate,
          Reference: v.Reference,
          FX: Math.round(+v.FX * 1000000),
          Salary: minor(v.Salary),
          Additional: minor(v.Additional),
          Employee: minor(v.EmployeeShare),
          Employer: minor(v.Employer),
          Other: minor(v.Other),
          Allowance: minor(v.Allowance),
          Bands: bands.map((_, i) => ({
            Rate: minor(v["rate" + i]),
            UpTo: minor(v["limit" + i] || 0),
          })),
        },
      },
    }),
  );
}
export function World({ s, can, form, field, send, today, open, page }: any) {
  const [month, pick] = useState("");
  if (page === "Payroll") {
    const runs = (s.payroll || []).filter((r: any) => r.Foreign);
    return (
      <article>
        <header>
          <h3>International payroll</h3>
          <button onClick={() => open("International draft")}>
            International draft
          </button>
        </header>
        <p>
          Reviewed local pay and deductions with INR accounting equivalents.
          Each currency has its own register amounts.
        </p>
        {!!runs.length && (
          <>
            <button
              className="soft"
              onClick={() =>
                csv("international-payroll", [
                  [
                    "Employee",
                    "Month",
                    "Status",
                    "Country",
                    "Currency",
                    "Gross",
                    "Tax",
                    "Employee contribution",
                    "Employer contribution",
                    "Other",
                    "Net",
                    "FX to INR",
                    "Rate date",
                    "Reference",
                    "Net INR",
                  ],
                  ...runs.map((r: any) => {
                    const x = r.Foreign;
                    return [
                      r.Employee,
                      r.Month,
                      r.Status,
                      r.Rules.Country,
                      x.Currency,
                      (x.Salary + x.Additional - x.Reduction) / 100,
                      x.Tax / 100,
                      x.Employee / 100,
                      x.Employer / 100,
                      x.Other / 100,
                      x.Net / 100,
                      x.FX / 1e6,
                      x.RateDate,
                      x.Reference,
                      (r.Base + r.Bonus - r.Deductions) / 100,
                    ];
                  }),
                ])
              }
            >
              Export international register
            </button>
            {runs.map((r: any) => (
              <details key={r.ID}>
                <summary>
                  {r.Employee} · {r.Month} · {amount(r.Foreign, r.Foreign.Net)}{" "}
                  · {r.Status}
                </summary>
                <ForeignSummary r={r} />
                <p>
                  {r.Foreign.Reference} · {r.Rules.Review}
                </p>
                {r.Status !== "Draft" && (
                  <button
                    onClick={() =>
                      open("International draft", {
                        Employee: r.Employee,
                        Rules: { ...r.Rules, Review: "" },
                        Foreign: {
                          ...r.Foreign,
                          Additional: 0,
                          Reference: "",
                          FX: 0,
                          RateDate: "",
                        },
                      })
                    }
                  >
                    Copy salary and bands
                  </button>
                )}
              </details>
            ))}
          </>
        )}
      </article>
    );
  }
  if (page !== "Attendance") return null;
  const hr = can("People"),
    rows = (s.roster || []).filter(
      (d: any) => !month || d.Start.startsWith(month),
    );
  return (
    <article>
      <header>
        <h3>Shift roster</h3>
        {hr && (
          <button onClick={() => open("Schedule shifts")}>
            Schedule shifts
          </button>
        )}
      </header>
      <small>
        Times use the shift zone. Leave and payroll locks use India dates.
        Actual minutes count only punches within the shift.
      </small>
      <label>
        Roster month
        <input
          type="month"
          value={month}
          onChange={(e) => pick(e.target.value)}
        />
      </label>
      <button
        className="soft"
        onClick={() =>
          csv("roster", [
            [
              "Employee",
              "Start",
              "End",
              "Zone",
              "Location",
              "Status",
              "Planned minutes",
              "Worked minutes",
              "Late minutes",
              "Excess minutes",
            ],
            ...rows.map((d: any) => [
              d.Employee,
              d.Start,
              d.End,
              d.Zone,
              d.Location,
              d.Status,
              d.Planned,
              d.Worked,
              d.Late,
              d.Extra,
            ]),
          ])
        }
      >
        Export roster
      </button>
      {rows.map((d: any) => {
        const act = (Action: string, label: string) => (
          <button
            className="soft"
            onClick={() => send(Action, { Target: d.ID })}
          >
            {label}
          </button>
        );
        return (
          <details key={d.ID}>
            <summary>
              {d.Start.slice(0, 16).replace("T", " ")} · {d.Employee} ·{" "}
              {d.Status}
            </summary>
            <p>
              {d.Start} → {d.End} · {d.Zone} · {d.Location}
            </p>
            <p>
              Planned {d.Planned} min · Break {d.Break} min · Worked {d.Worked}{" "}
              min · Late {d.Late} min · Above plan {d.Extra} min
            </p>
            {d.OfferedTo && <p>Offered to {d.OfferedTo}</p>}
            {d.Reviewer && <small>Reviewed by {d.Reviewer}</small>}
            {d.Employee === s.me &&
              d.Status === "Published" &&
              form(
                "offerDuty",
                field("Email", "", "email", "Covering employee"),
                "Request cover",
                (v: any) => ({ ...v, Target: d.ID }),
              )}
            {d.Status === "Offered" &&
              d.OfferedTo === s.me &&
              act("acceptDuty", "Accept cover")}
            {d.Status === "Awaiting review" &&
              hr &&
              ![d.Employee, d.OfferedTo].includes(s.me) &&
              act("reviewDuty", "Approve cover")}
            {["Offered", "Awaiting review"].includes(d.Status) &&
              act("declineDuty", "Decline cover")}
            {hr &&
              d.Status !== "Cancelled" &&
              act("cancelDuty", "Cancel shift")}
          </details>
        );
      })}
    </article>
  );
}
export function Schedule({ field, form, s }: any) {
  return form(
    "roster",
    <>
      {field("Employee", "", s.leaveStaff)}
      {field("Zone", "Asia/Kolkata", "text", "IANA time zone")}
      {field("Location", "Office")}
      <div className="grid">
        {field("Start", "", "datetime-local", "Starts locally")}
        {field("End", "", "datetime-local", "Ends locally")}
        {field("Break", 0, "number", "Break minutes")}
        {field("Repeat", "Once", ["Once", "Daily", "Weekdays", "Weekly"])}
        {field("Count", 1, "number", "Occurrences · 1 to 90")}
      </div>
    </>,
    "Publish shifts",
    (v: any) => ({ Duty: { ...v, Count: +v.Count, Break: +v.Break } }),
  );
}
