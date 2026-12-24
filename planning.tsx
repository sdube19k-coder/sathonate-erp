import React from "react";
export function Planning({
  s,
  page,
  field,
  form,
  send,
  can,
  money,
  today,
  cents,
}: any) {
  const own = (s.deals || []).filter((d: any) => d.Owner === s.me),
    work = s.ops?.Work || [],
    month = s.calendarMonth || today().slice(0, 7);
  if (page === "Overview") {
    const events = [
      ...work
        .filter((w: any) => w.Status !== "Done")
        .map((w: any) => [w.Due, w.Title]),
      ...own
        .filter((d: any) => !["Won", "Lost"].includes(d.Stage))
        .map((d: any) => [d.CloseDate, d.Project + " · expected close"]),
      ...(s.checklist || [])
        .filter((c: any) => c.Employee === s.me && !c.Completed)
        .map((c: any) => [c.Due, c.Title]),
      ...(s.roster || [])
        .filter((d: any) => d.Employee === s.me && d.Status !== "Cancelled")
        .map((d: any) => [
          d.Start.slice(0, 10),
          d.Start.slice(11, 16) + " " + d.Zone + " · " + d.Location,
        ]),
    ]
      .filter(([d]) => d?.startsWith(month))
      .sort();
    return (
      <details>
        <summary>
          My calendar · {month} · {events.length} events
        </summary>
        <article>
          {form(
            "calendar",
            field("Start", month, "month", "Calendar month"),
            "Save calendar month",
          )}
          {events.map(([d, t], i) => (
            <section key={i}>
              {d}
              <b>{t}</b>
            </section>
          ))}
        </article>
      </details>
    );
  }
  if (page === "Sales" && own.length)
    return (
      <article>
        <details>
          <summary>Account contacts</summary>
          {form(
            "addContact",
            <>
              <label>
                Opportunity
                <select name="Target">
                  {own.map((d: any) => (
                    <option value={d.ID} key={d.ID}>
                      {d.Client} · {d.Project}
                    </option>
                  ))}
                </select>
              </label>
              {field("Name", "", "text", "Contact name")}
              {field("Email", "", "email", "Contact email")}
              {field("Team", "", "text", "Position", true)}
            </>,
            "Add contact",
          )}
          {s.contacts?.map((c: any) => (
            <section key={c.ID}>
              <div>
                {
                  own.find((d: any) => (d.AccountID || d.ID) === c.Account)
                    ?.Client
                }{" "}
                · {c.Name}
                <small>
                  {c.Position} · {c.Email}
                </small>
              </div>
              {c.Suppressed ? (
                "Do not contact"
              ) : (
                <button
                  onClick={() =>
                    send("suppressContact", {
                      Target: own.find(
                        (d: any) => (d.AccountID || d.ID) === c.Account,
                      ).ID,
                      End: c.ID,
                    })
                  }
                >
                  Mark do not contact
                </button>
              )}
            </section>
          ))}
        </details>
      </article>
    );
  if (page === "Access")
    return (
      <article>
        <details>
          <summary>Monthly sales targets</summary>
          {form(
            "goal",
            <>
              {field("Email", "", s.salesTeam || [], "Salesperson")}
              {field("Start", today().slice(0, 7), "month", "Target month")}
              {field("Amount", "", "number", "Target INR")}
            </>,
            "Save target",
            (v: any) => ({ ...v, Amount: cents(v.Amount) }),
          )}
          {Object.entries(s.goals || {}).map(([k, v]: any) =>
            Object.entries(v).map(([m, n]) => (
              <section key={k + m}>
                {k} · {m}
                <b>{money(n)}</b>
              </section>
            )),
          )}
        </details>
      </article>
    );
  if (page === "Forecast" && s.myGoals)
    return (
      <article>
        <h3>Quota by expected close month</h3>
        {Object.entries(s.myGoals)
          .sort()
          .map(([m, n]: any) => {
            const total = own
              .filter(
                (d: any) => d.Stage === "Won" && d.CloseDate?.startsWith(m),
              )
              .reduce((v: number, d: any) => v + d.Value, 0);
            return (
              <section key={m}>
                {m}
                <progress max={n} value={total} />
                {money(total)} of {money(n)}
              </section>
            );
          })}
      </article>
    );
  if (page === "Employee hub")
    return (
      <article>
        <details>
          <summary>Onboarding and exit checklist</summary>
          {can("People") &&
            form(
              "checkItem",
              <>
                {field("Email", "", s.leaveStaff, "Assigned employee")}
                {field(
                  "Start",
                  "Onboarding",
                  ["Onboarding", "Exit"],
                  "Checklist",
                )}
                {field("Name", "", "text", "Checklist task")}
                {field("End", today(), "date", "Due date")}
              </>,
              "Assign checklist task",
            )}
          {s.checklist?.map((c: any) => (
            <section key={c.ID}>
              <div>
                {c.Kind} · {c.Title}
                <small>
                  {c.Employee} · {c.Due}
                </small>
              </div>
              {c.Reviewer ? (
                "Verified by " + c.Reviewer
              ) : c.Completed ? (
                can("People") && c.Employee !== s.me ? (
                  <button onClick={() => send("checkReview", { Target: c.ID })}>
                    Verify completion
                  </button>
                ) : (
                  "Awaiting review"
                )
              ) : c.Employee === s.me ? (
                <button onClick={() => send("checkDone", { Target: c.ID })}>
                  Complete task
                </button>
              ) : (
                "Assigned"
              )}
            </section>
          ))}
        </details>
      </article>
    );
  if (page === "Work" && can("Delivery"))
    return (
      <article>
        <details>
          <summary>Project dependencies</summary>
          {work
            .filter((w: any) => w.Kind !== "Follow-up" && w.Status !== "Done")
            .map((w: any) => (
              <section key={w.ID}>
                <div>
                  {w.Title}
                  <small>
                    {w.Due} · {w.Status}
                  </small>
                </div>
                <select
                  aria-label={"Prerequisite for " + w.Title}
                  value={s.dependencies[w.ID] || ""}
                  onChange={(e) =>
                    send("dependency", { Target: w.ID, Name: e.target.value })
                  }
                >
                  <option value="">No prerequisite</option>
                  {work
                    .filter(
                      (x: any) =>
                        x.ID !== w.ID &&
                        x.DealID === w.DealID &&
                        x.Kind !== "Follow-up",
                    )
                    .map((x: any) => (
                      <option key={x.ID} value={x.ID}>
                        {x.Title}
                      </option>
                    ))}
                </select>
              </section>
            ))}
        </details>
      </article>
    );
  return null;
}
