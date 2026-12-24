import React from "react";
import { Supplier, TaxLines } from "./finance";
export function InvoicePaper({ x, money, s }: any) {
  const date = (v: string) =>
    new Date(v).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  const row = (a: any, b: any, c: any) => (
    <section>
      <div>
        {a}
        <small>{b}</small>
      </div>
      {c}
    </section>
  );
  return (
    <div className="paper">
      <img className="wordmark" src="/wordmark.png" alt="Sathonate" />
      <Supplier x={x} />
      <h3>
        {x.Signer ? "INVOICE" : "DRAFT"} · {x.Number}
      </h3>
      <p>
        {x.Date} · Due {x.Due}
      </p>
      <h2>{x.Client}</h2>
      <p>
        {x.GST?.BillingAddress} {x.GST?.BuyerGSTIN}
      </p>
      {x.Contact}
      {x.Lines?.length ? (
        <>
          <h3>{x.Description}</h3>
          {x.Lines.map((l: any, i: number) => (
            <React.Fragment key={i}>
              {row(
                l.Description,
                l.Qty + " × " + money(l.Rate),
                money(l.Qty * l.Rate),
              )}
            </React.Fragment>
          ))}
        </>
      ) : (
        row(x.Description, x.Qty + " × " + money(x.Rate), money(x.Qty * x.Rate))
      )}
      {row("Discount", "", money(x.Discount))}
      <TaxLines {...{ x, money, row }} />
      {row("Total", "INR", <strong>{money(x.Total)}</strong>)}
      <p>{x.Terms}</p>
      {x.Signer &&
        (x.Seal ? (
          <div className="signedArt">
            <img alt="Company stamp" src={"data:image/png;base64," + x.Seal} />
            <img
              alt="Signer signature"
              src={"data:image/png;base64," + x.Autograph}
            />
            <small>
              {x.Signer} · {date(x.Signed)}
            </small>
          </div>
        ) : (
          <div className="seal">
            {s.attestations?.[x.ID] ? "PINNED SIGNATURE" : "SATHONATE · SAMPLE"}
            <br />
            <i>{x.Signer}</i>
            <small>{date(x.Signed)}</small>
          </div>
        ))}
    </div>
  );
}
