import React from "react";
import {
  ArrowUpRight,
  Clock3,
  BriefcaseBusiness,
  Users,
  Receipt,
  CalendarDays,
  SlidersHorizontal,
  CheckCheck,
  ArrowRight,
} from "lucide-react";
export function Brand() {
  return (
    <div className="brand">
      <img src="/mark.png" alt="" width="38" height="38" />
      Sathonate
    </div>
  );
}
export function Landscape() {
  return (
    <svg
      className="land"
      viewBox="0 0 720 360"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#252b56" />
          <stop offset=".78" stopColor="#86c4eb" />
        </linearGradient>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#fff4c8" />
          <stop offset="1" stopColor="#ffd7a1" />
        </linearGradient>
      </defs>
      <path fill="url(#sky)" d="M0 0H720V360H0Z" />
      <circle cx="535" cy="160" r="66" fill="url(#sun)" />
      {[90, 113, 136, 159].map((r) => (
        <circle
          key={r}
          cx="535"
          cy="160"
          r={r}
          fill="none"
          stroke="#ffffff27"
        />
      ))}
      <path
        fill="#88a6df"
        d="M0 220L160 130 250 201 322 154 347 164 389 132 490 207 590 165 720 221V360H0Z"
      />
      <path
        fill="#716cc0"
        d="M0 176L170 245 253 215 364 241 490 202 542 215 664 142 720 156V360H0Z"
      />
      <path
        fill="#47478b"
        d="M0 138L94 189 177 191 272 239 336 250 459 288 617 245 720 190V360H0Z"
      />
      <path fill="#333766" d="M0 225Q190 220 430 345Q610 257 720 266V360H0Z" />
      {Array.from({ length: 65 }, (_, i) => {
        const x = 10 + i * 11,
          h = 12 + Math.sin(i * i) * 8 + Math.abs(x - 430) * 0.13,
          y = 278 - 60 * Math.cos(x / 145);
        return (
          <path
            key={i}
            fill="#232750"
            d={
              "M" +
              x +
              " " +
              y +
              "l-" +
              h * 0.24 +
              " " +
              h +
              "h" +
              h * 0.48 +
              "Z"
            }
          />
        );
      })}
      <path fill="#1a2143" d="M0 270Q200 259 390 355Q580 292 720 302V360H0Z" />
    </svg>
  );
}
export function Home({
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
}: any) {
  const show = (k: string) =>
    !s.hidden?.includes(k) && visible.some(([n]: any) => n === k);
  const list = (s.ops.Work || [])
    .filter((w: any) => w.Status !== "Done")
    .sort((a: any, b: any) => a.Due.localeCompare(b.Due));
  const now = new Date(),
    day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
      now,
    );
  const unpaid = bills
    .filter((b: any) => b.Signer && b.Paid < b.Total)
    .sort((a: any, b: any) => a.Due.localeCompare(b.Due));
  const stats: any[] = [
    ["Sales", "Open deals", pipeline.length, BriefcaseBusiness],
    ["Money", "Clients", clients.length, Users],
    [
      "Invoices",
      "Outstanding",
      money(unpaid.reduce((a: number, b: any) => a + b.Total - b.Paid, 0)),
      Receipt,
    ],
    [
      "Attendance",
      "Pending leave",
      leaves.filter((l: any) => l.Status === "Pending").length,
      CalendarDays,
    ],
  ];
  return (
    <>
      <article className="hero">
        <Landscape />
        <div className="heroText">
          <small>
            <Clock3 size={15} />
            {now.toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </small>
          <h2>
            {s.pauses?.some((p: any) => p.Employee === s.me && !p.End)
              ? "On break"
              : active
                ? "On shift since " + date(active.Start)
                : "Ready for your day?"}
          </h2>
          {clock}
        </div>
      </article>
      <header className="subhead">
        <h3>At a glance</h3>
        <button className="soft" onClick={() => open("Customize")}>
          <SlidersHorizontal size={15} /> Customize
        </button>
      </header>
      <div className="grid stats">
        {stats
          .filter(([k]) => show(k))
          .map(([k, n, v, I]) => (
            <button key={k} onClick={() => change(k)}>
              <span>
                <I size={17} />
                {n}
                <ArrowUpRight size={15} />
              </span>
              <strong>{v}</strong>
            </button>
          ))}
      </div>
      <div className="panels">
        {show("Work") && (
          <article>
            <header>
              <h3>Up next</h3>
              <button className="link" onClick={() => change("Work")}>
                All work <ArrowRight size={14} />
              </button>
            </header>
            {!list.length && (
              <div className="empty">
                <CheckCheck />
                No open tasks
              </div>
            )}
            {list.slice(0, 5).map((w: any) => (
              <section key={w.ID}>
                <div>
                  {w.Title}
                  <small>
                    {w.Kind} · {w.Priority}
                  </small>
                </div>
                <em className={w.Due < day ? "late" : ""}>
                  {w.Due === day ? "Today" : w.Due}
                </em>
              </section>
            ))}
          </article>
        )}
        {show("Sales") && (
          <article>
            <header>
              <h3>Sales pipeline</h3>
              <button className="link" onClick={() => change("Sales")}>
                Sales <ArrowRight size={14} />
              </button>
            </header>
            {["Lead", "Qualified", "Proposal", "Negotiation"].map((stage) => {
              const a = pipeline.filter((d: any) => d.Stage === stage);
              return (
                <div className="bar" key={stage}>
                  <span>
                    {stage} · {a.length}
                  </span>
                  <b>
                    {money(a.reduce((n: number, d: any) => n + d.Value, 0))}
                  </b>
                  <progress max={pipeline.length || 1} value={a.length} />
                </div>
              );
            })}
          </article>
        )}
        {show("Invoices") && unpaid.length > 0 && (
          <article>
            <h3>Collections</h3>
            {unpaid.slice(0, 5).map((b: any) => (
              <section key={b.ID}>
                <div>
                  {b.Client}
                  <small>
                    {b.Number} · Due {b.Due}
                  </small>
                </div>
                <button className="soft" onClick={() => open("Invoice", b)}>
                  {money(b.Total - b.Paid)}
                </button>
              </section>
            ))}
          </article>
        )}
      </div>
    </>
  );
}
