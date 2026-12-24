import React, { useState } from "react";
export function Security({ s, form, field, send }: any) {
  const [setup, set] = useState<any>(),
    [error, fail] = useState("");
  async function begin() {
    try {
      const r = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-ERP": "1" },
        body: '{"Action":"factorSetup"}',
      });
      const x = await r.json();
      if (!x.secret) throw Error("Refresh the session and try again");
      set(x);
    } catch (e: any) {
      fail(e.message);
    }
  }
  return (
    <article>
      <h3>Account security</h3>
      <section>
        <div>
          Authenticator app
          <small>Six-digit codes, changing every 30 seconds</small>
        </div>
        <em>{s.mfa ? "Enabled" : "Off"}</em>
      </section>
      {s.mfa ? (
        <details>
          <summary>Disable two-step verification</summary>
          {form(
            "disableMFA",
            <>
              {field("Password", "", "password")}
              {field("Code", "", "text", "New code or one-time recovery key")}
            </>,
            "Disable MFA",
          )}
        </details>
      ) : !setup ? (
        <button onClick={begin}>Set up MFA</button>
      ) : (
        <>
          <p>
            Add this setup key to your authenticator using a time-based account.
            Save the separate one-use recovery key in a secure place before
            confirming.
          </p>
          <small>Authenticator key</small>
          <code>{setup.secret}</code>
          <small>Recovery key</small>
          <code>{setup.recovery}</code>
          {form(
            "enableMFA",
            <>
              {field("Password", "", "password")}
              {field("Code", "", "text", "Six-digit code")}
            </>,
            "Enable MFA",
            (v: any) => ({
              ...v,
              Secret: setup.secret,
              Recovery: setup.recovery,
            }),
          )}
        </>
      )}
      {error && <aside>{error}</aside>}
      <section>
        <div>
          {s.sessions} active sessions
          <small>Expires after eight hours or a server restart</small>
        </div>
        <button className="soft" onClick={() => send("revoke")}>
          Sign out other sessions
        </button>
      </section>
    </article>
  );
}
export function Coverage({ x, field }: any) {
  const r = x.Rules || {};
  return (
    <details open={!!r.Country}>
      <summary>Work location & statutory coverage</summary>
      <p>
        Leave country empty for an unconfigured draft. Use IN for India. Provide
        reviewed contributory wages after any applicable ceilings. Zero EPS
        wages excludes pension.
      </p>
      <div className="grid">
        {field("Country", r.Country, "text", "Country code", true)}
        {field("Region", r.Region, "text", "State or region", true)}
        {field(
          "PFMode",
          r.PFMode || "None",
          ["None", "12%", "10%"],
          "PF contribution",
        )}
        {field(
          "ESIMode",
          r.ESIMode || "None",
          ["None", "Covered", "Employee exempt"],
          "ESI coverage",
        )}
        {Object.entries({
          PFWage: "PF wages",
          EPSWage: "EPS wages",
          ESIWage: "ESI wages",
          PT: "Professional tax",
          LWF: "Employee welfare fund",
          CompanyLWF: "Employer welfare fund",
        }).map(([k, n]) => (
          <React.Fragment key={k}>
            {field(k, (r[k] || 0) / 100, "number", n + " (₹)")}
          </React.Fragment>
        ))}
      </div>
      {field("Review", r.Review, "text", "Coverage review reference", true)}
      <small>
        For foreign currency choose International draft. This form uses INR
        equivalents and locally reviewed withholding. No foreign statutory rates
        are assumed.
      </small>
    </details>
  );
}
export function coverage(v: any, cents: any) {
  return {
    Country: v.Country,
    Region: v.Region,
    Review: v.Review,
    PFMode: v.PFMode,
    ESIMode: v.ESIMode,
    Other: cents(v.Deductions),
    ...Object.fromEntries(
      ["PFWage", "EPSWage", "ESIWage", "PT", "LWF", "CompanyLWF"].map((k) => [
        k,
        cents(v[k]),
      ]),
    ),
  };
}
export function TaxDesk({ s, period, bills, open, money }: any) {
  const c = s.compliance || {},
    gst = s.taxProfile?.GSTIN;
  if (!gst) return null;
  const list = bills.filter((b: any) => b.GST.Seller.GSTIN === gst);
  const sum = (key: string) =>
    list.reduce(
      (n: number, b: any) =>
        n + (key === "base" ? b.Qty * b.Rate - b.Discount : b.GST[key]),
      0,
    );
  const itc = (s.finance?.Vendors || [])
    .filter((v: any) => v.Date.startsWith(period))
    .reduce((n: number, v: any) => n + v.CGST + v.SGST + v.IGST + v.UTGST, 0);
  return (
    <article>
      <h3>GST review · {gst}</h3>
      <p>
        Domestic taxable sales only. Compare to the portal before filing. No
        online submission or signature verification.
      </p>
      <section>
        Taxable outward supplies<b>{money(sum("base"))}</b>
      </section>
      <section>
        Output GST
        <b>{money(sum("CGST") + sum("IGST") + sum("SGST") + sum("UTGST"))}</b>
      </section>
      <section>
        Recorded input tax · all local purchase entries<b>{money(itc)}</b>
      </section>
      {["GSTR-1", "GSTR-3B"].map((k) => {
        const f = c.Filings?.find(
          (r: any) => r.GSTIN === gst && r.Period === period && r.Kind === k,
        );
        return (
          <section key={k}>
            {k}
            {f ? (
              <small>
                Recorded {f.Date} · {f.Reference}
              </small>
            ) : (
              <button
                className="soft"
                onClick={() =>
                  open("Filing receipt", {
                    Kind: k,
                    Period: period,
                    GSTIN: gst,
                  })
                }
              >
                Record external ARN
              </button>
            )}
          </section>
        );
      })}
      {list
        .filter((b: any) => b.GST.BuyerGSTIN)
        .map((b: any) => {
          const a = c.Registrations?.[b.ID];
          return (
            <section key={b.ID}>
              <div>
                {b.Number} · {b.Client}
                <small>{b.GST.BuyerGSTIN}</small>
              </div>
              {a ? (
                <details>
                  <summary>IRN recorded</summary>
                  {a.IRN}
                  <p>
                    Ack {a.Ack} · {a.Date}
                  </p>
                </details>
              ) : (
                <button onClick={() => open("IRP receipt", b)}>
                  Record external IRN
                </button>
              )}
            </section>
          );
        })}
    </article>
  );
}
