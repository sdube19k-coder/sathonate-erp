import React, { useState } from "react";
function BOM({ field, form }: any) {
  const [n, count] = useState(1);
  return form(
    "recipe",
    <>
      {field("SKU", "", "text", "Output SKU")}
      {field("Description")}
      <small>
        Saving the same SKU creates a new revision. Existing jobs retain their
        original materials.
      </small>
      {Array.from({ length: n }, (_, i) => (
        <div className="grid" key={i}>
          {field("part" + i, "", "text", "Component SKU")}
          {field("lot" + i, "", "text", "Lot")}
          {field("qty" + i, 1, "number", "Units per output")}
        </div>
      ))}
      <button
        className="soft"
        type="button"
        disabled={n >= 50}
        onClick={() => count(n + 1)}
      >
        Add component
      </button>
      {n > 1 && (
        <button className="link" type="button" onClick={() => count(n - 1)}>
          Remove last
        </button>
      )}
    </>,
    "Save revision",
    (v: any) => ({
      Recipe: {
        SKU: v.SKU,
        Description: v.Description,
        Parts: Array.from({ length: n }, (_, i) => ({
          SKU: v["part" + i],
          Lot: v["lot" + i],
          Qty: +v["qty" + i],
        })),
      },
    }),
  );
}
export function Production({
  s,
  page,
  title,
  x,
  open,
  form,
  field,
  send,
  can,
  money,
  card,
  row,
  today,
  cents,
}: any) {
  const f = s.factory || {},
    orders: any[] = s.stock?.Orders || [];
  if (title === "Material list") return <BOM {...{ field, form }} />;
  if (title === "Work order")
    return form(
      "job",
      <>
        <strong>
          {x.SKU} · Revision {x.Revision}
        </strong>
        {field("Location", "", "text", "Warehouse")}
        {field("Lot", "", "text", "Output lot")}
        {field("Qty", 1, "number", "Units to make")}
        {field("Due", today(), "date")}
      </>,
      "Plan order",
      (v: any) => ({ Target: x.ID, Job: { ...v, Qty: +v.Qty } }),
    );
  if (title === "Inspect")
    return form(
      "quality",
      <>
        {field("Name", "", ["Passed", "Rework"], "Decision")}
        {field("End", "", "text", "Inspection findings")}
      </>,
      "Submit inspection",
      (v: any) => ({ ...v, Target: x.ID }),
    );
  if (title === "Supplier bid")
    return form(
      "bid",
      <>
        <strong>
          {x.SKU} · {x.Quantity} units
        </strong>
        {field("Vendor")}
        {field("Cost", "", "number", "Gross unit price (₹)")}
        {field("Days", 1, "number", "Lead time in days")}
        {field("Rating", 3, "number", "Supplier rating (1–5)")}
        {field("Notes", "", "text", "Evaluation")}
      </>,
      "Record quote",
      (v: any) => ({
        Target: x.ID,
        Bid: { ...v, Cost: cents(v.Cost), Days: +v.Days, Rating: +v.Rating },
      }),
    );
  if (page === "Stores" && can("Stores"))
    return (
      <details>
        <summary>Compare vendor quotes</summary>
        {orders
          .filter((o) => o.Status === "Requested")
          .map((o) => (
            <article key={o.ID}>
              <header>
                {o.SKU} · {o.Quantity} units{" "}
                <button onClick={() => open("Supplier bid", o)}>
                  Add supplier
                </button>
              </header>
              <p>
                Original · {o.Vendor} · {money(o.UnitPrice * o.Quantity)}
              </p>
              {(f.Bids || [])
                .filter((b: any) => b.Order === o.ID)
                .sort((a: any, b: any) => a.Cost - b.Cost)
                .map((b: any) => (
                  <section key={b.ID}>
                    <div>
                      {b.Vendor} · {money(b.Cost * o.Quantity)}
                      <small>
                        {b.Days} days · {b.Rating}/5 · {b.Notes}
                      </small>
                    </div>
                    {s.me !== o.RequestedBy && (
                      <button
                        onClick={() =>
                          send("award", { Target: o.ID, Name: b.ID })
                        }
                      >
                        Approve supplier
                      </button>
                    )}
                  </section>
                ))}
            </article>
          ))}
        {!orders.some((o) => o.Status === "Requested") && (
          <p>Submit a purchase request to compare bids.</p>
        )}
      </details>
    );
  if (page !== "Production") return null;
  return (
    <>
      <button onClick={() => open("Material list")}>+ Bill of materials</button>
      {card("Work orders", [...(f.Jobs || [])].reverse(), (j: any) =>
        row(
          j.SKU + " × " + j.Qty,
          j.Location +
            " · " +
            j.Lot +
            " · Due " +
            j.Due +
            " · " +
            (j.Notes || ""),
          <em>{j.Status}</em>,
          ["Planned", "Rework"].includes(j.Status) ? (
            <button onClick={() => send("produce", { Target: j.ID })}>
              {j.Status === "Planned"
                ? "Consume parts & submit"
                : "Resubmit for inspection"}
            </button>
          ) : (
            j.Status === "Inspection" && j.Operator !== s.me && (
              <button onClick={() => open("Inspect", j)}>Inspect</button>
            )
          ),
        ),
      )}
      {card("Product revisions", [...(f.Recipes || [])].reverse(), (r: any) =>
        row(
          r.SKU + " · Revision " + r.Revision,
          r.Description +
            " · " +
            r.Parts.map(
              (p: any) => p.Qty + " × " + p.SKU + " (" + p.Lot + ")",
            ).join(", "),
          <button className="soft" onClick={() => open("Work order", r)}>
            Plan order
          </button>,
        ),
      )}
      <small>
        Production uses the selected lots at the order warehouse. A different
        Stores user must pass inspection before finished stock becomes
        available.
      </small>
    </>
  );
}
export function Shop({
  s,
  page,
  title,
  x,
  open,
  form,
  field,
  send,
  money,
  today,
  cents,
}: any) {
  const [kind, set] = useState("Product");
  const items: any[] = s.shop?.Catalog || [],
    sales: any[] = s.shop?.Sales || [];
  if (title === "Listing")
    return form(
      "listing",
      <>
        <label>
          Type
          <select
            name="Kind"
            value={kind}
            onChange={(e) => set(e.target.value)}
          >
            {["Product", "Rental", "Appointment", "Event"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        {field("Title")}
        {field("Description")}
        {field("Price", "", "number", "Gross price per unit (₹)")}
        {["Event", "Appointment"].includes(kind) ? (
          <>
            {field("Date", "", "datetime-local", "Start · IST")}
            {kind === "Event" && field("Capacity", 1, "number")}
          </>
        ) : (
          <>
            {field("SKU")}
            {field("Location", "", "text", "Warehouse")}
            {field("Lot")}
          </>
        )}
      </>,
      "Publish locally",
      (v: any) => ({
        Listing: { ...v, Price: cents(v.Price), Capacity: +v.Capacity || 1 },
      }),
    );
  if (title === "Payment or shipment")
    return form(
      "saleStatus",
      <>
        <p>
          {x.Name} · {x.Title} · {money(x.Total)}
        </p>
        {field(
          "End",
          "",
          "text",
          x.Name === "Shipped"
            ? "Tracking number"
            : "External payment or refund reference",
        )}
      </>,
      "Record " + x.Name.toLowerCase(),
      (v: any) => ({ ...v, Name: x.Name, Target: x.ID }),
    );
  if (page !== "Commerce" && !s.portal) return null;
  const totals = new Map<string, number>();
  for (const o of sales)
    totals.set(o.Customer, (totals.get(o.Customer) || 0) + o.Points);
  return (
    <>
      <header>
        <h3>{s.portal ? "Store & bookings" : "Catalog & point of sale"}</h3>
        {!s.portal && (
          <button onClick={() => open("Listing")}>+ New listing</button>
        )}
      </header>
      {!s.portal && (
        <p>
          Local catalog for portal accounts. Gross receipts post to Commerce
          clearing. Reconcile to invoices separately. Payment actions record
          funds already exchanged.
        </p>
      )}
      <div className="panels">
        {items.map((a) => (
          <article key={a.ID}>
            <small>
              {a.Kind} · {a.Date?.replace("T", " ") || a.SKU}
            </small>
            <h3>{a.Title}</h3>
            <p>{a.Description}</p>
            <strong>{money(a.Price)}</strong>
            {a.Active &&
              form(
                "sale",
                <>
                  {!s.portal &&
                    field("Name", "", "text", "Customer email or reference")}
                  {field("Amount", 1, "number", "Quantity")}
                  {a.Kind === "Rental" &&
                    field("End", today(), "date", "Return date")}
                </>,
                "Reserve",
                (v: any) => ({ ...v, Amount: +v.Amount, Target: a.ID }),
              )}
            {!s.portal && (
              <button
                className="link"
                onClick={() => send("publish", { Target: a.ID })}
              >
                {a.Active ? "Unpublish" : "Publish"}
              </button>
            )}
          </article>
        ))}
      </div>
      <article>
        <h3>Orders</h3>
        {!sales.length && <p>No orders yet.</p>}
        {[...sales].reverse().map((o) => (
          <section key={o.ID}>
            <div>
              {o.Title} × {o.Qty} · {money(o.Total)}
              <small>
                {o.Customer} · {o.Date} {o.Due} {o.Tracking}
              </small>
            </div>
            <em>{o.Status}</em>
            {!s.portal &&
              (o.Status === "Reserved"
                ? ["Paid", "Cancelled"]
                : o.Status === "Paid"
                  ? [
                      o.Kind === "Rental"
                        ? "Returned"
                        : o.Kind === "Product"
                          ? "Shipped"
                          : "Completed",
                      "Refunded",
                    ]
                  : o.Status === "Shipped"
                    ? ["Completed", "Refunded"]
                    : o.Status === "Completed"
                      ? ["Refunded"]
                      : []
              ).map((k) => (
                <button
                  className="soft"
                  key={k}
                  onClick={() =>
                    ["Paid", "Refunded", "Shipped"].includes(k)
                      ? open("Payment or shipment", { ...o, Name: k })
                      : send("saleStatus", { Target: o.ID, Name: k })
                  }
                >
                  {k}
                </button>
              ))}
          </section>
        ))}
      </article>
      <article>
        <h3>Loyalty · one point per ₹100 paid</h3>
        {[...totals.entries()].map(([k, v]) => (
          <section key={k}>
            {k}
            <b>{v} points</b>
          </section>
        ))}
      </article>
    </>
  );
}
