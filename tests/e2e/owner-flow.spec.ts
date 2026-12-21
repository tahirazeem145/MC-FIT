import { test, expect } from "@playwright/test";

function randomIndianPhone() {
  const rest = Math.floor(100000000 + Math.random() * 900000000);
  return `9${rest}`;
}

test.describe("Owner Flow & Financial Integrity", () => {
  test("Owner can complete member registration with 3M plan and partial payment in one workflow, collect remaining UPI balance, and download PDF receipt", async ({
    page,
  }) => {
    const phone = randomIndianPhone();
    const memberName = `Viraj Test ${phone.slice(-4)}`;

    // 1. Login as Owner (password-only tab)
    await page.goto("/login");
    await expect(page.getByText("Welcome Back!")).toBeVisible();
    await page.getByPlaceholder("Enter Password").fill("mcfit@admin");
    await page.getByRole("button", { name: /Login to Dashboard/i }).click();

    await page.waitForURL("**/dashboard", { timeout: 20_000 });
    await expect(page.getByRole("heading", { name: "Owner Dashboard" })).toBeVisible();
    await expect(page.getByText("Monthly Collection Trend")).toBeVisible();

    // 2. Complete Member Registration in ONE workflow (Section A + B + C + D)
    await page.goto("/members?action=new");
    await expect(page.getByText("Complete Member Registration")).toBeVisible();

    await page.locator("#reg_full_name").fill(memberName);
    await page.locator("#reg_phone").fill(phone);

    // Select 3 Months plan from Section B dropdown (human-readable label)
    const planTrigger = page.locator("form button[role='combobox']").nth(1);
    await planTrigger.click();
    await page.getByRole("option", { name: /3 Months/i }).click();

    // Enter partial initial payment ₹1,000 Cash
    await page.locator("#reg_amount_paid").fill("1000");

    // Verify Section D summary shows ₹2,000 outstanding
    await expect(page.getByText("Partially Paid").first()).toBeVisible();

    await page.getByRole("button", { name: /COMPLETE REGISTRATION/i }).click();

    // Redirects straight to newly created member profile
    await page.waitForURL("**/members/**", { timeout: 20_000 });
    await expect(page.getByRole("heading", { name: memberName })).toBeVisible();
    await expect(page.getByText("₹2,000").first()).toBeVisible();

    // 3. Collect Remaining Balance (₹2,000 UPI) on Payments page
    await page.goto("/payments?filter=pending");
    const memberRow = page
      .locator("table tr", { hasText: memberName })
      .first();
    await expect(memberRow).toBeVisible();
    await expect(memberRow.getByText("₹2,000")).toBeVisible();

    await memberRow.getByRole("button", { name: /Collect/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: /UPI \/ GPay/i }).click();
    await page.locator("#upi-ref").fill("UTR99887766");
    await page
      .getByRole("button", { name: /Confirm Payment Received/i })
      .click();

    await expect(page.getByText(/Payment recorded!/i)).toBeVisible({
      timeout: 15_000,
    });

    // 4. Open Bills tab and verify Receipt + PDF download
    await page.getByRole("tab", { name: /All Bills & Payments/i }).click();
    const billRow = page.locator("table tr", { hasText: memberName }).first();
    await expect(billRow).toBeVisible();
    await billRow.getByRole("link", { name: /Receipt/i }).click();

    await page.waitForURL("**/payments/bills/**", { timeout: 20_000 });
    await expect(page.getByText("Payment Receipt")).toBeVisible();

    const billPath = new URL(page.url()).pathname;
    const billId = billPath.split("/").pop();
    const pdfRes = await page.request.get(`/api/receipts/${billId}`);
    expect(pdfRes.status()).toBe(200);
    expect(pdfRes.headers()["content-type"]).toContain("application/pdf");
    const body = await pdfRes.body();
    expect(body.subarray(0, 4).toString()).toBe("%PDF");
  });

  test("Owner can register member with ₹0 Pending payment and custom dates without creating a zero-rupee payment record", async ({
    page,
  }) => {
    const phone = randomIndianPhone();
    const memberName = `Naveen Pending ${phone.slice(-4)}`;

    await page.goto("/login");
    await page.getByPlaceholder("Enter Password").fill("mcfit@admin");
    await page.getByRole("button", { name: /Login to Dashboard/i }).click();
    await page.waitForURL("**/dashboard", { timeout: 20_000 });

    await page.goto("/members?action=new");
    await page.locator("#reg_full_name").fill(memberName);
    await page.locator("#reg_phone").fill(phone);

    // Custom Date Selection
    await page.getByRole("button", { name: /Custom Date Selection/i }).click();
    await page.locator("#reg_start_date").fill("2026-12-22");
    await page.locator("#reg_end_date").fill("2027-01-25");

    // ₹0 Pending Payment
    await page.getByRole("button", { name: /₹0 \(Pending\)/i }).click();
    await expect(page.getByText("Pending Payment").first()).toBeVisible();

    await page.getByRole("button", { name: /COMPLETE REGISTRATION/i }).click();
    await page.waitForURL("**/members/**", { timeout: 20_000 });

    await expect(page.getByRole("heading", { name: memberName })).toBeVisible();
    // Custom dates preserved and zero-rupee payment record NOT created
    await expect(page.getByText("22 Dec 2026 → 25 Jan 2027").first()).toBeVisible();
    await expect(page.getByRole("tab", { name: /Payments & Bills \(0\)/i })).toBeVisible();
  });
});
