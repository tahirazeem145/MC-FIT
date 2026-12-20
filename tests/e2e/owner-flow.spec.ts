import { test, expect } from "@playwright/test";

function randomIndianPhone() {
  const rest = Math.floor(100000000 + Math.random() * 900000000);
  return `9${rest}`;
}

test.describe("Owner Flow & Financial Integrity", () => {
  test("Owner can login, register member, assign 3M plan, collect installments, and download PDF receipt", async ({
    page,
  }) => {
    const phone = randomIndianPhone();
    const memberName = `Playwright Member ${phone.slice(-4)}`;

    // 1. Login as Owner (password-only tab)
    await page.goto("/login");
    await expect(page.getByText("Welcome Back!")).toBeVisible();
    await page.getByPlaceholder("Enter your password").fill("mcfit@admin");
    await page.getByRole("button", { name: /Login to Dashboard/i }).click();

    await page.waitForURL("**/dashboard", { timeout: 20_000 });
    await expect(page.getByRole("heading", { name: "Owner Dashboard" })).toBeVisible();
    await expect(page.getByText("Monthly Collection Trend")).toBeVisible();

    // 2. Add Member
    await page.goto("/members?action=new");
    await page.getByLabel(/Full Name/i).fill(memberName);
    await page.getByLabel(/Phone Number/i).fill(phone);
    await page.getByRole("button", { name: /Register Member/i }).click();

    await page.waitForURL("**/members/**", { timeout: 20_000 });
    await expect(page.getByRole("heading", { name: memberName })).toBeVisible();

    // 3. Assign 3 Months Membership Plan (₹3,000)
    await page.getByRole("link", { name: /Assign Membership/i }).click();
    await page.waitForURL("**/memberships?register=*", { timeout: 20_000 });

    // Select 3 Months plan from the Membership Plan dropdown
    const planTrigger = page.locator("form button[role='combobox']").nth(1);
    await planTrigger.click();
    await page.getByRole("option", { name: /3 Months/i }).click();

    await page.getByRole("button", { name: /Save & Proceed to Payment/i }).click();
    await page.waitForURL("**/payments?membership=*", { timeout: 20_000 });

    // 4. Collect Partial Installment (₹1,000 Cash)
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.locator("#pay-amount").fill("1000");
    await page.getByRole("button", { name: /Record Cash Payment/i }).click();

    await expect(page.getByText(/Payment recorded!/i)).toBeVisible({
      timeout: 15_000,
    });

    // Verify remaining balance is ₹2,000 on Pending Balances tab
    await expect(page.getByText(memberName).first()).toBeVisible();
    await expect(page.getByText("₹2,000").first()).toBeVisible();

    // 5. Collect Remaining Balance (₹2,000 UPI)
    const memberRow = page.locator("tr", { hasText: memberName }).first();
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

    // 6. Open Bills tab and verify Receipt + PDF download
    await page.getByRole("tab", { name: /All Bills & Payments/i }).click();
    const billRow = page.locator("tr", { hasText: memberName }).first();
    await expect(billRow).toBeVisible();
    await billRow.getByRole("link", { name: /Receipt/i }).click();

    await page.waitForURL("**/payments/bills/**", { timeout: 20_000 });
    await expect(page.getByText("Payment Receipt")).toBeVisible();

    const billPath = new URL(page.url()).pathname;
    const billId = billPath.split("/").pop();
    const pdfRes = await page.request.get(`/api/receipts/${billId}`);
    expect(pdfRes.status()).toBe(200);
    expect(pdfRes.headers()["content-type"]).toContain("application/pdf");

    // 7. Verify Owner-only Reports & Settings load
    await page.goto("/reports");
    await expect(
      page.getByRole("heading", { name: /Financial & Membership Reports/i })
    ).toBeVisible();

    await page.goto("/settings");
    await expect(
      page.getByRole("heading", { name: /Gym Settings & Trainers/i })
    ).toBeVisible();
  });
});
