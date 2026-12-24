const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
const [url, group] = process.argv.slice(2);
const password = "Synthetic-Only-8217",
  owner = "owner@example.org",
  employee = "staff@example.org",
  customer = "buyer@example.org";
const today = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Kolkata",
}).format(new Date());
const errors = [];
let browser,
  p,
  step = "";
function btn(name, scope = p) {
  return scope.getByRole("button", { name, exact: true });
}
function dialog() {
  return p.getByRole("dialog");
}
async function click(name, scope = p) {
  step = "click " + name;
  await btn(name, scope).click();
}
async function nav(name) {
  await click(name, p.locator("nav"));
  await p.getByRole("heading", { level: 1, name, exact: true }).waitFor();
}
async function fields(values, scope = p) {
  for (const [k, v] of Object.entries(values)) {
    step = "field " + k;
    const input = scope.locator('[name="' + k + '"]');
    if ((await input.evaluate((e) => e.tagName)) === "SELECT")
      await input.selectOption({ label: String(v) });
    else await input.fill(String(v));
  }
}
async function submit(name, scope = p, expected = 200) {
  step = "submit " + name;
  const [res] = await Promise.all([
    p.waitForResponse(
      (r) => r.url() === url + "/api" && r.request().method() === "POST",
    ),
    click(name, scope),
  ]);
  assert.equal(
    res.status(),
    expected,
    name + ": " + (res.ok() ? res.status() : (await res.text()).slice(0, 200)),
  );
  await res.finished();
  await p.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      ),
  );
}
async function modal(open, values, save) {
  await click(open);
  await fields(values, dialog());
  await submit(save, dialog());
  await dialog().waitFor({ state: "hidden" });
}
async function see(text, scope = p) {
  step = "see " + text;
  await scope
    .getByText(text, { exact: false })
    .filter({ visible: true })
    .first()
    .waitFor();
}
async function reload() {
  await p.reload();
  await see("At a glance");
}
async function login(email = owner, create = false) {
  p = await browser.newPage({ viewport: { width: 1350, height: 940 } });
  p.setDefaultTimeout(3800);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("Failed to load resource"))
      errors.push(m.text().slice(0, 200));
  });
  await p.goto(url);
  await fields({
    ...(create ? { Name: "Morgan" } : {}),
    Email: email,
    Password: password,
  });
  await submit(create ? "Create workspace" : "Sign in");
  await see(email === customer ? "Client portal" : "At a glance");
  return p;
}
async function staff(role = "Employee") {
  await nav("People");
  await modal(
    "+ Enroll employee",
    {
      Name: "Employee",
      Email: employee,
      Team: "Ops",
      Role: role,
      Password: password,
    },
    "Enroll",
  );
  await see(employee);
}
async function role(name, rights) {
  await nav("Access");
  await click("+ Create role");
  await fields({ Role: name }, dialog());
  for (const right of rights)
    await dialog()
      .locator('input[value="' + right + '"]')
      .check();
  await submit("Save permissions", dialog());
  await see(name);
}
async function deal(stage = "Won") {
  await nav("Sales");
  await modal(
    "+ New deal",
    {
      Client: "North",
      Project: "Website",
      Stage: stage,
      Contact: "Billing",
      Value: 10000,
      Source: "Referral",
      CloseDate: today,
    },
    "Save deal",
  );
}
async function portal() {
  await nav("Money");
  await p.getByText("Service renewals", { exact: false }).click();
  await p.getByLabel("Renewal date").fill(today);
  await submit("Save renewal");
  await see("Due soon");
  await click("Open →");
  await p.getByText("Stage history").click();
  await see("Planned", dialog());
  await modal(
    "Client access",
    { Email: customer, Password: password },
    "Create client login",
  );
}
async function people() {
  const admin = p;
  await role("Reviewer", ["People", "Payroll", "Finance", "Delivery"]);
  await staff("Reviewer");
  await nav("Recruitment");
  await modal(
    "Vacancy",
    { Position: "Designer", Team: "Design" },
    "Open vacancy",
  );
  await modal(
    "+ Add candidate",
    { Name: "Kiran", Email: "kiran@example.org", Position: "Designer" },
    "Save candidate",
  );
  await modal("Interview", { Amount: "5", Name: "Excellent" }, "Save score");
  await modal("Offer", { Name: "Offer-1", Start: today }, "Save offer");
  await modal(
    "Enroll hire",
    { Team: "Design", Password: password },
    "Create employee account",
  );
  await nav("People");
  await see("kiran@example.org");
  await nav("Payroll");
  await nav("Attendance");
  await p.getByText("Configure leave accrual").click();
  await fields(
    { Email: employee, Schedule: "All days", Monthly: 2, Opening: 2, Carry: 3 },
    p.locator("details").filter({ hasText: "Configure leave accrual" }),
  );
  await submit("Save leave plan");
  await see("4 days available");
  await nav("Payroll");
  await click("+ Pay draft");
  await fields({ Employee: "kiran@example.org", Base: 20000 }, dialog());
  await dialog().locator("summary").click();
  await fields(
    {
      Country: "IN",
      Region: "MP",
      PFMode: "12%",
      PFWage: 15000,
      EPSWage: 15000,
      ESIMode: "Covered",
      ESIWage: 20000,
      PT: 100,
      Review: "Reviewed",
    },
    dialog(),
  );
  await submit("Save draft", dialog());
  await see("17,950");
  const reviewer = await login(employee);
  await nav("Payroll");
  await submit("Approve");
  await modal("Settlement", { End: "PAY1" }, "Record settlement");
  await p.getByText("Monthly payroll register").click();
  const payExport = p.waitForEvent("download");
  await click("Export payroll register");
  assert.match(
    require("fs").readFileSync(await (await payExport).path(), "utf8"),
    /17950/,
  );
  await nav("Attendance");
  await submit("Clock in");
  await submit("Start break");
  await reload();
  await nav("Attendance");
  await submit("End break");
  await submit("Clock out");
  await p.getByText("Report a missed shift").click();
  await fields(
    {
      Start: "2025-02-01T09:30",
      End: "2025-02-01T17:30",
      Name: "Missed punches",
    },
    p.locator("details").filter({ hasText: "Report a missed shift" }),
  );
  await submit("Submit missed shift");
  await see("Missed punches");
  await modal("Request leave", { Start: today, End: today }, "Submit");
  await see("3 days available");
  const other = today.slice(0, 8) + (today.endsWith("01") ? "02" : "01");
  await modal(
    "Request leave",
    { Name: "Unpaid", Start: other, End: other },
    "Submit",
  );
  await see("Unpaid");
  await nav("Expenses");
  await modal(
    "+ Claim expense",
    { Reference: "RCPT1", Description: "Travel by train", Amount: 250 },
    "Submit claim",
  );
  await nav("Employee hub");
  await modal(
    "New record",
    { Kind: "Travel", Title: "Visit", Body: "Client meeting" },
    "Save record",
  );
  p = admin;
  await reload();
  await nav("Attendance");
  await submit("Approve shift");
  await see("480 min");
  for (const kind of ["Unpaid", "Paid"])
    await submit(
      "Approve",
      p
        .locator("section")
        .filter({ hasText: kind + " · 1 days" })
        .filter({ hasText: "Pending" })
        .first(),
    );
  await nav("Payroll");
  await click("+ Pay draft");
  await fields({ Employee: employee, Base: 30000, Divisor: 30 }, dialog());
  await dialog().locator("summary").click();
  await fields(
    {
      Country: "IN",
      Region: "KA",
      PFMode: "None",
      ESIMode: "None",
      Review: "Sample",
    },
    dialog(),
  );
  await submit("Save draft", dialog());
  await see("29,000");
  await p.getByText("Prepare next month", { exact: true }).click();
  await submit("Create next drafts");
  await p.getByText("Monthly payroll register", { exact: true }).click();
  await see("Pay reduction ₹1,000.00");
  await nav("Attendance");
  await see("Approved");
  await nav("Employee hub");
  await modal("Respond", { End: "Confirmed" }, "Save response");
  await see("Confirmed");
  await click("Library");
  await modal(
    "New record",
    { Kind: "Policy", Title: "Remote work", Body: "Review policy" },
    "Save record",
  );
  await nav("Expenses");
  await submit("Approve");
  await submit("Record reimbursement");
  await see("Reimbursed");
  await nav("Ledger");
  await see("Salary payable");
  p = reviewer;
  await reload();
  await nav("Employee hub");
  await click("Library");
  await submit("Acknowledge");
  await login("kiran@example.org");
  await nav("Employee hub");
  await click("My records");
  await click("Payslip");
  await see("17,950", dialog());
}
async function sales() {
  const admin = p;
  await staff("Delivery");
  await nav("Security");
  for (const [label, k] of [
    ["Company stamp", "Stamp"],
    ["My signature", "Signature"],
  ]) {
    const box = p
      .locator("details")
      .filter({ has: p.getByText(label, { exact: false }) })
      .last();
    await box.locator("summary").click();
    await box.getByLabel(k + " PNG").setInputFiles({
      name: "test.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
        "base64",
      ),
    });
    await box.locator("input[type=password]").fill(password);
    await submit("Save " + k.toLowerCase(), box);
    await see(label + " · Configured");
  }
  await nav("Automation");
  await modal(
    "+ New rule",
    { Title: "Welcome call", Trigger: "Deal won" },
    "Create rule",
  );
  await modal(
    "+ New rule",
    {
      Trigger: "New deal",
      Title: "Call {client}",
      Source: "Referral",
      Minimum: 100,
      Action: "Notify owner",
    },
    "Create rule",
  );
  await modal(
    "+ New rule",
    { Trigger: "New deal", Title: "Delayed follow up", Delay: 2 },
    "Create rule",
  );
  await deal("Qualified");
  await click("Overview");
  await see("Call North");
  await submit("Dismiss");
  await nav("Automation");
  await see("Scheduled");
  await submit("Cancel action");
  await see("Cancelled");
  await nav("Workspace");
  await modal(
    "Log call",
    { Start: today + "T10:30", Name: "Connected", End: "Requested portfolio" },
    "Record call",
  );
  await p.getByText("Contact history", { exact: true }).click();
  await see("Requested portfolio");
  if (process.env.ERP_MODEL_TEST === "1") {
    await click("Summary");
    await p.getByLabel("Review draft").waitFor({ timeout: 65000 });
    assert.ok((await p.getByLabel("Review draft").inputValue()).trim());
  }
  await nav("Forecast");
  await see("3,000");
  await nav("Quotes");
  await click("+ New quote");
  await fields({ expires: "2099-12-31" });
  await p.locator(".quoteLine input").first().fill("Design");
  await p.locator(".quoteLine input[step]").fill("10000");
  await submit("Save quote", dialog());
  await modal(
    "Record acceptance",
    { Evidence: "Signed agreement" },
    "Convert to client",
  );
  await nav("Work");
  await see("Welcome call");
  await p.getByText("Project dependencies", { exact: true }).click();
  const req = p.waitForResponse((r) => r.url() === url + "/api");
  await p
    .getByLabel("Prerequisite for Welcome call")
    .selectOption({ label: "Confirm scope and schedule kickoff" });
  assert.equal((await req).status(), 200);
  await reload();
  await nav("Work");
  await p.getByText("Project dependencies", { exact: true }).click();
  assert.equal(
    await p
      .getByLabel("Prerequisite for Welcome call")
      .locator("option:checked")
      .innerText(),
    "Confirm scope and schedule kickoff",
  );
  await portal();
  await nav("Invoices");
  await click("Create invoice");
  await submit("Save draft", dialog());
  await click("Draft →");
  await submit("Approve invoice", dialog());
  await click("Draft →");
  await fields({ Password: password }, dialog());
  await submit("Sign", dialog());
  await click("Signed →");
  async function frozen() {
    const item = p.waitForEvent("download");
    await click("Download archived PDF", dialog());
    const raw = require("node:fs").readFileSync(await (await item).path());
    assert.equal(raw.subarray(0, 5).toString(), "%PDF-");
    assert.ok(raw.length > 10000);
    return raw;
  }
  const archived = await frozen();
  await fields({ Amount: 2500 }, dialog());
  await submit("Record payment", dialog());
  await p.getByText("Payment history", { exact: true }).click();
  await see("2,500");
  await see("Receivables aging · ₹7,500");
  await nav("Management");
  await see("North");
  await login(customer);
  await see("7,500");
  await click("View invoice");
  assert.ok(archived.equals(await frozen()));
  await see("INVOICE", dialog());
  for (const name of ["Company stamp", "Signer signature", "Sathonate"]) {
    const im = dialog().getByAltText(name);
    await im.waitFor();
    assert.ok(
      await im.evaluate(async (el) => {
        await el.decode();
        return el.naturalWidth > 0;
      }),
    );
  }
  await p.emulateMedia({ media: "print" });
  assert.ok(await dialog().isVisible());
  const pdf = await p.pdf({ format: "A4" });
  assert.ok(pdf.length > 10000);
  await p.emulateMedia({ media: "screen" });
  await click("Close invoice");
  await fields({ Name: "Please update header" });
  await submit("Submit ticket");
  await login(employee);
  await nav("Work");
  await see("Please update header");
  const ticket = p
    .locator("section")
    .filter({ hasText: "Please update header" });
  await click("Log time", ticket);
  await fields({ Minutes: 35, Notes: "Header fixed" }, dialog());
  await submit("Save entry", dialog());
  await click("Open →", ticket);
  await fields({ Name: "Done", Resolution: "Resolved" }, dialog());
  await submit("Update", dialog());
  p = admin;
  await reload();
  await nav("Timesheets");
  await submit("Approve");
  await see("Header fixed");
  await nav("Activity");
  await see("reviewTime");
  await p.getByPlaceholder("Search records").fill("reviewTime");
  const download = p.waitForEvent("download");
  await click("Export activity");
  const data = require("node:fs").readFileSync(
    await (await download).path(),
    "utf8",
  );
  assert.match(data, /reviewTime/);
  assert.doesNotMatch(data, /contactLog/);
}
async function stock() {
  const admin = p;
  await role("Supply", ["Stores", "Field"]);
  await staff("Supply");
  await nav("Stores");
  await modal(
    "+ Request purchase",
    {
      SKU: "RAW",
      Description: "Sheet",
      Vendor: "First",
      Location: "HQ",
      Quantity: 4,
      UnitPrice: 100,
    },
    "Submit request",
  );
  await p.getByText("Compare vendor quotes").click();
  await modal(
    "Add supplier",
    { Vendor: "Second", Cost: 90, Notes: "On time" },
    "Record quote",
  );
  const tech = await login(employee);
  await nav("Stores");
  await p.getByText("Compare vendor quotes").click();
  await submit("Approve supplier");
  await modal(
    "Receive",
    { Lot: "R1", Received: 2, Reference: "FIRST" },
    "Confirm receipt",
  );
  await modal(
    "Receive",
    { Lot: "R1", Received: 2, Reference: "SECOND" },
    "Confirm receipt",
  );
  await nav("Production");
  await modal(
    "+ Bill of materials",
    { SKU: "KIT", Description: "Widget", part0: "RAW", lot0: "R1", qty0: 2 },
    "Save revision",
  );
  await modal(
    "Plan order",
    { Location: "HQ", Lot: "K1", Qty: 2 },
    "Plan order",
  );
  await submit("Consume parts & submit");
  p = admin;
  await reload();
  await nav("Production");
  await modal("Inspect", { End: "Conforms" }, "Submit inspection");
  await nav("Stores");
  await see("K1");
  await deal();
  await portal();
  await nav("Commerce");
  await modal(
    "+ New listing",
    {
      Title: "Starter",
      Description: "Assembly",
      Price: 350,
      SKU: "KIT",
      Location: "HQ",
      Lot: "K1",
    },
    "Publish locally",
  );
  await nav("Field service");
  await modal(
    "+ Vehicle",
    { Plate: "V-01", Name: "Van", Due: "2099-12-31" },
    "Save vehicle",
  );
  await modal(
    "+ Dispatch visit",
    {
      Employee: employee,
      Title: "Install",
      Address: "Office",
      Vehicle: "V-01",
    },
    "Assign visit",
  );
  p = tech;
  await reload();
  await nav("Field service");
  await click("Worksheet");
  await dialog().locator("summary").click();
  await fields(
    {
      Notes: "Installed",
      Name: "Review",
      SKU: "KIT",
      Location: "HQ",
      Lot: "K1",
      Qty: 1,
    },
    dialog(),
  );
  await submit("Save worksheet", dialog());
  await login(customer);
  await see("Installed");
  await fields({ End: "Accepted by client" });
  await submit("Confirm decision");
  await submit("Reserve");
  await see("Reserved");
  p = admin;
  await reload();
  await nav("Commerce");
  await modal("Paid", { End: "Payment A" }, "Record paid");
  await modal("Shipped", { End: "TRK1" }, "Record shipped");
  await modal("Refunded", { End: "Refund A" }, "Record refunded");
  await nav("Stores");
  await see("K1 · 1 units");
  await nav("Field service");
  await see("Accepted by client");
}
async function finance() {
  await nav("Books");
  await click("Accounts");
  await modal(
    "New account",
    { Name: "Capital", Target: "Equity" },
    "Create account",
  );
  await modal(
    "Journal entry",
    { Reference: "Seed", Debit: "Cash", Credit: "Capital", Amount: 100000 },
    "Post entry",
  );
  await click("Bank");
  await modal(
    "Match statement",
    { Reference: "TX100", Amount: 100000 },
    "Match entry",
  );
  await click("Payables");
  await modal("Set budget", { Center: "Ops", Limit: 20000 }, "Save budget");
  await modal(
    "Vendor invoice",
    { Vendor: "Supplies", Reference: "V001", Center: "Ops", Amount: 2000 },
    "Record bill",
  );
  await modal("Record settlement", { Amount: 2000 }, "Record payment");
  await see("18,000");
  await click("Assets");
  await modal(
    "Buy asset",
    { Name: "Laptop", Code: "L001", Center: "Ops", Cost: 12000, Months: 12 },
    "Record purchase",
  );
  await submit("Post next month");
  await see("11,000");
  await modal("Allocate asset", { Email: owner }, "Update assignment");
  await nav("Employee hub");
  await click("My records");
  await see("Laptop");
  await nav("Ledger");
  await see("Depreciation expense");
  const dl = p.waitForEvent("download");
  await click("Export journal");
  const csv = require("node:fs").readFileSync(await (await dl).path(), "utf8");
  assert.match(csv, /V001/);
  await nav("Books");
  await click("Statements");
  await see("86,000");
}
async function access() {
  const admin = p;
  await staff("Sales");
  await nav("Sales");
  await p.getByText("Import or export leads").click();
  await p
    .getByLabel("Lead rows")
    .fill(
      "Client,Project,Contact,Source,Value INR\nMaple,Launch,Chris,Web,12000\nCedar,Review,Lee,Web,500",
    );
  await submit("Preview leads");
  await submit("Import 2 leads");
  await reload();
  await nav("Sales");
  await see("Maple");
  await p.getByText("Import or export leads").click();
  await p
    .getByLabel("Lead rows")
    .fill(
      "Client,Project,Contact,Source,Value INR\nMAPLE,Launch,Chris,Web,12000",
    );
  await submit("Preview leads", p, 400);
  await see("duplicates a client");
  await nav("Access");
  await p.getByLabel("Preview role access").selectOption("Sales");
  const scope = await p.getByLabel("Visible modules").innerText();
  assert.match(scope, /Forecast/);
  assert.doesNotMatch(scope, /Payroll/);
  await p.getByText("Transfer sales ownership").click();
  await p.getByLabel("New owner of Launch").selectOption(employee);
  await submit("Transfer", p.locator("section").filter({ hasText: "Maple" }));
  await nav("Sales");
  assert.equal(await p.getByText("Maple", { exact: true }).count(), 0);

  await click("Overview");
  await click("Customize");
  await dialog().locator('[value="Sales"]').uncheck();
  await submit("Save overview", dialog());
  await reload();
  assert.equal(await p.getByText("Open deals", { exact: true }).count(), 0);
  await nav("Workspace");
  await click("+ Design page");
  await dialog().getByLabel("Page name").fill("Daily");
  await dialog().getByLabel("Button label").fill("Pipeline");
  await dialog().getByLabel("Destination").selectOption("Invoices");
  await submit("Save draft", dialog());
  await submit("Publish");
  await see("Published");
  const limited = await login(employee);
  await nav("Sales");
  await see("Maple");
  assert.equal(await btn("Payroll").count(), 0);
  await nav("Workspace");
  assert.equal(await btn("Pipeline").count(), 0);
  p = admin;
  await nav("People");
  await submit("Suspend");
  p = limited;
  await p.reload();
  await see("Welcome back");
  p = admin;
  await submit("Enable");
  await nav("Security");
  await submit("Sign out other sessions");
  await see("active sessions");
}
async function world() {
  const admin = p,
    cover = "cover@example.org";
  await staff();
  await modal(
    "+ Enroll employee",
    {
      Name: "Cover",
      Email: cover,
      Team: "Ops",
      Role: "Employee",
      Password: password,
    },
    "Enroll",
  );
  await nav("Attendance");
  await modal(
    "Schedule shifts",
    {
      Employee: employee,
      Zone: "America/New_York",
      Location: "Remote",
      Start: "2090-05-05T22:00",
      End: "2090-05-06T06:00",
      Break: 30,
      Repeat: "Weekly",
      Count: 2,
    },
    "Publish shifts",
  );
  await see("2090-05-12");
  const worker = await login(employee);
  await nav("Attendance");
  await p.locator("summary").filter({ hasText: "2090-05-05" }).click();
  await see("Planned 450");
  await p.getByLabel("Covering employee").first().fill(cover);
  await submit("Request cover");
  await login(cover);
  await nav("Attendance");
  await p.locator("summary").filter({ hasText: "2090-05-05" }).click();
  await submit("Accept cover");
  p = admin;
  await reload();
  await nav("Attendance");
  await p.locator("summary").filter({ hasText: "2090-05-05" }).click();
  await submit("Approve cover");
  await see("2090-05-05 22:00 · " + cover);
  await nav("Payroll");
  await click("International draft");
  await fields(
    {
      Employee: employee,
      Country: "US",
      Region: "Sample",
      Currency: "USD",
      FX: "83.25",
      Reference: "Synthetic rate",
      Salary: 3000,
      Allowance: 500,
      EmployeeShare: 75,
      Employer: 90,
      Review: "Synthetic policy",
    },
    dialog(),
  );
  await click("Add band", dialog());
  await fields({ limit0: 1000, rate0: 10, rate1: 20 }, dialog());
  await submit("Save international draft", dialog());
  await see("USD 2525.00");
  const dl = p.waitForEvent("download");
  await click("Export international register");
  assert.match(
    require("fs").readFileSync(await (await dl).path(), "utf8"),
    /210206.25/,
  );
  await nav("People");
  await role("Pay reviewer", ["Payroll"]);
  await nav("People");
  await click("Assign", p.locator("section").filter({ hasText: cover }));
  await fields({ Role: "Pay reviewer" }, dialog());
  await submit("Save", dialog());
  await login(cover);
  await nav("Payroll");
  await submit("Approve");
  await modal("Settlement", { End: "FX1" }, "Record settlement");
  p = worker;
  await reload();
  await nav("Employee hub");
  await click("My records");
  await click("Payslip");
  await see("USD 2525.00", dialog());
}
async function planning() {
  const admin = p;
  await staff("Sales");
  await nav("Access");
  async function expand(name) {
    const summary = p.locator("summary").filter({ hasText: name }).first();
    await summary.click();
    return summary.locator("..");
  }
  let box = await expand("Monthly sales targets");
  await fields({ Email: employee, Amount: 10000 }, box);
  await submit("Save target", box);
  await nav("Employee hub");
  box = await expand("Onboarding and exit");
  await fields({ Email: employee, Name: "Read handbook" }, box);
  await submit("Assign checklist task", box);
  await login(employee);
  await expand("My calendar");
  await see("Read handbook");
  await submit("Save calendar month");
  await nav("Employee hub");
  await expand("Onboarding and exit");
  await submit("Complete task");
  await deal();
  box = await expand("Account contacts");
  await fields({ Name: "Pat", Email: "pat@example.org" }, box);
  await submit("Add contact", box);
  await submit("Mark do not contact");
  await see("Do not contact");
  await nav("Forecast");
  await see("Quota by expected close month");
  p = admin;
  await reload();
  await nav("Employee hub");
  await expand("Onboarding and exit");
  await submit("Verify completion");
  await see("Verified by");
}
async function main() {
  const launch = () => chromium.launch({ channel: "msedge", headless: true });
  try {
    browser = await launch();
  } catch (e) {
    if (
      !String(e).includes(
        "browserType.launch: Target page, context or browser has been closed",
      )
    )
      throw e;
    console.warn("Edge exited during startup. Retrying launch once.");
    await new Promise((resolve) => setTimeout(resolve, 1000));
    browser = await launch();
  }
  try {
    await login(owner, true);
    await { people, stock, sales, access, finance, world, planning }[group]();
    assert.deepEqual(errors, []);
  } catch (e) {
    console.error(
      group,
      step,
      String(e).slice(0, 500),
      await p
        .locator("body")
        .innerText()
        .then((t) => t.slice(-540)),
    );
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
