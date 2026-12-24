const { JSDOM } = require("jsdom"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const dom = new JSDOM('<div id="root"></div>', {
  url: process.argv[2],
  runScripts: "outside-only",
});
const w = dom.window,
  d = w.document;
let cookie = "";
w.fetch = async (_, options) => {
  const res = await fetch(process.argv[2], {
    ...options,
    headers: { ...options.headers, Cookie: cookie },
  });
  if (res.headers.has("set-cookie"))
    cookie = res.headers.get("set-cookie").split(";")[0];
  return res;
};
w.eval(fs.readFileSync(process.env.UI_BUNDLE || "dist/app.js", "utf8"));
async function until(fn) {
  for (let i = 0; i < 160; i++) {
    const result = fn();
    if (result) return result;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw Error("Timed out " + fn + " " + d.body.textContent);
}
const button = (label) =>
  [...d.querySelectorAll("button")].find(
    (b) => b.textContent.trim() === label && !b.disabled,
  );
async function click(label) {
  const b = await until(() => button(label));
  b.click();
}
async function fill(selector, value) {
  const input = await until(() => d.querySelector(selector));
  Object.getOwnPropertyDescriptor(
    w.HTMLInputElement.prototype,
    "value",
  ).set.call(input, value);
  input.dispatchEvent(new w.Event("input", { bubbles: true }));
}
async function test() {
  await fill("[name=Name]", "Example");
  await fill("[name=Email]", "example@example.org");
  await fill("[name=Password]", "test-only-password");
  await click("Create workspace");
  await click("Sales");
  await click("+ New deal");
  await fill("[name=Client]", "North");
  await fill("[name=Project]", "Site");
  await fill("[name=Contact]", "Buyer");
  await click("Save deal");
  await until(() => button("Lead →"));
  await click("Quotes");
  await click("+ New quote");
  await fill("[name=expires]", "2099-01-01");
  await fill(".quoteLine input", "Design");
  await fill(".quoteLine input[step]", "100");
  await click("Save quote");
  await click("Record acceptance");
  await fill("[name=Evidence]", "Test approval");
  await click("Convert to client");
  await until(() => d.body.textContent.includes("Accepted"));
  await click("Work");
  await until(() => d.body.textContent.includes("Confirm scope"));
  await click("Money");
  await until(() => button("Open →"));
  assert.match(d.body.textContent, /North/);
  await click("Invoices");
  await click("Create invoice");
  await click("Save draft");
  await click("Draft →");
  assert.match(d.body.textContent, /Design/);
  await click("Close");
  await click("Expenses");
  await click("+ Claim expense");
  await fill("[name=Reference]", "SMOKE");
  await fill("[name=Description]", "Train fare");
  await fill("[name=Amount]", "180");
  await click("Submit claim");
  await until(
    () => d.body.textContent.includes("Train fare") && !d.querySelector("form"),
  );
  await click("Payroll");
  await click("+ Pay draft");
  await fill("[name=Base]", "10000");
  await click("Save draft");
  await until(() => d.body.textContent.includes("Net "));
  w.close();
}
test().catch((e) => {
  console.error(e);
  process.exit(1);
});
