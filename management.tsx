import React, { useState } from "react";
export function Management({ s, money, card, row }: any) {
  const [rate, setRate] = useState(""),
    [capacity, plan] = useState("160");
  return (
    <>
      <article>
        <h3>Planning assumptions</h3>
        <div className="grid">
          <label>
            Blended project cost per hour (₹)
            <input
              type="number"
              min={0}
              value={rate}
              onChange={(e) => setRate(e.target.value)}
            />
          </label>
          <label>
            Available hours per employee each month
            <input
              type="number"
              min={1}
              value={capacity}
              onChange={(e) => plan(e.target.value)}
            />
          </label>
        </div>
      </article>
      {card(
        "Weighted pipeline · all teams",
        Object.keys(s.forecast || {}).sort(),
        (m: string) =>
          row(
            m,
            "Lead 10% · Qualified 30% · Proposal 60% · Negotiation 80%",
            money(s.forecast[m]),
          ),
      )}
      {card(
        "Project contribution · before overhead",
        s.projects || [],
        (r: any) =>
          row(
            r.Client + " · " + r.Project,
            money(r.Revenue) +
              " before GST · " +
              (r.Minutes / 60).toFixed(1) +
              " approved hours",
            rate && +rate >= 0
              ? money(
                  r.Revenue - Math.round((r.Minutes * Number(rate) * 100) / 60),
                )
              : "Enter an hourly cost",
          ),
      )}
      {card(
        "Workforce and capacity",
        Object.keys(s.workforce || {})
          .sort()
          .reverse(),
        (m: string) => {
          const a = s.workforce[m];
          return row(
            m + " · " + a.Closing + " active",
            a.Opening
              ? Math.round((100 * a.Retained) / a.Opening) +
                  "% retained since month start"
              : "No opening cohort",
            a.Attendance
              ? Math.round((100 * a.Approved) / a.Attendance) +
                  "% logged vs attendance"
              : "No completed shifts",
            +capacity > 0
              ? (a.Closing * Number(capacity) - a.Approved / 60).toFixed(1) +
                  " h remaining"
              : "",
          );
        },
      )}
      <small>
        Headcount uses account activation history from this release. Capacity
        uses approved work hours and the selected monthly assumption. Only
        months with activity appear.
      </small>
    </>
  );
}
