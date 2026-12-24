import React, { useState } from "react";
import { csv } from "./finance";

export function SignatureDesk({ s, send, can }: any) {
  return (
    <article>
      <h3>Invoice artwork</h3>
      <p>
        Use authorized PNGs only, up to 45 KB each. Recipients can copy images
        from signed invoices. Changes apply to future invoices.
      </p>
      {["Stamp", "Signature"]
        .filter((k) => k === "Signature" || can("Admin"))
        .map((k) => (
          <Artwork
            key={k + (s[k.toLowerCase()] || "").slice(-64) + s.version}
            name={k}
            current={s[k.toLowerCase()]}
            send={send}
          />
        ))}
    </article>
  );
}
function Artwork({ name, current, send }: any) {
  const [data, set] = useState(""),
    [error, fail] = useState("");
  return (
    <details>
      <summary>
        {name === "Stamp" ? "Company stamp" : "My signature"} ·{" "}
        {current ? "Configured" : "Missing"}
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          send("seal", { Password: f.get("Password"), Name: name, End: data });
        }}
      >
        <input
          aria-label={name + " PNG"}
          type="file"
          accept="image/png"
          onChange={(e) => {
            const f = e.target.files?.[0];
            set("");
            fail("");
            if (!f) return;
            if (f.size > 45000 || f.type !== "image/png") {
              fail("Choose a PNG under 45 KB");
              return;
            }
            const reader = new FileReader();
            reader.onload = () => set(String(reader.result).split(",")[1]);
            reader.readAsDataURL(f);
          }}
        />
        {error && <p>{error}</p>}
        {(data || current) && (
          <img
            className="artPreview"
            src={"data:image/png;base64," + (data || current)}
            alt={name + " preview"}
          />
        )}
        <label>
          Confirm password
          <input
            name="Password"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        <button disabled={!data}>Save {name.toLowerCase()}</button>
        {current && (
          <button
            type="button"
            className="soft"
            onClick={(e) => {
              if (confirm("Remove for future invoices?"))
                send("seal", {
                  Name: name,
                  Password: new FormData(e.currentTarget.form!).get("Password"),
                  End: "",
                });
            }}
          >
            Remove {name.toLowerCase()}
          </button>
        )}
      </form>
    </details>
  );
}
export function LeadDesk({ s, send, own, money }: any) {
  const [raw, set] = useState(""),
    [preview, show] = useState<any[]>([]),
    [error, fail] = useState("");
  const cols = ["Client", "Project", "Contact", "Source", "Value INR"];
  function update(t: string) {
    set(t);
    show([]);
    fail("");
  }
  return (
    <article>
      <details>
        <summary>Import or export leads</summary>
        <p>
          Use the template columns in order. Each client and project pair must
          be unique. Imported leads belong to you.
        </p>
        <button className="soft" onClick={() => csv("template", [cols])}>
          CSV template
        </button>{" "}
        <button
          className="soft"
          onClick={() =>
            csv("opportunities", [
              cols,
              ...own.map((d: any) => [
                d.Client,
                d.Project,
                d.Contact,
                d.Source,
                d.Value / 100,
              ]),
            ])
          }
        >
          Export opportunities
        </button>
        <label>
          CSV file
          <input
            type="file"
            accept=".csv"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) update(await f.text());
            }}
          />
        </label>
        <label>
          Lead rows
          <textarea
            value={raw}
            onChange={(e) => update(e.target.value)}
            rows={4}
          />
        </label>
        <button
          disabled={!raw}
          onClick={async () => {
            const r = await fetch("/api", {
              method: "POST",
              headers: { "Content-Type": "application/json", "X-ERP": "1" },
              body: JSON.stringify({ Action: "leadPreview", Name: raw }),
            });
            if (!r.ok) {
              fail(await r.text());
              return;
            }
            const rows = await r.json();
            if (Array.isArray(rows)) show(rows);
          }}
        >
          Preview leads
        </button>
        {error && <p role="alert">{error}</p>}
        {preview.map((x, i) => (
          <section key={i}>
            {x.Client} · {x.Project}
            <small>
              {x.Contact} · {x.Source}
            </small>
            {money(x.Value)}
          </section>
        ))}
        {!!preview.length && (
          <button onClick={() => send("leadImport", { Name: raw })}>
            Import {preview.length} leads
          </button>
        )}
      </details>
      <details>
        <summary>Conversion by source</summary>
        {Array.from(
          new Set<string>(own.map((d: any) => d.Source || "Unspecified")),
        ).map((k) => {
          const a = own.filter((d: any) => (d.Source || "Unspecified") === k),
            w = a.filter((d: any) => d.Stage === "Won");
          return (
            <section key={k}>
              {k}
              <small>
                {w.length} won of {a.length} ·{" "}
                {Math.round((w.length * 100) / a.length)}%
              </small>
              {money(w.reduce((n: number, d: any) => n + d.Value, 0))}
            </section>
          );
        })}
      </details>
    </article>
  );
}
export function Collections({ s, bills, money, today, date }: any) {
  const signed = bills.filter((b: any) => b.Signed);
  const rows = signed
    .filter((b: any) => b.Total > b.Paid)
    .map((b: any) => [
      b.Client,
      b.Number,
      b.Due,
      Math.max(0, (Date.parse(today()) - Date.parse(b.Due)) / 86400000),
      (b.Total - b.Paid) / 100,
    ]);
  return (
    <article>
      <details>
        <summary>
          Receivables aging ·{" "}
          {money(
            rows.reduce((n: number, x: any) => n + Math.round(x[4] * 100), 0),
          )}
        </summary>
        {rows.map((x: any, i: number) => (
          <section key={i}>
            {x[0]} · {x[1]}
            <small>
              Due {x[2]} · {x[3]} days overdue
            </small>
            {money(Math.round(x[4] * 100))}
          </section>
        ))}
        <button
          onClick={() =>
            csv("receivables", [
              ["Client", "Invoice", "Due", "Days overdue", "Outstanding INR"],
              ...rows,
            ])
          }
        >
          Export aging
        </button>
      </details>
      <details>
        <summary>Payment history</summary>
        <p>Individual receipts recorded since local edition 4</p>
        {s.receipts?.map((r: any, i: number) => (
          <section key={i}>
            {signed.find((b: any) => b.ID === r.BillID)?.Number}
            <small>
              {date(r.When)} · {r.By}
            </small>
            {money(r.Amount)}
          </section>
        ))}
      </details>
    </article>
  );
}
export function Timeline({ s, won, x, date }: any) {
  const log = (s.changes || []).filter((c: any) =>
    won.some((d: any) => (d.AccountID || d.ID) === x && d.ID === c.DealID),
  );
  return log.length ? (
    <details>
      <summary>Stage history</summary>
      {log.map((c: any, i: number) => (
        <section key={i}>
          {won.find((d: any) => d.ID === c.DealID)?.Project}
          <small>{date(c.When)}</small>
          {c.Stage}
        </section>
      ))}
    </details>
  ) : null;
}
