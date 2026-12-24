import React, { useState } from "react";
import { download } from "./field";
const blank = {
  Label: "",
  Source: "Open deals",
  Operation: "Count",
  Threshold: 0,
  Destination: "Sales",
};
function Designer({ form, x, field }: any) {
  const [widgets, set] = useState<any[]>(x.Widgets || [blank]),
    [name, title] = useState(x.Name || ""),
    [error, fail] = useState("");
  function update(i: number, props: any) {
    set(widgets.map((w, j) => (i === j ? { ...w, ...props } : w)));
  }
  return (
    <>
      <label>
        Import a widget manifest
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            try {
              const f = e.target.files?.[0];
              if (!f || f.size > 16000) throw Error();
              const a = JSON.parse(await f.text());
              if (
                typeof a.Name !== "string" ||
                !Array.isArray(a.Widgets) ||
                !a.Widgets.length ||
                a.Widgets.length > 12 ||
                !a.Widgets.every(
                  (w: any) =>
                    w &&
                    ["Label", "Source", "Operation", "Destination"].every(
                      (k) => typeof w[k] === "string",
                    ) &&
                    Number.isSafeInteger(w.Threshold),
                )
              )
                throw Error();
              title(a.Name);
              set(a.Widgets);
              fail("");
            } catch {
              fail("Choose a valid Sathonate widget manifest");
            }
          }}
        />
      </label>
      {error && <aside>{error}</aside>}
      {form(
        "pageDraft",
        <>
          <label>
            Page name
            <input
              value={name}
              onChange={(e) => title(e.target.value)}
              required
            />
          </label>
          {widgets.map((w, i) => (
            <article key={i}>
              <label>
                Button label
                <input
                  value={w.Label}
                  onChange={(e) => update(i, { Label: e.target.value })}
                  required
                />
              </label>
              <div className="grid">
                {Object.entries({
                  Source: [
                    "Open deals",
                    "Won deals",
                    "Unpaid invoices",
                    "Open tasks",
                    "Pending leave",
                  ],
                  Operation: ["Count", "Above threshold"],
                  Destination: ["Sales", "Work", "Invoices", "Attendance"],
                }).map(([k, values]) => (
                  <label key={k}>
                    {k}
                    <select
                      value={w[k]}
                      onChange={(e) => update(i, { [k]: e.target.value })}
                    >
                      {values.map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              {w.Operation === "Above threshold" && (
                <label>
                  Threshold
                  <input
                    type="number"
                    min="0"
                    value={w.Threshold}
                    onChange={(e) => update(i, { Threshold: +e.target.value })}
                  />
                </label>
              )}
              <button
                type="button"
                className="link"
                disabled={i === 0}
                onClick={() => {
                  const a = [...widgets];
                  a.splice(i, 1);
                  a.splice(i - 1, 0, w);
                  set(a);
                }}
              >
                Move up
              </button>{" "}
              <button
                type="button"
                className="link"
                disabled={widgets.length === 1}
                onClick={() => set(widgets.filter((_, j) => j !== i))}
              >
                Remove
              </button>
            </article>
          ))}
          <button
            type="button"
            className="soft"
            disabled={widgets.length >= 12}
            onClick={() => set([...widgets, blank])}
          >
            Add widget
          </button>
        </>,
        "Save draft",
        () => ({ Page: { Name: name, Widgets: widgets } }),
      )}
    </>
  );
}
function Assistant({ s, open }: any) {
  const deals: any[] = (s.deals || []).filter((d: any) => d.Owner === s.me);
  const [id, select] = useState(deals[0]?.ID || ""),
    [answer, set] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const deal = deals.find((d) => d.ID === id);
  if (!deal) return <p>Create your first sales opportunity to start.</p>;
  const calls = (s.calls || []).filter((c: any) => c.DealID === id);
  const times: Record<string, number> = {};
  for (const c of calls)
    if (c.Result !== "No answer") {
      const k = c.At.slice(11, 13);
      times[k] = (times[k] || 0) + 1;
    }
  const best = Object.keys(times).sort((a, b) => times[b] - times[a])[0];
  const median = deals.map((d) => d.Value).sort((a, b) => a - b)[
    Math.floor(deals.length / 2)
  ];
  async function draft(Name: string) {
    set("");
    wait(true);
    fail("");
    try {
      const res = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-ERP": "1" },
        body: JSON.stringify({ Action: "assist", Name, Target: id }),
      });
      if (!res.ok) throw Error(await res.text());
      const result = await res.json();
      if (!result.text) throw Error("Sign in again");
      set(result.text);
    } catch (e: any) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <article>
      <header>
        <h3>Local sales assistant</h3>
        <button disabled={busy} onClick={() => open("Log call", deal)}>
          Log call
        </button>
      </header>
      <label>
        Owned opportunity
        <select
          disabled={busy}
          value={id}
          onChange={(e) => {
            select(e.target.value);
            set("");
            fail("");
          }}
        >
          {deals.map((d) => (
            <option key={d.ID} value={d.ID}>
              {d.Client} · {d.Project}
            </option>
          ))}
        </select>
      </label>
      <p>
        {best
          ? "Most successful contact hour · " +
            best +
            ":00 IST (" +
            times[best] +
            " connections)"
          : "No successful call history"}
        {deals.length >= 3 && median > 0 && deal.Value > 3 * median
          ? " · Value exceeds three times your median. Verify pricing."
          : ""}
      </p>
      {calls.length > 0 && (
        <details>
          <summary>Contact history</summary>
          {calls.map((c: any, i: number) => (
            <p key={i}>
              {c.At} · {c.Result} · {c.Notes}
            </p>
          ))}
        </details>
      )}
      <p>
        Runs locally using client, project, stage, next action and up to six
        recent call notes. Check the draft before use.
      </p>
      <div className="tabs">
        {["Summary", "Email", "Sentiment", "Coaching"].map((k) => (
          <button key={k} disabled={busy} onClick={() => draft(k)}>
            {k}
          </button>
        ))}
      </div>
      {busy && <p>Generating locally…</p>}
      {error && <aside>{error}</aside>}
      {answer && (
        <>
          <textarea
            aria-label="Review draft"
            rows={8}
            value={answer}
            onChange={(e) => set(e.target.value)}
          />
          <button
            onClick={() =>
              navigator.clipboard
                .writeText(answer)
                .catch(() => fail("Select and copy the text manually"))
            }
          >
            Copy reviewed text
          </button>
        </>
      )}
    </article>
  );
}
export function Workspace({
  s,
  page,
  title,
  x,
  can,
  change,
  open,
  send,
  field,
  form,
  visible,
}: any) {
  const [query, search] = useState("");
  if (title === "Design page") return <Designer {...{ x, form, field }} />;
  if (title === "Log call")
    return form(
      "contactLog",
      <>
        {field("Start", "", "datetime-local", "Call time · IST")}
        {field(
          "Name",
          "",
          ["Connected", "No answer", "Follow-up requested"],
          "Outcome",
        )}
        {field("End", "", "text", "Notes")}
      </>,
      "Record call",
      (v: any) => ({ ...v, Target: x.ID }),
    );
  if (page !== "Workspace") return null;
  const permitted = (dest: string) => visible.some(([p]: any) => p === dest);
  const deals: any[] = s.deals || [],
    bills: any[] = s.bills || [],
    work: any[] = s.ops.Work || [],
    leave: any[] = s.leaves || [];
  const values: Record<string, number> = {
    "Open deals": deals.filter((d) => !["Lost", "Won"].includes(d.Stage))
      .length,
    "Won deals": deals.filter((d) => d.Stage === "Won").length,
    "Unpaid invoices": bills.filter((b) => b.Signer && b.Paid < b.Total).length,
    "Open tasks": work.filter((w) => w.Status !== "Done").length,
    "Pending leave": leave.filter((l) => l.Status === "Pending").length,
  };
  const results = [
    ...deals.map((d) => [
      d.Client + " · " + d.Project,
      d.Stage === "Won" ? "Money" : "Sales",
    ]),
    ...bills.map((b) => [b.Number + " · " + b.Client, "Invoices"]),
    ...work.map((w) => [w.Title, "Work"]),
  ]
    .filter(
      ([n, p]) =>
        permitted(p) && n.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .slice(0, 25);
  return (
    <>
      <header>
        <input
          placeholder="Search accessible records"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        {can("Admin") && (
          <button onClick={() => open("Design page")}>+ Design page</button>
        )}
      </header>
      {query && (
        <article>
          {results.length ? (
            results.map(([n, p], i) => (
              <section key={i}>
                {n}
                <button onClick={() => change(p)}>{p} →</button>
              </section>
            ))
          ) : (
            <p>No matching records.</p>
          )}
        </article>
      )}
      {(s.pages || []).map((p: any) => (
        <article key={p.ID}>
          <h3>
            {p.Name} · v{p.Revision} <em>{p.Status}</em>
          </h3>
          <div className="grid stats">
            {p.Widgets.map(
              (w: any, i: number) =>
                permitted(w.Destination) && (
                  <button key={i} onClick={() => change(w.Destination)}>
                    <span>{w.Label}</span>
                    <strong>
                      {w.Operation === "Count"
                        ? values[w.Source]
                        : values[w.Source] > w.Threshold
                          ? "Above limit"
                          : "Within limit"}
                    </strong>
                  </button>
                ),
            )}
          </div>
          {can("Admin") && (
            <section>
              <button className="soft" onClick={() => open("Design page", p)}>
                Revise
              </button>
              <button
                className="soft"
                onClick={() =>
                  download(
                    "widgets.json",
                    JSON.stringify(
                      { Name: p.Name, Widgets: p.Widgets },
                      null,
                      2,
                    ),
                  )
                }
              >
                Export manifest
              </button>
              <button
                onClick={() =>
                  send("pageStatus", {
                    Target: p.ID,
                    Name: p.Status === "Published" ? "Archive" : "Publish",
                  })
                }
              >
                {p.Status === "Published" ? "Archive" : "Publish"}
              </button>
            </section>
          )}
        </article>
      ))}
      {can("Sales") && <Assistant {...{ s, open }} />}
    </>
  );
}
