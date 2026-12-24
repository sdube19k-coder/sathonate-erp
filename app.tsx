import { Planning } from "./planning";
import { World, ForeignForm, Schedule } from "./global";
import { FrozenPDF, LocalTools } from "./local5";
import { AccountTotals, Assignment, Corrections, Renewals } from "./review";
import { InvoicePaper } from "./invoice";
import { SignatureDesk, LeadDesk, Collections, Timeline } from "./extensions";
import { csv, Finance, Supplier, TaxFields, TaxLines } from "./finance";
import { People } from "./people";
import { Landmark, IndianRupee, HeartHandshake } from "lucide-react";
import { Documents } from "./documents";
import { Security } from "./security";
import { Shop, Production } from "./production";
import { Field } from "./field";
import { Workspace } from "./intelligence";
import {
  Factory,
  ShoppingBag,
  MapPin,
  LockKeyhole,
  PanelsTopLeft,
} from "lucide-react";
import { Stock } from "./stock";
import { Warehouse } from "lucide-react";
import { Management } from "./management";
import { ChartPie } from "lucide-react";
import { Menu, X } from "lucide-react";
import { Business } from "./business";
import {
  BookOpen,
  NotebookTabs,
  UserRoundSearch,
  Banknote,
} from "lucide-react";
import { Home, Landscape, Brand } from "./home";
import { Portal, Workflow } from "./workflow";
import { Timer, Workflow as WorkflowIcon } from "lucide-react";
import { Operations, WorkForms } from "./operations";
import { ChartColumn, ListChecks, FileText } from "lucide-react";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Clock3,
  Users,
  BriefcaseBusiness,
  Wallet,
  Receipt,
  ShieldCheck,
  LogOut,
  Layers,
  RefreshCw,
} from "lucide-react";
const stages = ["Lead", "Qualified", "Proposal", "Negotiation", "Won", "Lost"],
  progress = [
    "Planned",
    "Started",
    "Development",
    "QA",
    "Completed",
    "Delivered",
    "Maintenance",
    "Closed",
    "On hold",
  ];
const money = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    n / 100,
  );
const cents = (v: any) =>
    Number(String(v || 0).split(".")[0]) * 100 +
    Number(((String(v || 0).split(".")[1] || "") + "00").slice(0, 2)),
  date = (v: string) =>
    new Date(v).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
const today = () =>
  new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
function field(
  name: string,
  value: any = "",
  type: any = "text",
  label = name,
  optional = false,
) {
  return (
    <label>
      {label}
      {Array.isArray(type) ? (
        <select name={name} defaultValue={value}>
          {type.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      ) : (
        <input
          name={name}
          defaultValue={value}
          required={!optional}
          type={type}
          step={type === "number" ? ".01" : undefined}
          min={type === "number" ? 0 : undefined}
        />
      )}
    </label>
  );
}
function App() {
  const [preview, previewRole] = useState("");
  const [s, set] = useState<any>({}),
    [page, go] = useState("Overview"),
    [menu, setMenu] = useState(false),
    [modal, show] = useState<any>(null),
    [err, error] = useState(""),
    [busy, wait] = useState(false),
    [search, filter] = useState("");
  async function send(Action: string, data: any = {}) {
    if (busy) return;
    wait(true);
    error("");
    try {
      const r = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-ERP": "1" },
        body: JSON.stringify({ Action, Version: s.version || 0, ...data }),
      });
      if (!r.ok) throw Error(await r.text());
      const next = await r.json();
      set(next);
      show(null);
      if (!next.me) {
        go("Overview");
        filter("");
      }
    } catch (e: any) {
      error(e.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    send("read");
  }, []);
  function form(
    action: string,
    fields: any,
    button: string,
    build: (v: any, f: FormData) => any = (v) => v,
  ) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          send(action, build(Object.fromEntries(f), f));
        }}
      >
        {fields}
        {err && <aside>{err}</aside>}
        <button disabled={busy}>{button}</button>
      </form>
    );
  }
  if (!s.me)
    return (
      <main className="auth">
        <div className="welcome">
          <Landscape />
          <Brand />
          <div>
            <h1>
              One workspace.
              <br />
              Your whole team.
            </h1>
            <p>Sales, delivery and finance at Sathonate.</p>
          </div>
        </div>
        <article>
          <Brand />
          <h1>{s.setup ? "Get started" : "Welcome back"}</h1>
          <p>
            {s.setup
              ? "Create your workspace owner"
              : "Sign in to your workspace"}
          </p>
          {s.setup === undefined ? (
            <p>{err || "Connecting…"}</p>
          ) : (
            form(
              s.setup ? "setup" : "login",
              <>
                {s.setup && field("Name")}
                {field("Email", "", "email")}
                {field(
                  "Password",
                  "",
                  "password",
                  s.setup ? "Password · 12 characters minimum" : "Password",
                )}
                {!s.setup &&
                  field(
                    "Code",
                    "",
                    "text",
                    "Authenticator or recovery code if enabled",
                    true,
                  )}
              </>,
              s.setup ? "Create workspace" : "Sign in",
            )
          )}
        </article>
      </main>
    );
  if (s.portal) return <Portal {...{ s, send, form, field, money }} />;
  const can = (p: string) => s.permissions?.includes(p),
    deals: any[] = s.deals || [],
    won = deals.filter((d) => d.Stage === "Won"),
    bills: any[] = s.bills || [],
    shifts: any[] = s.shifts || [],
    leaves: any[] = s.leaves || [],
    active = shifts.find((x) => x.Employee === s.me && !x.End);
  const modulesFor = (can: (p: string) => boolean): any[] => [
    ["Overview", LayoutDashboard, true],
    ["Workspace", PanelsTopLeft, true],
    ["Management", ChartPie, can("Management")],
    ["Employee hub", HeartHandshake, true],
    ["Attendance", Clock3, true],
    ["Timesheets", Timer, true],
    ["Sales", BriefcaseBusiness, can("Sales")],
    ["Quotes", FileText, can("Sales")],
    ["Forecast", ChartColumn, can("Sales")],
    ["Stores", Warehouse, can("Stores") || can("Finance")],
    ["Production", Factory, can("Stores")],
    ["Commerce", ShoppingBag, can("Commerce")],
    ["Field service", MapPin, can("Dispatch") || can("Field")],
    ["Work", ListChecks, can("Sales") || can("Delivery")],
    ["Money", Wallet, ["Sales", "Delivery", "Finance", "Sign"].some(can)],
    ["Invoices", Receipt, can("Finance") || can("Sign")],
    ["Expenses", NotebookTabs, true],
    ["Ledger", BookOpen, can("Finance")],
    ["Books", Landmark, can("Finance")],
    ["India GST", IndianRupee, can("Finance")],
    ["Recruitment", UserRoundSearch, can("People")],
    ["Payroll", Banknote, can("Payroll")],
    ["People", Users, can("Admin")],
    ["Automation", WorkflowIcon, can("Admin")],
    ["Access", ShieldCheck, can("Admin")],
    ["Activity", Layers, can("Admin")],
    ["Security", LockKeyhole, true],
  ];
  const nav = modulesFor(can);
  const group = (n: string) =>
    [
      "Sales",
      "Quotes",
      "Work",
      "Forecast",
      "Stores",
      "Production",
      "Commerce",
      "Field service",
    ].includes(n)
      ? "OPERATIONS"
      : [
            "Money",
            "Invoices",
            "Ledger",
            "Expenses",
            "Books",
            "India GST",
          ].includes(n)
        ? "FINANCE"
        : ["Recruitment", "Payroll", "People"].includes(n)
          ? "PEOPLE"
          : ["Automation", "Access", "Activity", "Security"].includes(n)
            ? "ADMIN"
            : "WORKSPACE";
  const visible = nav.filter((x) => x[2]),
    current = visible.some((x) => x[0] === page) ? page : "Overview";
  const change = (p: string) => {
    setMenu(false);
    go(p);
    filter("");
    error("");
  };
  const open = (title: string, x: any = {}) => {
    error("");
    show({ title, x });
  };
  const title = modal?.title,
    x = modal?.x || {},
    roles = Object.keys(s.roles || {}).filter((r) => r !== "Owner");
  const row = (a: any, b: any, c?: any, d?: any) => (
    <section>
      <div>
        {a}
        <small>{b}</small>
      </div>
      {c}
      {d}
    </section>
  );
  const card = (
    heading: string,
    items: any[],
    render: (v: any) => any,
    empty = "No records yet",
  ) => (
    <article>
      <h3>
        {heading} <em>{items.length}</em>
      </h3>
      {items.length ? (
        items.map((v, i) => (
          <React.Fragment key={i}>{render(v)}</React.Fragment>
        ))
      ) : (
        <p>{empty}</p>
      )}
    </article>
  );
  const meet = (v: any) =>
    JSON.stringify(v, (k, value) =>
      ["Seal", "Autograph"].includes(k) ? undefined : value,
    )
      .toLowerCase()
      .includes(search.toLowerCase());
  const find = (
    <input
      placeholder="Search records"
      value={search}
      onChange={(e) => filter(e.target.value)}
    />
  );
  const paused = s.pauses?.some((p: any) => p.Employee === s.me && !p.End);
  const clock = paused ? (
    <>
      <button onClick={() => send("resume")}>End break</button>
      <button onClick={() => send("out")}>Clock out</button>
    </>
  ) : (
    <button onClick={() => send(active ? "out" : "in")}>
      {active ? "Clock out" : "Clock in"}
    </button>
  );
  const own = deals.filter((d) => d.Owner === s.me),
    pipeline = own.filter((d) => !["Won", "Lost"].includes(d.Stage));
  const clients = [...new Set(won.map((d) => d.AccountID || d.ID))];
  const invoice = (b: any) =>
    row(
      b.Number,
      b.Client + " · Due " + b.Due,
      <b>{money(b.Total)}</b>,
      <button className="soft" onClick={() => open("Invoice", b)}>
        {!b.Signer
          ? "Draft"
          : b.Paid === b.Total
            ? "Paid"
            : b.Due < today()
              ? "Overdue"
              : "Signed"}{" "}
        →
      </button>,
    );
  const project = (d: any) =>
    row(
      d.Project,
      d.Contact,
      can("Delivery") ? (
        <select
          aria-label="Work stage"
          value={d.Progress}
          onChange={(e) =>
            send("progress", { Target: d.ID, Name: e.target.value })
          }
        >
          {progress.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      ) : (
        <em>{d.Progress}</em>
      ),
      <>
        {can("Admin") && (
          <button className="soft" onClick={() => open("Client access", d)}>
            Client access
          </button>
        )}
        {can("Sales") && d.Owner === s.me && (
          <button className="soft" onClick={() => open("Deal", d)}>
            Edit
          </button>
        )}
        {can("Finance") && (
          <button onClick={() => open("Draft", { DealID: d.ID })}>
            + Invoice
          </button>
        )}
      </>,
    );
  return (
    <>
      <div className="mobileTop">
        <Brand />
        <button
          aria-label={menu ? "Close menu" : "Open menu"}
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
      </div>
      <nav aria-label="Workspace" className={menu ? "expanded" : ""}>
        <Brand />
        <small>WORKSPACE</small>
        {visible.map(([n, I], i) => (
          <React.Fragment key={n}>
            {i > 0 && group(n) !== group(visible[i - 1][0]) && (
              <small>{group(n)}</small>
            )}
            <button
              key={n}
              aria-current={current === n ? "page" : undefined}
              className={current === n ? "selected" : ""}
              onClick={() => change(n)}
            >
              <I size={18} />
              {n}
            </button>
          </React.Fragment>
        ))}
        <footer>
          <button
            onClick={() => {
              setMenu(false);
              open("Change password");
            }}
          >
            Change password
          </button>
          {s.user.Name}
          <small>
            {s.user.Role} · {s.user.Team}
          </small>
          <button
            onClick={() => {
              setMenu(false);
              send("logout");
            }}
          >
            <LogOut size={16} />
            Sign out
          </button>
        </footer>
      </nav>
      <main>
        <header>
          <div>
            <small>SATHONATE / {current.toUpperCase()}</small>
            <h1>
              {current === "Overview" ? "Welcome, " + s.user.Name : current}
            </h1>
          </div>
          <button
            className="soft"
            aria-label="Refresh"
            onClick={() => send("read")}
          >
            <RefreshCw size={16} />
          </button>
        </header>
        {!modal && err && <aside>{err}</aside>}
        {current === "Security" && can("Sign") && (
          <SignatureDesk {...{ s, send, can }} />
        )}
        {current === "Security" && <Security {...{ s, field, form, send }} />}
        <Workspace
          {...{
            page: current,
            s,
            field,
            form,
            open,
            can,
            send,
            money,
            today,
            cents,
            visible,
            change,
            card,
            row,
          }}
        />
        <Production
          {...{
            page: current,
            s,
            field,
            form,
            open,
            can,
            send,
            money,
            today,
            cents,
            visible,
            change,
            card,
            row,
          }}
        />
        <Shop
          {...{
            page: current,
            s,
            field,
            form,
            open,
            can,
            send,
            money,
            today,
            cents,
            visible,
            change,
            card,
            row,
          }}
        />
        <Field
          {...{
            page: current,
            s,
            field,
            form,
            open,
            can,
            send,
            money,
            today,
            cents,
            visible,
            change,
            card,
            row,
          }}
        />
        <Stock
          {...{
            page: current,
            s,
            field,
            form,
            can,
            open,
            send,
            money,
            cents,
            today,
            row,
            card,
          }}
        />
        {current === "Management" && (
          <Management {...{ s, money, card, row }} />
        )}
        <Finance
          {...{
            page: current,
            s,
            field,
            form,
            can,
            open,
            send,
            money,
            cents,
            today,
            row,
            card,
          }}
        />
        <People
          {...{
            page: current,
            s,
            field,
            form,
            can,
            open,
            send,
            money,
            cents,
            today,
            row,
            card,
          }}
        />
        <Business
          {...{
            page: current,
            s,
            can,
            field,
            form,
            money,
            cents,
            today,
            send,
            open,
            card,
            row,
          }}
        />
        <Planning
          key={current}
          {...{ s, can, form, field, send, today, money, cents, page: current }}
        />
        <World {...{ s, can, form, field, send, today, open, page: current }} />
        <LocalTools
          {...{ s, send, can, field, form, money, today, page: current }}
        />
        <Workflow
          {...{ page: current, s, send, open, can, form, field, money }}
        />
        {current === "Overview" && (
          <Home
            {...{
              s,
              active,
              clock,
              open,
              change,
              visible,
              pipeline,
              clients,
              bills,
              leaves,
              money,
              date,
            }}
          />
        )}
        {current === "Attendance" && (
          <Corrections {...{ s, can, send, field, form, date }} />
        )}
        {current === "Attendance" && (
          <>
            {clock}{" "}
            {active && (
              <button className="soft" onClick={() => send("pause")}>
                Start break
              </button>
            )}{" "}
            {card("Breaks", [...(s.pauses || [])].reverse(), (p) =>
              row(p.Employee, date(p.Start), p.End ? date(p.End) : "On break"),
            )}
            <button onClick={() => open("Request leave")}>Request leave</button>
            {card("Shifts", [...shifts].reverse(), (l) =>
              row(
                l.Employee,
                date(l.Start),
                l.End ? date(l.End) : "On shift",
                l.End
                  ? Math.floor(
                      (Date.parse(l.End) - Date.parse(l.Start)) / 60000,
                    ) + " min"
                  : " ",
              ),
            )}
            {card("Leave requests", [...leaves].reverse(), (l) =>
              row(
                l.Employee,
                l.Start +
                  " → " +
                  l.End +
                  (l.Kind ? " · " + l.Kind + " · " + l.Days + " days" : ""),
                l.Status,
                can("People") &&
                  l.Employee !== s.me &&
                  l.Status === "Pending" &&
                  ["Approved", "Rejected"].map((a) => (
                    <button
                      key={a}
                      onClick={() =>
                        send(a, { Target: l.Employee, Start: l.Start })
                      }
                    >
                      {a === "Approved" ? "Approve" : "Reject"}
                    </button>
                  )),
              ),
            )}
          </>
        )}
        {["Quotes", "Forecast", "Work"].includes(current) && (
          <>
            {find}
            <Operations
              key={current}
              {...{ s, page: current, send, open, search }}
            />
          </>
        )}
        {current === "Sales" && (
          <LeadDesk key={s.version} {...{ s, send, own, money }} />
        )}
        {current === "Sales" && (
          <>
            <header>
              {find}
              <button onClick={() => open("Deal")}>+ New deal</button>
            </header>
            {card(
              "My deals",
              own.filter(meet),
              (d) =>
                row(
                  d.Client,
                  d.Project + " · " + (d.Next || d.Contact),
                  money(d.Value),
                  <>
                    <button className="soft" onClick={() => open("Message", d)}>
                      Message
                    </button>{" "}
                    <button className="soft" onClick={() => open("Deal", d)}>
                      {d.Stage} →
                    </button>
                  </>,
                ),
              "Create your first deal to start tracking opportunities.",
            )}
          </>
        )}
        {current === "Money" && <Renewals {...{ s, won, send, today, can }} />}
        {current === "Money" && (
          <>
            {find}
            {card(
              "Converted clients",
              clients.filter((c) =>
                won.some((d) => (d.AccountID || d.ID) === c && meet(d)),
              ),
              (c) =>
                row(
                  won.find((d) => (d.AccountID || d.ID) === c).Client,
                  won.filter((d) => (d.AccountID || d.ID) === c).length +
                    " projects",
                  can("Finance") &&
                    money(
                      won
                        .filter((d) => (d.AccountID || d.ID) === c)
                        .reduce((a, d) => a + d.Value, 0),
                    ),
                  <button onClick={() => open("Client", c)}>Open →</button>,
                ),
              "Mark a deal Won to see the client here.",
            )}
          </>
        )}
        {current === "Invoices" && (
          <Collections {...{ s, bills, money, today, date }} />
        )}
        {current === "Invoices" && (
          <>
            {find}
            {card(
              "Invoices",
              bills.filter(meet),
              invoice,
              "Open a client in Money to create an invoice.",
            )}
          </>
        )}
        {current === "People" && (
          <>
            <button onClick={() => open("Enroll employee")}>
              + Enroll employee
            </button>
            {card("Directory", Object.entries(s.users || {}), ([email, u]) =>
              row(
                u.Name,
                email + " · " + u.Team,
                u.Role,
                email !== s.me && (
                  <>
                    {!s.portals?.[email] && (
                      <button
                        onClick={() => open("Assignment", { ...u, email })}
                      >
                        Assign
                      </button>
                    )}
                    <button
                      className="soft"
                      onClick={() => send("toggle", { Target: email })}
                    >
                      {u.Disabled ? "Enable" : "Suspend"}
                    </button>
                  </>
                ),
              ),
            )}
          </>
        )}
        {current === "Access" && (
          <article>
            <label>
              Preview role access
              <select
                value={preview}
                onChange={(e) => previewRole(e.target.value)}
              >
                <option value="">Select a role</option>
                {Object.keys(s.roles).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            {preview && (
              <div aria-label="Visible modules">
                <p>
                  {modulesFor((k) => s.roles[preview]?.includes(k))
                    .filter((x) => x[2])
                    .map((x) => x[0])
                    .join(" · ")}
                </p>
                <small>
                  Module visibility only. Record ownership and approval checks
                  still apply.
                </small>
              </div>
            )}
          </article>
        )}
        {current === "Access" && <Assignment {...{ s, send }} />}
        {current === "Access" && (
          <>
            <button onClick={() => open("Role")}>+ Create role</button>
            {card("Role permissions", roles, (r) =>
              row(
                r,
                s.roles[r]?.join(" · ") || "Self service",
                <button onClick={() => open("Role", { Role: r })}>Edit</button>,
              ),
            )}
          </>
        )}
        {current === "Activity" && (
          <header>
            {find}
            <button
              onClick={() =>
                csv("activity", [
                  ["When", "User", "Action", "Target"],
                  ...(s.history || [])
                    .filter(meet)
                    .map((x: any) => [x.When, x.Who, x.Action, x.Target]),
                ])
              }
            >
              Export activity
            </button>
          </header>
        )}
        {current === "Activity" &&
          card(
            "Workspace history",
            [...(s.history || [])].filter(meet).reverse(),
            (e) => row(e.Action, e.Who + " · " + e.Target, date(e.When)),
          )}
      </main>
      {modal && (
        <div
          className="overlay"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <article className="dialog">
            <header>
              <h2>{title}</h2>
              <button
                className="soft"
                onClick={() => {
                  show(null);
                  error("");
                }}
              >
                Close
              </button>
            </header>
            {title === "Schedule shifts" && (
              <Schedule {...{ s, field, form }} />
            )}
            {title === "International draft" && (
              <ForeignForm {...{ s, x, form, field, today }} />
            )}
            {title === "Request leave" &&
              form(
                "leave",
                <>
                  {s.balances?.some(
                    (b: any) => b.Employee === s.me && b.Plan.Start,
                  ) && field("Name", "Paid", ["Paid", "Unpaid"], "Leave type")}
                  {field("Start", "", "date")}
                  {field("End", "", "date")}
                </>,
                "Submit",
              )}
            {title === "Enroll employee" &&
              form(
                "enroll",
                <>
                  {field("Name")}
                  {field("Email", "", "email")}
                  {field(
                    "Password",
                    "",
                    "password",
                    "Password · minimum 12 characters",
                  )}
                  {field("Team")}
                  {field("Role", "Employee", roles)}
                </>,
                "Enroll",
              )}
            {title === "Assignment" &&
              form(
                "assign",
                <>
                  {field("Team", x.Team)}
                  {field("Role", x.Role, roles)}
                </>,
                "Save",
                (v) => ({ ...v, Target: x.email }),
              )}
            {title === "Role" &&
              form(
                "role",
                <>
                  {x.Role ? <h3>{x.Role}</h3> : field("Role")}
                  <p>
                    Sales sees owned deals. Delivery sees all won projects.
                    Finance and Sign see all invoices. People can review
                    attendance and approve leave.
                  </p>
                  {[
                    "Sales",
                    "Delivery",
                    "Finance",
                    "Sign",
                    "People",
                    "Management",
                    "Payroll",
                    "Stores",
                    "Commerce",
                    "Dispatch",
                    "Field",
                  ].map((p) => (
                    <label key={p}>
                      <input
                        type="checkbox"
                        name="permissions"
                        value={p}
                        defaultChecked={s.roles[x.Role]?.includes(p)}
                      />
                      {p}
                    </label>
                  ))}
                </>,
                "Save permissions",
                (v, f) => ({
                  Role: x.Role || v.Role,
                  Permissions: f.getAll("permissions"),
                }),
              )}
            {title === "Change password" &&
              form(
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
            <Workspace
              {...{
                title,
                x,
                s,
                field,
                form,
                open,
                can,
                send,
                money,
                today,
                cents,
                visible,
                change,
                card,
                row,
              }}
            />
            <Production
              {...{
                title,
                x,
                s,
                field,
                form,
                open,
                can,
                send,
                money,
                today,
                cents,
                visible,
                change,
                card,
                row,
              }}
            />
            <Shop
              {...{
                title,
                x,
                s,
                field,
                form,
                open,
                can,
                send,
                money,
                today,
                cents,
                visible,
                change,
                card,
                row,
              }}
            />
            <Field
              {...{
                title,
                x,
                s,
                field,
                form,
                open,
                can,
                send,
                money,
                today,
                cents,
                visible,
                change,
                card,
                row,
              }}
            />
            <Stock
              {...{
                title,
                x,
                s,
                field,
                form,
                can,
                open,
                send,
                money,
                cents,
                today,
                row,
                card,
              }}
            />
            <Finance
              {...{
                title,
                x,
                s,
                field,
                form,
                can,
                open,
                send,
                money,
                cents,
                today,
                row,
                card,
              }}
            />
            <People
              {...{
                title,
                x,
                s,
                field,
                form,
                can,
                open,
                send,
                money,
                cents,
                today,
                row,
                card,
              }}
            />
            <Business
              {...{
                title,
                x,
                s,
                can,
                field,
                form,
                money,
                cents,
                today,
                send,
                open,
                card,
                row,
              }}
            />
            <Workflow
              {...{ title, x, s, send, open, can, form, field, money }}
            />
            <WorkForms {...{ title, x, form, field, s, send, busy }} />
            {["New quote", "Import payments"].includes(title) && err && (
              <aside>{err}</aside>
            )}
            {title === "Deal" &&
              form(
                "deal",
                <>
                  {x.Stage === "Won" ? (
                    <h3>
                      {x.Client} · {money(x.Value)}
                    </h3>
                  ) : (
                    <>
                      {field("Client", x.Client)}
                      {!x.ID && own.some((d) => d.Stage === "Won") && (
                        <label>
                          Customer account
                          <select name="AccountID" defaultValue="">
                            <option value="">New account</option>
                            {own
                              .filter((d) => d.Stage === "Won")
                              .map((d) => (
                                <option key={d.ID} value={d.ID}>
                                  {d.Client} · {d.Project} · {d.Contact}
                                </option>
                              ))}
                          </select>
                        </label>
                      )}
                      {field(
                        "LossReason",
                        x.LossReason,
                        "text",
                        "Reason if lost",
                        true,
                      )}
                      {field(
                        "Value",
                        (x.Value || 0) / 100,
                        "number",
                        "Contract value (INR)",
                      )}
                      {field("Stage", x.Stage || "Lead", stages)}
                    </>
                  )}
                  {field("Project", x.Project)}
                  {field("Contact", x.Contact, "text", "Billing contact", true)}
                  {field("Source", x.Source, "text", "Lead source", true)}
                  {field(
                    "CloseDate",
                    x.CloseDate,
                    "date",
                    "Expected close",
                    true,
                  )}
                  {field("Next", x.Next, "text", "Next action", true)}
                </>,
                "Save deal",
                (v) => ({
                  Deal: {
                    ...x,
                    ...v,
                    Value: v.Value === undefined ? x.Value : cents(v.Value),
                  },
                }),
              )}
            {title === "Client" && (
              <>
                <h2>{won.find((d) => (d.AccountID || d.ID) === x)?.Client}</h2>
                {can("Finance") && (
                  <AccountTotals {...{ won, bills, x, money, today }} />
                )}
                <Timeline {...{ s, won, x, date }} />
                {card(
                  "Work progress",
                  won.filter((d) => (d.AccountID || d.ID) === x),
                  project,
                )}
                {s.bills &&
                  card(
                    "Invoices",
                    bills.filter((b) =>
                      won.some(
                        (d) => d.ID === b.DealID && (d.AccountID || d.ID) === x,
                      ),
                    ),
                    invoice,
                  )}
                {err && <aside>{err}</aside>}
              </>
            )}
            {title === "Draft" &&
              form(
                "bill",
                <>
                  {field(
                    "Number",
                    x.Number ||
                      "SAT-" + String(bills.length + 1).padStart(4, "0"),
                  )}
                  <div className="grid">
                    {field("Date", x.Date || today(), "date")}
                    {field("Due", x.Due || today(), "date")}
                  </div>
                  {field(
                    "Description",
                    x.Description ||
                      won.find((d) => d.ID === x.DealID)?.Project,
                  )}
                  <div className="grid">
                    {x.QuoteID ? (
                      <p>Accepted quote · {money(x.Rate)}</p>
                    ) : (
                      <>
                        {field("Qty", x.Qty || 1, "number")}
                        {field(
                          "Rate",
                          (x.Rate || 0) / 100,
                          "number",
                          "Rate (₹)",
                        )}
                      </>
                    )}
                    {field(
                      "Discount",
                      (x.Discount || 0) / 100,
                      "number",
                      "Discount (₹)",
                    )}
                    {field("Tax", (x.Tax || 0) / 100, "number", "Tax (%)")}
                  </div>
                  <TaxFields {...{ x, s, field }} />
                  {field("Terms", x.Terms, "text", "Terms", true)}
                </>,
                "Save draft",
                (v) => ({
                  Bill: {
                    ...x,
                    ...v,
                    Qty: x.QuoteID ? 1 : +v.Qty,
                    Rate: x.QuoteID ? x.Rate : cents(v.Rate),
                    Discount: cents(v.Discount),
                    Tax: cents(v.Tax),
                    GST: {
                      BuyerGSTIN: v.BuyerGSTIN,
                      POS: v.POS,
                      BillingAddress: v.BillingAddress,
                      HSN: v.HSN,
                    },
                  },
                }),
              )}
            {title !== "Invoice" && (
              <Documents {...{ title, s, open, can, x, field, form }} />
            )}
            {title === "Invoice" && (
              <>
                <InvoicePaper {...{ x, s, money }} />
                <div className="controls">
                  <FrozenPDF {...{ x, s, send, can }} />
                  <Documents {...{ title, s, open, can, x, field, form }} />
                  <button onClick={() => window.print()}>
                    Print / Save PDF
                  </button>{" "}
                  {!x.Signer && can("Finance") && (
                    <button onClick={() => open("Draft", x)}>Edit draft</button>
                  )}
                  {!x.Signer && (
                    <p>
                      Revision {x.Revision || 1} ·{" "}
                      {x.ApprovedAt
                        ? "Approved by " + x.ApprovedBy
                        : "Awaiting finance review"}
                    </p>
                  )}
                  {!x.Signer && !x.ApprovedAt && can("Finance") && (
                    <button
                      onClick={() => send("approveInvoice", { Target: x.ID })}
                    >
                      Approve invoice
                    </button>
                  )}
                  {!x.Signer &&
                    (!s.hasStamp || x.ApprovedAt) &&
                    can("Sign") &&
                    form(
                      "sign",
                      <>
                        <p>
                          {s.hasStamp
                            ? "Locks this draft with the configured stamp and your signature."
                            : "Locks this draft with a sample stamp and typed signer name."}
                        </p>
                        {field("Password", "", "password")}
                      </>,
                      "Sign",
                      (v) => ({ ...v, Target: x.ID }),
                    )}
                  {x.Signer && (
                    <p>
                      Collected {money(x.Paid)} · Balance{" "}
                      {money(x.Total - x.Paid)}
                    </p>
                  )}
                  {x.Signer &&
                    can("Finance") &&
                    x.Total > x.Paid &&
                    form(
                      "pay",
                      field(
                        "Amount",
                        (x.Total - x.Paid) / 100,
                        "number",
                        "Receipt (₹)",
                      ),
                      "Record payment",
                      (v) => ({ Target: x.ID, Amount: cents(v.Amount) }),
                    )}
                </div>
              </>
            )}
          </article>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
