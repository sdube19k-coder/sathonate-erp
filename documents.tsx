import React, { useState } from "react";
import { download } from "./field";
export function Documents({ s, open, can, x, title, field, form }: any) {
  const [err, error] = useState("");
  async function exportData(action: string, b: any, details?: any) {
    try {
      error("");
      const r = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-ERP": "1" },
        body: JSON.stringify({ Action: action, Target: b.ID, Export: details }),
      });
      if (!r.ok) throw Error(await r.text());
      const json = await r.json();
      if (!json.document) throw Error("Sign in again");
      download(
        (action === "inv01" ? "INV01-review-" : "invoice-") +
          b.Number.replaceAll("/", "-") +
          ".json",
        json.document,
      );
    } catch (e: any) {
      error(e.message);
    }
  }
  if (title === "INV-01 draft")
    return (
      <>
        <p>
          Single-line domestic B2B only. Confirm buyer legal name, addresses,
          UQC and tax details against the authorized portal. This export does
          not assign an IRN.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const a: any = Object.fromEntries(new FormData(e.currentTarget));
            exportData("inv01", x, {
              ...a,
              BuyerPin: +a.BuyerPin,
              SellerPin: +a.SellerPin,
            });
          }}
        >
          {field("SellerCity", "", "text", "Supplier city")}
          {field("SellerPin", "", "number", "Supplier PIN")}
          {field("BuyerCity", "", "text", "Buyer city")}
          {field("BuyerPin", "", "number", "Buyer PIN")}
          {field("Type", "Service", ["Service", "Goods"])}
          {field("Unit", "", "text", "UQC · three letters")}
          <button>Download draft JSON</button>
        </form>
        {err && <aside>{err}</aside>}
      </>
    );
  if (title === "Certificate pin")
    return form(
      "trustCertificate",
      <>
        <p>
          Verify the authorized public certificate fingerprint independently.
          Changing the pin affects future signatures only.
        </p>
        {field("Name", s.pin, "text", "SHA-256 fingerprint")}
      </>,
      "Save fingerprint",
    );
  if (title === "Invoice signature")
    return form(
      "attest",
      <>
        <p>
          Sign the exact downloaded JSON file externally using RSA PKCS#1 v1.5
          and SHA-256. Keep the private key outside the ERP.
        </p>
        <label>
          Public PEM certificate
          <textarea required rows={5} name="Name" />
        </label>
        <label>
          Base64 detached signature
          <textarea required rows={4} name="End" />
        </label>
      </>,
      "Verify and attach",
      (v: any) => ({ ...v, Target: x.ID }),
    );
  if (title === "Invoice" && x.Signer) {
    const a = s.attestations?.[x.ID];
    return (
      <article>
        <h3>Invoice evidence</h3>
        <p>
          Payment allocations are excluded. This verifies the local document
          against a pinned key only, without checking certificate revocation or
          legal status.
        </p>
        <button className="soft" onClick={() => exportData("canonical", x)}>
          Download signing file
        </button>{" "}
        {a ? (
          <>
            <p>
              {a.Signer} · {a.Date}
            </p>
            <button
              onClick={() =>
                download("evidence.json", JSON.stringify(a, null, 2))
              }
            >
              Export evidence
            </button>
          </>
        ) : can("Sign") && s.pin ? (
          <button onClick={() => open("Invoice signature", x)}>
            Attach signature
          </button>
        ) : (
          <small>No external signature attached</small>
        )}
        {can("Admin") && (
          <button className="link" onClick={() => open("Certificate pin")}>
            Configure trusted fingerprint
          </button>
        )}
        {can("Finance") && x.GST?.BuyerGSTIN && (
          <button onClick={() => open("INV-01 draft", x)}>INV-01 draft</button>
        )}
        {err && <aside>{err}</aside>}
      </article>
    );
  }
  return null;
}
