const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
async function run() {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
    });
    page.setDefaultTimeout(4500);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(process.argv[2]);
    await page.getByText("Create workspace", { exact: true }).waitFor();
    async function shot(name) {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: ".cache/" + name + ".png" });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
    }
    await shot("welcome");
    await page.fill("[name=Name]", "Priya");
    await page.fill("[name=Email]", "preview@example.org");
    await page.fill("[name=Password]", "test-only-password");
    await page.getByRole("button", { name: "Create workspace" }).click();
    await page.getByText("At a glance").waitFor();
    await shot("home");
    const click = async (name) =>
      page.getByRole("button", { name, exact: true }).click();
    const fill = async (name, value) =>
      page.locator('[name="' + name + '"]').fill(value);
    const select = async (name, value) =>
      page.locator('[name="' + name + '"]').selectOption(value);
    await click("India GST");
    await click("Supplier profile");
    await fill("LegalName", "Example Studio");
    await fill("Address", "Mumbai test office");
    await select("State", "27");
    await fill("GSTIN", "27AAPFU0939F1ZV");
    await click("Save profile");
    await page.getByRole("heading", { name: "Example Studio" }).waitFor();
    await click("Sales");
    await click("+ New deal");
    await fill("Client", "Test customer");
    await fill("Project", "Engineering");
    await fill("Contact", "Accounts desk");
    await select("Stage", "Won");
    await click("Save deal");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await click("Money");
    await click("Open →");
    await click("+ Invoice");
    await fill("Rate", "10000");
    await fill("Tax", "18");
    await fill("HSN", "998314");
    await fill("BillingAddress", "Pune");
    await select("POS", "27");
    await click("Save draft");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await click("Invoices");
    await click("Draft →");
    await page.getByRole("dialog").waitFor();
    assert.match(await page.getByRole("dialog").innerText(), /CGST/);
    assert.match(await page.getByRole("dialog").innerText(), /SGST/);
    await fill("Password", "test-only-password");
    await click("Sign");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await click("India GST");
    await page.getByText("₹900.00", { exact: true }).first().waitFor();
    await shot("gst");
    await click("Books");
    await shot("books");
    await click("Payroll");
    await click("Tax estimate");
    await fill("Gross", "1675000");
    await fill("Month", "2026-04");
    await click("Estimate tax");
    await page.getByText("₹1,24,800.00", { exact: true }).first().waitFor();
    await click("Close");
    await click("Overview");

    await page.setViewportSize({ width: 390, height: 844 });
    await shot("mobile");
    for (const name of [
      "Workspace",
      "Production",
      "Commerce",
      "Field service",
      "Security",
      "Ledger",
      "Employee hub",
      "Stores",
      "Books",
      "India GST",
      "Management",
      "Payroll",
      "Recruitment",
      "Automation",
      "Sales",
      "Invoices",
      "Work",
      "Expenses",
      "Access",
      "Timesheets",
      "People",
    ]) {
      await page.getByRole("button", { name: "Open menu" }).click();
      await page
        .locator("nav")
        .getByRole("button", { name, exact: true })
        .click();
      await page
        .getByRole("heading", { name, exact: true, level: 1 })
        .waitFor();
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
        name,
      );
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
