import React, { useState, useEffect } from "react";
export function download(
  file: string,
  data: string,
  type = "application/json",
) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function offline(v: any) {
  if (!/^[A-Z2-7a-z0-9]+$/.test(v.ID) || !Number.isInteger(v.Revision)) return;
  download(
    "visit-" + v.ID + ".html",
    `<!doctype html><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Offline worksheet</title><style>body{font:17px system-ui;margin:5%;color:#132e36}textarea{width:100%;font:inherit}button{background:#08695e;color:white;font:inherit;border:0;padding:14px;border-radius:10px}</style><h2>Sathonate · Offline worksheet</h2><p>Visit ${v.ID} · revision ${v.Revision}</p><p>Write the work performed. Export before closing. Import the result into this visit when back at the workstation.</p><textarea id="note" rows="10"></textarea><button id="save">Export notes</button><script>document.querySelector("#save").onclick=function(){const notes=document.querySelector("#note").value.trim();if(!notes)return;const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify({id:"${v.ID}",revision:${v.Revision},notes})],{type:"application/json"}));a.download="visit-${v.ID}.json";a.click()}<\/script>`,
    "text/html",
  );
}
function Worksheet({ x, field, form, can }: any) {
  const [notes, write] = useState(x.Notes || ""),
    [conflict, warn] = useState("");
  return (
    <>
      <p>
        {x.Title} · Revision {x.Revision}
      </p>
      <label>
        Import offline notes
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            try {
              const file = e.target.files?.[0];
              if (!file || file.size > 30000) throw Error();
              const v = JSON.parse(await file.text());
              if (v.id !== x.ID || typeof v.notes !== "string") throw Error();
              if (v.revision !== x.Revision) {
                warn(
                  "Different revision. Copy the changes you want to keep into the current worksheet.\n" +
                    v.notes,
                );
                return;
              }
              warn("");
              write(v.notes);
            } catch {
              warn("Select the JSON export for this visit.");
            }
          }}
        />
      </label>
      {conflict && <aside style={undefined}>{conflict}</aside>}
      {form(
        "worksheet",
        <>
          <label>
            Work notes · shared on submission
            <textarea
              name="Notes"
              required
              rows={5}
              value={notes}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          {field(
            "Name",
            "In progress",
            ["In progress", "Review"],
            "Status · Review sends to portal",
          )}
          {can("Stores") && !x.Part?.Qty && (
            <details>
              <summary>Consume a part from stock</summary>
              {field("SKU", "", "text", "SKU", true)}
              {field("Lot", "", "text", "Lot", true)}
              {field("Location", "", "text", "Warehouse", true)}
              {field("Qty", 0, "number", "Quantity")}
            </details>
          )}
        </>,
        "Save worksheet",
        (v: any) => ({
          Target: x.ID,
          Name: v.Name,
          Visit: {
            Revision: x.Revision,
            Notes: v.Notes,
            Location: v.Location,
            Part: { SKU: v.SKU, Lot: v.Lot, Qty: +v.Qty || 0 },
          },
        }),
      )}
    </>
  );
}
function Reminders({ list, me }: any) {
  const [active, set] = useState(false),
    [message, report] = useState("");
  useEffect(() => {
    if (!active) return;
    const notify = () => {
      const date = new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Asia/Kolkata",
      }).format(new Date());
      const pending = list.filter(
        (v: any) =>
          v.Employee === me &&
          v.Date <= date &&
          !["Review", "Signed"].includes(v.Status),
      );
      if (pending.length) {
        try {
          new Notification("Sathonate", {
            body:
              pending.length + " visits due. Open Field service for details.",
            tag: "visits",
          });
        } catch {
          report("Notifications unavailable on this browser.");
        }
      }
    };
    notify();
    const timer = setInterval(notify, 3600000);
    return () => clearInterval(timer);
  }, [active, list, me]);
  return (
    <>
      <button
        className="soft"
        onClick={async () => {
          if (active) {
            set(false);
            return;
          }
          try {
            if ((await Notification.requestPermission()) === "granted") {
              set(true);
              report("Reminders run while this page is open.");
            } else report("Notifications not allowed.");
          } catch {
            report("Notifications unavailable.");
          }
        }}
      >
        {active ? "Stop reminders" : "Enable visit reminders"}
      </button>
      <small>{message}</small>
    </>
  );
}
export function Field({
  s,
  page,
  title,
  x,
  can,
  field,
  form,
  open,
  today,
}: any) {
  const d = s.dispatch || {},
    fleet: any[] = d.Vehicles || [],
    list: any[] = d.Visits || [];
  if (title === "Vehicle")
    return form(
      "vehicle",
      <>
        {field("Plate", x.Plate)}
        {field("Name", x.Name)}
        {field("Due", x.Due, "date", "Next service date")}
        {field("Notes", x.Notes, "text", "Maintenance notes", true)}
      </>,
      "Save vehicle",
      (v: any) => ({ Vehicle: v }),
    );
  if (title === "Dispatch visit")
    return form(
      "visit",
      <>
        <label>
          Project
          <select name="DealID" required>
            {(s.fieldProjects || []).map((p: any) => (
              <option key={p.ID} value={p.ID}>
                {p.Client} · {p.Project}
              </option>
            ))}
          </select>
        </label>
        {field("Employee", "", s.technicians || [], "Technician")}
        {field("Kind", "Service", ["Service", "Repair", "Maintenance"])}
        {field("Title")}
        {field("Address")}
        {field("Date", today(), "date")}
        {field("Stop", 1, "number", "Route stop")}
        {field(
          "Vehicle",
          "",
          ["", ...fleet.map((v) => v.Plate)],
          "Vehicle if needed",
          true,
        )}
      </>,
      "Assign visit",
      (v: any) => ({ Visit: { ...v, Stop: +v.Stop } }),
    );
  if (title === "Worksheet") return <Worksheet {...{ x, can, form, field }} />;
  if (s.portal)
    return (
      <>
        {(s.visits || []).map((v: any) => (
          <article key={v.ID}>
            <h3>
              {v.Title} · {v.Date}
            </h3>
            <p>{v.Notes}</p>
            {v.Status === "Signed" ? (
              <em>Accepted by {v.Approval}</em>
            ) : (
              form(
                "customerReview",
                <>
                  {field(
                    "Name",
                    "",
                    ["Signed", "Changes requested"],
                    "Decision",
                  )}
                  {field("End", "", "text", "Full name and remarks")}
                </>,
                "Confirm decision",
                (a: any) => ({ ...a, Target: v.ID }),
              )
            )}
          </article>
        ))}
      </>
    );
  if (page !== "Field service") return null;
  return (
    <>
      {can("Dispatch") && (
        <>
          <button
            onClick={() => open("Dispatch visit")}
            disabled={!s.technicians?.length || !s.fieldProjects?.length}
          >
            + Dispatch visit
          </button>{" "}
          <button className="soft" onClick={() => open("Vehicle")}>
            + Vehicle
          </button>
          <small>Requires a won project and a user with Field access.</small>
          {fleet.map((v) => (
            <section key={v.ID}>
              {v.Plate} · {v.Name}
              <small>Service due {v.Due}</small>
              <button onClick={() => open("Vehicle", v)}>Service record</button>
            </section>
          ))}
        </>
      )}
      {can("Field") && <Reminders list={list} me={s.me} />}
      <article>
        <h3>Daily routes</h3>
        {!list.length && <p>No visits scheduled.</p>}
        {[...list]
          .sort(
            (a, b) =>
              a.Date.localeCompare(b.Date) ||
              a.Employee.localeCompare(b.Employee) ||
              a.Stop - b.Stop,
          )
          .map((v) => (
            <section key={v.ID}>
              <div>
                <small>
                  {v.Date} · {v.Employee} · {v.Vehicle}
                </small>
                <b>
                  {v.Stop}. {v.Title} · {v.Project}
                </b>
                <p>
                  {v.Address} · {v.Status}
                </p>
                <small>
                  {v.Notes} {v.Approval}
                </small>
              </div>
              {v.Employee === s.me &&
                !["Review", "Signed"].includes(v.Status) && (
                  <>
                    <button className="soft" onClick={() => offline(v)}>
                      Offline form
                    </button>
                    <button onClick={() => open("Worksheet", v)}>
                      Worksheet
                    </button>
                  </>
                )}
            </section>
          ))}
      </article>
    </>
  );
}
