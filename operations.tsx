import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
type Line = { Description: string; Qty: number; Rate: number };
const currency = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    n / 100,
  );
const day = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
    new Date(),
  );
const choices = (deals: any[]) =>
  deals.map((d) => (
    <option key={d.ID} value={d.ID}>
      {d.Client} · {d.Project}
    </option>
  ));
const minutes = (n: number) => Math.floor(n / 60) + "h " + (n % 60) + "m";
export function Operations({ s, page, send, open, search }: any) {
  const [scope, setScope] = useState("All");
  const quotes: any[] = s.ops.Quotes || [],
    work: any[] = s.ops.Work || [],
    hours: any[] = s.ops.Hours || [],
    deals: any[] = s.deals || [];
  const live = deals.filter(
    (d) => d.Owner === s.me && !["Won", "Lost"].includes(d.Stage),
  );
  const delivery = deals.filter((d) => d.Stage === "Won");
  const deal = (id: string) => deals.find((d) => d.ID === id);
  const matches = (x: any) =>
    JSON.stringify(x).toLowerCase().includes(search.toLowerCase());
  if (page === "Quotes")
    return (
      <>
        <header>
          <p>
            Save a revision to replace an open quote. Acceptance converts the
            deal.
          </p>
          <button disabled={!live.length} onClick={() => open("New quote")}>
            + New quote
          </button>
        </header>
        {!live.length && (
          <p>Create an open deal in Sales to prepare a quote.</p>
        )}
        {[...quotes]
          .reverse()
          .filter(matches)
          .map((q) => (
            <article key={q.ID}>
              <section>
                <div>
                  <strong>
                    {q.Client} · {q.Project}
                  </strong>
                  <small>
                    Revision {q.Revision} · Valid through {q.Expires}
                  </small>
                </div>
                <em>
                  {q.Status === "Open" && q.Expires < day()
                    ? "Expired"
                    : q.Status}
                </em>
                <b>{currency(q.Total)}</b>
                <button onClick={() => open("Quotation", q)}>View →</button>
              </section>
              {live.some((d) => d.ID === q.DealID) && q.Status === "Open" && (
                <>
                  <button className="soft" onClick={() => open("New quote", q)}>
                    Revise
                  </button>{" "}
                  <button
                    className="soft"
                    onClick={() =>
                      send("decline", { Target: q.DealID, Quote: { ID: q.ID } })
                    }
                  >
                    Decline
                  </button>{" "}
                  {q.Expires >= day() && (
                    <button onClick={() => open("Record acceptance", q)}>
                      Record acceptance
                    </button>
                  )}
                </>
              )}
            </article>
          ))}
      </>
    );
  if (page === "Forecast") {
    const weights: Record<string, number> = {
      Lead: 10,
      Qualified: 30,
      Proposal: 60,
      Negotiation: 80,
    };
    const list = deals.filter((d) => d.Owner === s.me && matches(d));
    const sum = (a: any[]) => a.reduce((v, d) => v + d.Value, 0);
    const active = list.filter((d) => weights[d.Stage]);
    const weighted = (a: any[]) =>
      a.reduce((v, d) => v + Math.round((d.Value * weights[d.Stage]) / 100), 0);
    const won = list.filter((d) => d.Stage === "Won"),
      closed = list.filter((d) => ["Won", "Lost"].includes(d.Stage));
    return (
      <>
        <div className="grid">
          {[
            ["Open value", currency(sum(active))],
            ["Weighted forecast", currency(weighted(active))],
            ["Won value", currency(sum(won))],
            [
              "Win rate",
              closed.length
                ? Math.round((100 * won.length) / closed.length) + "%"
                : "—",
            ],
          ].map(([k, v]) => (
            <article key={k}>
              <small>{k}</small>
              <h2>{v}</h2>
            </article>
          ))}
        </div>
        <article>
          <h3>Expected close · weighted by stage</h3>
          {[
            ...new Set(
              active.map((d) => d.CloseDate?.slice(0, 7) || "Unscheduled"),
            ),
          ]
            .sort()
            .map((m) => {
              const items = active.filter(
                (d) => (d.CloseDate?.slice(0, 7) || "Unscheduled") === m,
              );
              return (
                <section key={m}>
                  <div>
                    {m}
                    <small>{items.length} open deals</small>
                  </div>
                  {currency(weighted(items))}
                </section>
              );
            })}
          <p>Lead 10% · Qualified 30% · Proposal 60% · Negotiation 80%</p>
        </article>
        <article>
          <h3>Source performance</h3>
          {[...new Set(list.map((d) => d.Source || "Unspecified"))].map((m) => {
            const a = list.filter((d) => (d.Source || "Unspecified") === m),
              w = a.filter((d) => d.Stage === "Won");
            return (
              <section key={m}>
                <div>
                  {m}
                  <small>
                    {w.length} won of {a.length} deals
                  </small>
                </div>
                {currency(sum(w))}
              </section>
            );
          })}
        </article>
      </>
    );
  }
  const overdue = (w: any) => w.Status !== "Done" && w.Due < day();
  const filtered = work
    .filter(
      (w) =>
        matches([w, deal(w.DealID)]) &&
        (scope === "All" ||
          scope === w.Kind ||
          scope === w.Status ||
          (scope === "Overdue" && overdue(w))),
    )
    .sort(
      (a, b) =>
        Number(a.Status === "Done") - Number(b.Status === "Done") ||
        a.Due.localeCompare(b.Due),
    );
  return (
    <>
      <header>
        <select
          aria-label="Filter work"
          value={scope}
          onChange={(e) => setScope(e.target.value)}
        >
          {[
            "All",
            "Overdue",
            "Open",
            "Blocked",
            "In progress",
            "Done",
            "Follow-up",
            "Task",
            "Milestone",
            "Ticket",
          ].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        {s.permissions.includes("Sales") && live.length > 0 && (
          <button onClick={() => open("Follow-up")}>+ Follow-up</button>
        )}
        {s.permissions.includes("Delivery") && delivery.length > 0 && (
          <button onClick={() => open("Project work")}>+ Task or ticket</button>
        )}
      </header>
      <article>
        <h3>
          {filtered.length} items · {filtered.filter(overdue).length} overdue
        </h3>
        {!filtered.length && (
          <p>
            Follow-ups belong to active deals. Winning a deal creates a kickoff
            milestone for Delivery.
          </p>
        )}
        {filtered.map((w) => {
          const d = deal(w.DealID),
            logs = hours.filter((h) => h.WorkID === w.ID);
          return (
            <section key={w.ID}>
              <div>
                <small>
                  {d.Client} / {d.Project} · {w.Kind}
                </small>
                <strong>{w.Title}</strong>
                <small className={overdue(w) ? "late" : ""}>
                  {w.Priority} · {overdue(w) ? "Overdue" : "Due"} {w.Due} ·{" "}
                  {minutes(logs.reduce((a, h) => a + h.Minutes, 0))}
                </small>
                {w.Resolution && <p>{w.Resolution}</p>}
                {logs.length > 0 && (
                  <details>
                    <summary>Time entries</summary>
                    {logs.map((h, i) => (
                      <p key={i}>
                        {h.Date} · {h.Employee} · {minutes(h.Minutes)} —{" "}
                        {h.Notes}
                      </p>
                    ))}
                  </details>
                )}
              </div>
              <button className="soft" onClick={() => open("Log time", w)}>
                Log time
              </button>
              <button onClick={() => open("Work status", w)}>
                {w.Status} →
              </button>
            </section>
          );
        })}
      </article>
    </>
  );
}
export function QuoteEditor({ deals, x, send, busy }: any) {
  const [lines, set] = useState<Line[]>(
    x.Lines || [{ Description: "", Qty: 1, Rate: 0 }],
  );
  const [keys, setKeys] = useState<string[]>(() =>
    lines.map((_, i) => String(i)),
  );
  const total = lines.reduce((a, l) => a + l.Qty * l.Rate, 0);
  const update = (i: number, p: Partial<Line>) =>
    set(lines.map((l, j) => (i === j ? { ...l, ...p } : l)));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const v = Object.fromEntries(new FormData(e.currentTarget));
        send("quote", {
          Target: v.target,
          Quote: { Lines: lines, Expires: v.expires, Terms: v.terms },
        });
      }}
    >
      <label>
        Opportunity
        <select required name="target">
          {choices(deals.filter((d: any) => !x.DealID || x.DealID === d.ID))}
        </select>
      </label>
      <label>
        Valid through
        <input
          required
          type="date"
          name="expires"
          min={day()}
          defaultValue={x.Expires}
        />
      </label>
      {lines.map((l, i) => (
        <div key={keys[i]} className="quoteLine">
          <label>
            Service
            <input
              required
              value={l.Description}
              onChange={(e) => update(i, { Description: e.target.value })}
            />
          </label>
          <label>
            Qty
            <input
              required
              type="number"
              min="1"
              defaultValue={l.Qty}
              key={l.Description + "qty" + i}
              onChange={(e) => update(i, { Qty: +e.target.value })}
            />
          </label>
          <label>
            Rate ₹
            <input
              required
              type="number"
              min=".01"
              step=".01"
              defaultValue={l.Rate / 100}
              key={l.Description + "rate" + i}
              onChange={(e) =>
                update(i, { Rate: Math.round(+e.target.value * 100) })
              }
            />
          </label>
          <button
            type="button"
            aria-label="Remove item"
            disabled={lines.length === 1}
            onClick={() => {
              setKeys(keys.filter((_, j) => j !== i));
              set(lines.filter((_, j) => j !== i));
            }}
          >
            <Trash2 size={15} />
          </button>
        </div>
      ))}
      <header>
        <button
          className="soft"
          type="button"
          onClick={() => {
            setKeys([...keys, crypto.randomUUID()]);
            set([...lines, { Description: "", Qty: 1, Rate: 0 }]);
          }}
        >
          <Plus size={14} /> Add line
        </button>
        <strong>{currency(total)}</strong>
      </header>
      <label>
        Terms
        <input name="terms" defaultValue={x.Terms} />
      </label>
      <small>Saving updates the deal value and moves it to Proposal.</small>
      <button disabled={busy}>Save quote</button>
    </form>
  );
}
export function WorkForms({ title, x, form, field, s, send, busy }: any) {
  const deals: any[] = s.deals || [],
    live = deals.filter(
      (d) => d.Owner === s.me && !["Won", "Lost"].includes(d.Stage),
    );
  switch (title) {
    case "New quote":
      return <QuoteEditor {...{ deals: live, x, send, busy }} />;
    case "Quotation":
      return (
        <>
          <img className="wordmark" src="/wordmark.png" alt="Sathonate" />
          <h3>
            Quotation · Revision {x.Revision} · {x.Status}
          </h3>
          <h2>{x.Client}</h2>
          {x.Contact}
          <p>
            {x.Project} · Valid through {x.Expires}
          </p>
          {x.Lines.map((l: Line, i: number) => (
            <section key={i}>
              <div>
                {l.Description}
                <small>
                  {l.Qty} × {currency(l.Rate)}
                </small>
              </div>
              {currency(l.Qty * l.Rate)}
            </section>
          ))}
          <h2>Total {currency(x.Total)}</h2>
          <p>{x.Terms}</p>
          {x.Evidence && <p>Acceptance reference · {x.Evidence}</p>}
          <button className="controls" onClick={() => window.print()}>
            Print / Save PDF
          </button>
        </>
      );
    case "Record acceptance":
      return form(
        "accept",
        <>
          <p>
            {x.Client} · {currency(x.Total)} · Revision {x.Revision}
          </p>
          {field("Evidence", "", "text", "Approval reference")}
        </>,
        "Convert to client",
        (v: any) => ({ Target: x.DealID, Quote: { ID: x.ID, ...v } }),
      );
    case "Follow-up":
    case "Project work":
      return form(
        "work",
        <>
          <label>
            Project
            <select name="target">
              {choices(
                title === "Follow-up"
                  ? live
                  : deals.filter((d) => d.Stage === "Won"),
              )}
            </select>
          </label>
          {field(
            "Kind",
            "",
            title === "Follow-up"
              ? ["Follow-up"]
              : ["Task", "Milestone", "Ticket"],
          )}
          {field("Title")}
          {field("Priority", "Normal", ["Normal", "High", "Urgent"])}
          {field("Due", day(), "date")}
        </>,
        "Create",
        ({ target, ...v }: any) => ({ Target: target, Item: v }),
      );
    case "Log time":
      return form(
        "hours",
        <>
          {field("Date", day(), "date")}
          {field("Minutes", 30, "number")}
          {field("Notes")}
        </>,
        "Save entry",
        (v: any) => ({ Target: x.ID, Entry: { ...v, Minutes: +v.Minutes } }),
      );
    case "Work status":
      return form(
        "status",
        <>
          <p>{x.Title}</p>
          {field(
            "Name",
            x.Status,
            ["Open", "In progress", "Blocked", "Done"],
            "Status",
          )}
          {field(
            "Resolution",
            x.Resolution,
            "text",
            "Notes or ticket resolution",
            true,
          )}
        </>,
        "Update",
        (v: any) => ({
          Target: x.ID,
          Name: v.Name,
          Item: { Resolution: v.Resolution },
        }),
      );
    default:
      return null;
  }
}
