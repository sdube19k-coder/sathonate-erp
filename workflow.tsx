import { FrozenPDF } from "./local5";
import { InvoicePaper } from "./invoice";
import { Field } from "./field";
import { Shop } from "./production";
import { Security } from "./security";
import React, { useState } from "react";
import { Mail, MessageCircle, ArrowRight, ShieldCheck } from "lucide-react";
export function Portal({ s, send, form, field, money }: any) {
  const [invoice, setInvoice] = useState<any>(null);
  return (
    <>
      {" "}
      {invoice && (
        <div className="overlay">
          <article role="dialog" aria-label="Client invoice" className="dialog">
            <InvoicePaper x={invoice} s={s} money={money} />
            <div className="controls">
              <FrozenPDF x={invoice} s={s} />
              <button onClick={() => window.print()}>Print / Save PDF</button>
              <button onClick={() => setInvoice(null)}>Close invoice</button>
            </div>
          </article>
        </div>
      )}
      <main className="portal">
        <header>
          <img className="wordmark" src="/wordmark.png" alt="Sathonate" />
          <h2>Client portal</h2>
          <button onClick={() => send("logout")}>Sign out</button>
        </header>
        <article className="hero">
          <small>{s.project.Client}</small>
          <h1>{s.project.Project}</h1>
          <em>{s.project.Progress}</em>
        </article>
        <article>
          <h3>Milestones</h3>
          {s.milestones?.map((m: any, i: number) => (
            <section key={i}>
              {m.Title}
              <small>
                {m.Due} · {m.Status}
              </small>
            </section>
          ))}
          <h3>Signed invoices</h3>
          {(s.bills || []).map((b: any) => (
            <section key={b.Invoice.ID}>
              <div>
                {b.Number} · {b.Description}
                <small>
                  Due {b.Due} · Total {money(b.Total)}
                </small>
              </div>
              {money(b.Total - b.Paid)} outstanding{" "}
              <button onClick={() => setInvoice(b.Invoice)}>
                View invoice
              </button>
            </section>
          ))}
          {!s.bills?.length && <p>No signed invoices yet.</p>}
        </article>
        <Field {...{ s, field, form }} />
        {s.shop?.Catalog?.length || s.shop?.Sales?.length ? (
          <Shop
            {...{
              s,
              field,
              form,
              money,
              send,
              today: () =>
                new Intl.DateTimeFormat("sv-SE", {
                  timeZone: "Asia/Kolkata",
                }).format(new Date()),
            }}
          />
        ) : null}
        <article>
          <h3>Support</h3>
          {(s.tickets || []).map((w: any, i: number) => (
            <section key={i}>
              {w.Title}
              <em>{w.Status}</em>
            </section>
          ))}
          {form(
            "requestSupport",
            field("Name", "", "text", "How can we help?"),
            "Submit ticket",
          )}
        </article>
        <details>
          <summary>Change password</summary>
          {form(
            "password",
            <>
              {field("Password", "", "password", "Current password")}
              {field(
                "NewPassword",
                "",
                "password",
                "New password · 12 to 72 bytes",
              )}
            </>,
            "Change password",
          )}
        </details>
        <Security {...{ s, field, form, send }} />
      </main>
    </>
  );
}
function Compose({ x }: any) {
  const [message, write] = useState(
    "Hello " +
      x.Client +
      ",\n\nFollowing up on " +
      x.Project +
      ". " +
      (x.Next || "") +
      "\n\nSathonate",
  );
  const [email, setEmail] = useState(x.Contact?.includes("@") ? x.Contact : ""),
    [phone, setPhone] = useState("");
  return (
    <>
      <p>
        Review and send in your messaging app. Sathonate does not track
        delivery.
      </p>
      <label>
        Email
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label>
        WhatsApp number with country code
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </label>
      <label>
        Message
        <textarea
          rows={6}
          value={message}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <header>
        <button
          disabled={!/^[^\s@?&]+@[^\s@?&]+$/.test(email)}
          onClick={() =>
            (location.href =
              "mailto:" +
              encodeURIComponent(email) +
              "?subject=" +
              encodeURIComponent(x.Project.replace(/[\r\n]/g, "")) +
              "&body=" +
              encodeURIComponent(message))
          }
        >
          <Mail size={15} /> Email draft
        </button>
        <button
          disabled={!/^\+?\d{8,15}$/.test(phone)}
          onClick={() =>
            window.open(
              "https://wa.me/" +
                phone.replace("+", "") +
                "?text=" +
                encodeURIComponent(message),
              "_blank",
              "noopener,noreferrer",
            )
          }
        >
          <MessageCircle size={15} /> WhatsApp draft
        </button>
      </header>
    </>
  );
}
export function Workflow({
  page,
  s,
  send,
  open,
  can,
  form,
  field,
  title,
  x,
  money,
}: any) {
  if (title === "Message") return <Compose x={x} />;
  if (title === "Client access")
    return form(
      "portal",
      <>
        <p>
          {x.Client} · {x.Project}
        </p>
        <p>
          This login can view project status and signed invoice balances, and
          raise tickets.
        </p>
        {field("Email", "", "email")}
        {field("Password", "", "password", "Password · 12 characters minimum")}
      </>,
      "Create client login",
      (v: any) => ({ ...v, Target: x.ID }),
    );
  if (title === "New rule")
    return form(
      "rule",
      <>
        {field("Trigger", "New deal", [
          "New deal",
          "Quote saved",
          "Deal won",
          "Delivered",
          "Stage changed",
          "Close date reached",
        ])}
        {field("Action", "Create task", [
          "Create task",
          "Notify owner",
          "Update next action",
        ])}
        {field("Title", "", "text", "Text · supports {client} and {project}")}
        {field("Source", "", "text", "Only this lead source", true)}
        {field(
          "Stage",
          "Any",
          ["Any", "Lead", "Qualified", "Proposal", "Negotiation", "Won"],
          "Only this stage",
        )}
        {field("Minimum", 0, "number", "Minimum deal INR")}
        {field("Delay", 0, "number", "Days before execution (0–365)")}
        {field("Priority", "Normal", ["Normal", "High", "Urgent"])}
        {field("Days", 1, "number", "Days until due (0–365)")}
      </>,
      "Create rule",
      (v: any) => ({
        Rule: {
          ...v,
          Stage: v.Stage === "Any" ? "" : v.Stage,
          Minimum: Math.round(+v.Minimum * 100),
          Delay: +v.Delay,
          Days: +v.Days,
        },
      }),
    );
  if (title === "Customize")
    return form(
      "dashboard",
      <>
        {["Sales", "Money", "Invoices", "Attendance", "Work"]
          .filter(
            (k) =>
              ["Attendance", "Work"].includes(k) ||
              can(k) ||
              k === "Money" ||
              (k === "Invoices" && can("Finance")),
          )
          .map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                name="show"
                value={k}
                defaultChecked={!s.hidden?.includes(k)}
              />{" "}
              {k}
            </label>
          ))}
      </>,
      "Save overview",
      (_: any, f: FormData) => ({
        Permissions: [
          "Sales",
          "Money",
          "Invoices",
          "Attendance",
          "Work",
        ].filter((k) => !f.getAll("show").includes(k)),
      }),
    );
  if (page === "Automation")
    return (
      <>
        <header>
          <p>Rules run on future events and create tasks automatically.</p>
          <button onClick={() => open("New rule")}>+ New rule</button>
        </header>
        <article>
          <h3>Active rules</h3>
          <section>
            <div>
              Deal won <ArrowRight size={14} /> Schedule kickoff
              <small>Delivery · due in 1 day</small>
            </div>
            <em>Default</em>
          </section>
          {(s.rules || []).map((r: any) => (
            <section key={r.ID}>
              <div>
                {r.Trigger} <ArrowRight size={14} /> {r.Title}
                <small>
                  {r.Action || "Create task"} · delay {r.Delay || 0}d ·{" "}
                  {r.Source || "All sources"} · {r.Stage || "Any stage"} ·
                  minimum {money(r.Minimum || 0)} · {r.Priority} · due in{" "}
                  {r.Days} days
                </small>
              </div>
              <button
                className="soft"
                onClick={() => send("removeRule", { Target: r.ID })}
              >
                {r.Disabled ? "Enable" : "Disable"}
              </button>
            </section>
          ))}
        </article>
      </>
    );
  if (page === "Timesheets") {
    const list: any[] = s.entries || [];
    return (
      <>
        <div className="grid">
          {["Pending", "Approved", "Rejected"].map((k) => (
            <article key={k}>
              <small>{k}</small>
              <h2>
                {(
                  list
                    .filter((h) => (h.Status || "Pending") === k)
                    .reduce((sum, h) => sum + h.Minutes, 0) / 60
                ).toFixed(1)}{" "}
                h
              </h2>
            </article>
          ))}
        </div>
        <article>
          <h3>
            <ShieldCheck size={17} /> Time entries
          </h3>
          {!list.length && (
            <p>Log time on an item in Work to submit an entry.</p>
          )}
          {[...list].reverse().map((h, i) => (
            <section key={i}>
              <div>
                {h.Notes} · {h.Minutes} min
                <small>
                  {h.Employee} · {h.Date}{" "}
                  {h.Reviewer && " · Reviewed by " + h.Reviewer}
                </small>
              </div>
              <em>{h.Status || "Historical"}</em>
              {can("People") &&
                h.Employee !== s.me &&
                h.Status === "Pending" &&
                ["Approved", "Rejected"].map((a) => (
                  <button
                    key={a}
                    onClick={() =>
                      send("reviewTime", { Target: h.ID, Name: a })
                    }
                  >
                    {a === "Approved" ? "Approve" : "Reject"}
                  </button>
                ))}
            </section>
          ))}
        </article>
      </>
    );
  }
  if (page === "Invoices" && can("Finance") && s.accepted?.length)
    return (
      <article>
        <h3>Ready to invoice</h3>
        {s.accepted.map((a: any) => (
          <section key={a.ID}>
            <div>
              {a.Client} · {a.Project}
              <small>
                Accepted revision {a.Revision} · {money(a.Total)}
              </small>
            </div>
            <button
              onClick={() =>
                open("Draft", {
                  QuoteID: a.ID,
                  DealID: a.DealID,
                  Description: a.Project,
                  Terms: a.Terms,
                  Rate: a.Total,
                  Qty: 1,
                  Lines: a.Lines,
                })
              }
            >
              Create invoice
            </button>
          </section>
        ))}
      </article>
    );
  return null;
}
