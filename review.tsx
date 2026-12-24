import React from "react";
export function Corrections({ s, can, send, form, field, date }: any) {
  return (
    <article>
      <details>
        <summary>Report a missed shift</summary>
        {form(
          "missingShift",
          <>
            {field("Start", "", "datetime-local", "Start · IST")}
            {field("End", "", "datetime-local", "End · IST")}
            {field("Name", "", "text", "Reason")}
          </>,
          "Submit missed shift",
        )}
      </details>
      {s.corrections?.map((r: any) => (
        <section key={r.ID}>
          <div>
            {r.Employee} · {r.Reason}
            <small>
              {date(r.Start)} – {date(r.End)}
            </small>
          </div>
          {r.Status}
          {r.Employee !== s.me && can("People") && r.Status === "Pending" && (
            <>
              <button
                onClick={() =>
                  send("reviewShift", { Name: "Approved", Target: r.ID })
                }
              >
                Approve shift
              </button>
              <button
                className="soft"
                onClick={() =>
                  send("reviewShift", { Name: "Rejected", Target: r.ID })
                }
              >
                Reject shift
              </button>
            </>
          )}
        </section>
      ))}
    </article>
  );
}
export function Assignment({ s, send }: any) {
  return (
    <article>
      <details>
        <summary>Transfer sales ownership</summary>
        <p>
          Transfers the opportunity and access to its quotes, calls and
          follow-ups.
        </p>
        {s.assignable?.map((d: any) => (
          <section key={d.ID}>
            <div>
              {d.Client} · {d.Project}
              <small>{d.Owner}</small>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send("reassign", {
                  Target: d.ID,
                  Email: new FormData(e.currentTarget).get("Email"),
                });
              }}
            >
              <select
                name="Email"
                aria-label={"New owner of " + d.Project}
                required
                defaultValue=""
              >
                <option value="">Choose salesperson</option>
                {s.salesTeam
                  ?.filter((k: string) => k !== d.Owner)
                  .map((k: string) => (
                    <option key={k}>{k}</option>
                  ))}
              </select>
              <button>Transfer</button>
            </form>
          </section>
        ))}
      </details>
    </article>
  );
}
export function Renewals({ s, won, send, today, can }: any) {
  const projects = won.filter(
    (d: any) => can("Delivery") || (can("Sales") && d.Owner === s.me),
  );
  if (!projects.length) return null;
  const records = s.renewals || [];
  const upcoming = records.filter(
    (r: any) => Date.parse(r.Date) - Date.parse(today()) <= 30 * 86400000,
  );
  return (
    <article>
      <details>
        <summary>
          Service renewals · {upcoming.length} overdue or due within 30 days
        </summary>
        {projects.map((d: any) => {
          const r = records.find((a: any) => a.DealID === d.ID);
          return (
            <section key={d.ID}>
              <div>
                {d.Client} · {d.Project}
                <small>
                  {r?.Date || "No renewal scheduled"} {r?.Notes}
                </small>
                {r && upcoming.includes(r) && (
                  <em>{r.Date < today() ? "Overdue" : "Due soon"}</em>
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send("renewal", {
                    Target: d.ID,
                    ...Object.fromEntries(new FormData(e.currentTarget)),
                  });
                }}
              >
                <label>
                  Renewal date
                  <input
                    type="date"
                    name="Start"
                    defaultValue={r?.Date}
                    required
                  />
                </label>
                <label>
                  Service notes
                  <input name="Name" defaultValue={r?.Notes} />
                </label>
                <button>Save renewal</button>
              </form>
            </section>
          );
        })}
      </details>
    </article>
  );
}

export function AccountTotals({ won, bills, x, money, today }: any) {
  const projects = won.filter((d: any) => (d.AccountID || d.ID) === x),
    docs = bills.filter(
      (b: any) => b.Signer && projects.some((d: any) => d.ID === b.DealID),
    );
  const value = projects.reduce((a: number, d: any) => a + d.Value, 0),
    billed = docs.reduce((a: number, b: any) => a + b.Total, 0),
    paid = docs.reduce((a: number, b: any) => a + b.Paid, 0);
  return (
    <article>
      <h3>Account summary</h3>
      {[
        ["Contract", value],
        ["Invoiced including tax", billed],
        ["Collected", paid],
        ["Outstanding", billed - paid],
        [
          "Overdue",
          docs
            .filter((b: any) => b.Due < today())
            .reduce((a: number, b: any) => a + b.Total - b.Paid, 0),
        ],
      ].map(([k, v]) => (
        <section key={k}>
          {k}
          <strong>{money(v)}</strong>
        </section>
      ))}
    </article>
  );
}
