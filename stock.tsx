import React, { useState } from "react";
export function Stock({
  s,
  page,
  title,
  x,
  form,
  field,
  open,
  send,
  card,
  row,
  can,
  money,
  cents,
  today,
}: any) {
  const [scan, lookup] = useState("");
  if (page === "Sales") {
    const deals = (s.deals || []).filter(
      (d: any) => d.Owner === s.me && !["Won", "Lost"].includes(d.Stage),
    );
    const flags = deals
      .map((d: any) => {
        const a: string[] = [];
        if (d.CloseDate && d.CloseDate < today()) a.push("Past expected close");
        if (
          !d.Next &&
          !s.ops.Work?.some(
            (w: any) => w.DealID === d.ID && w.Status !== "Done",
          )
        )
          a.push("Schedule follow-up");
        if (!d.Contact) a.push("Add billing contact");
        if (
          deals.some(
            (v: any) =>
              d.ID !== v.ID &&
              d.Client.trim().toLowerCase() === v.Client.trim().toLowerCase() &&
              d.Project.trim().toLowerCase() === v.Project.trim().toLowerCase(),
          )
        )
          a.push("Check for duplicate");
        return { d, a };
      })
      .filter((x: any) => x.a.length);
    return flags.length ? (
      <details>
        <summary>Sales reminders · {flags.length} opportunities</summary>
        {flags.map(({ d, a }: any) => (
          <section key={d.ID}>
            <div>
              {d.Client} · {d.Project}
              <small>{a.join(" · ")}</small>
            </div>
            <button onClick={() => open("Deal", d)}>Review</button>
          </section>
        ))}
      </details>
    ) : null;
  }
  const orders: any[] = s.stock?.Orders || [],
    moves: any[] = s.stock?.Movements || [];
  if (title === "Request purchase")
    return form(
      "purchase",
      <>
        {field("SKU")}
        {field("Description")}
        {field("Vendor")}
        {field("Location", "", "text", "Receiving warehouse")}
        {field("Quantity", 1, "number")}
        {field("UnitPrice", "", "number", "Gross unit cost (₹)")}
        {field("Reorder", 0, "number", "Reorder threshold")}
      </>,
      "Submit request",
      (v: any) => ({
        Purchase: {
          ...v,
          Quantity: +v.Quantity,
          Reorder: +v.Reorder,
          UnitPrice: cents(v.UnitPrice),
        },
      }),
    );
  if (title === "Receive order" || title === "Transfer") {
    const transfer = title === "Transfer";
    return form(
      transfer ? "transfer" : "receive",
      <>
        <h3>
          {x.SKU} · {x.Quantity} units
        </h3>
        {transfer ? (
          <>
            {field("To", "", "text", "Destination warehouse")}
            {field("Quantity", 1, "number")}
          </>
        ) : (
          <>
            {field("Lot", "", "text", "Lot or serial number")}
            {field(
              "Received",
              x.Quantity - (x.Received || 0),
              "number",
              "Units received",
            )}
          </>
        )}
        {field("Reference", "", "text", "Unique movement reference")}
      </>,
      transfer ? "Record transfer" : "Confirm receipt",
      (v: any) => ({
        Target: x.ID,
        Amount: +v.Received || 0,
        Movement: {
          SKU: x.SKU,
          Lot: x.Lot,
          From: x.Location,
          ...v,
          Quantity: +v.Quantity || 0,
        },
      }),
    );
  }
  if (title === "Match vendor bill")
    return form(
      "linkBill",
      <label>
        Bill
        <select required name="Name">
          <option value="">Select matching bill</option>
          {(s.finance.Vendors || [])
            .filter(
              (v: any) =>
                v.Vendor.toLowerCase() === x.Vendor.toLowerCase() &&
                v.Amount === x.Quantity * x.UnitPrice,
            )
            .map((v: any) => (
              <option key={v.ID} value={v.ID}>
                {v.Reference} · {money(v.Amount)}
              </option>
            ))}
        </select>
      </label>,
      "Link bill",
      (v: any) => ({ ...v, Target: x.ID }),
    );
  if (page !== "Stores") return null;
  const stock = new Map<string, any>();
  for (const m of moves)
    for (const l of [m.From, m.To])
      if (l) {
        const key = JSON.stringify([m.SKU, m.Lot, l]);
        const v = stock.get(key) || {
          Location: l,
          SKU: m.SKU,
          Lot: m.Lot,
          Quantity: 0,
        };
        v.Quantity += m.To === l ? m.Quantity : -m.Quantity;
        stock.set(key, v);
      }
  const onhand = [...stock.values()];
  return (
    <>
      {can("Stores") && (
        <button onClick={() => open("Request purchase")}>
          + Request purchase
        </button>
      )}
      {card("Purchase requests", [...orders].reverse(), (a: any) =>
        row(
          a.SKU + " · " + a.Description,
          a.Vendor +
            " · " +
            a.Location +
            " · " +
            a.Quantity +
            " units · " +
            money(a.Quantity * a.UnitPrice),
          <em>
            {a.Status} {a.Status === "Partial" && a.Received + "/" + a.Quantity}
          </em>,
          <>
            {can("Stores") &&
              a.Status === "Requested" &&
              a.RequestedBy !== s.me &&
              ["Approved", "Rejected"].map((k) => (
                <button
                  key={k}
                  onClick={() =>
                    send("purchaseDecision", { Target: a.ID, Name: k })
                  }
                >
                  {k === "Approved" ? "Approve" : "Reject"}
                </button>
              ))}
            {can("Stores") && ["Approved", "Partial"].includes(a.Status) && (
              <button onClick={() => open("Receive order", a)}>Receive</button>
            )}
            {can("Finance") && a.Status === "Received" && (
              <button onClick={() => open("Match vendor bill", a)}>
                Match bill
              </button>
            )}
          </>,
        ),
      )}
      <article>
        <label>
          Barcode lookup · scan SKU or lot
          <input
            value={scan}
            placeholder="Type or use a keyboard scanner"
            onChange={(e) => lookup(e.target.value)}
          />
        </label>
      </article>
      {card(
        "Warehouse balances",
        onhand.filter(
          (a) =>
            !scan.trim() ||
            [a.SKU, a.Lot].some((x) => x.includes(scan.trim().toUpperCase())),
        ),
        (a: any) => {
          const rule = [...orders]
            .reverse()
            .find(
              (o) =>
                o.SKU === a.SKU && o.Location === a.Location && o.Reference,
            );
          const total = onhand
            .filter((v) => v.SKU === a.SKU && v.Location === a.Location)
            .reduce((n, v) => n + v.Quantity, 0);
          return row(
            a.SKU + " · " + a.Location,
            "Lot " + a.Lot + " · " + a.Quantity + " units",
            rule && total <= rule.Reorder && <em className="late">Reorder</em>,
            a.Quantity > 0 && can("Stores") && (
              <button onClick={() => open("Transfer", a)}>Transfer</button>
            ),
          );
        },
      )}
      {card("Movement history", [...moves].reverse(), (m: any) =>
        row(
          m.SKU + " · " + m.Reference,
          m.Date + " · " + m.Employee,
          (m.From || "Supplier") + " → " + m.To,
          m.Quantity,
        ),
      )}
    </>
  );
}
