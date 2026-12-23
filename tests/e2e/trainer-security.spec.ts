import { test, expect } from "@playwright/test";

test.describe("Trainer Operational Flow & Security Restrictions", () => {
  test("Trainer sees operational dashboard and cannot access Owner reports or settings", async ({
    page,
  }) => {
    // 1. Login as Trainer (Karthik / Trainer@2026)
    await page.goto("/login");
    await page.getByRole("radio", { name: /Trainer/i }).click();
    await page.getByPlaceholder("Enter your name").fill("Karthik");
    await page.getByPlaceholder("Enter Password").fill("Trainer@2026");
    await page.getByRole("button", { name: /Login to Dashboard/i }).click();

    await page.waitForURL("**/dashboard", { timeout: 20_000 });
    await expect(
      page.getByRole("heading", { name: /Trainer Desk/i })
    ).toBeVisible();

    // 2. Verify Owner-only financials & charts are NOT shown
    await expect(page.getByText("Collection This Month")).toHaveCount(0);
    await expect(page.getByText("Total Outstanding")).toHaveCount(0);
    await expect(page.getByText("Monthly Collection Trend")).toHaveCount(0);

    // 3. Verify Top Navigation hides Reports & Settings
    const topNav = page.locator("header nav");
    await expect(topNav.getByRole("link", { name: "Reports" })).toHaveCount(0);
    await expect(topNav.getByRole("link", { name: "Settings" })).toHaveCount(0);

    // 4. Security check: direct URL navigation to /reports & /settings redirects to /dashboard
    await page.goto("/reports");
    await page.waitForURL("**/dashboard", { timeout: 15_000 });

    await page.goto("/settings");
    await page.waitForURL("**/dashboard", { timeout: 15_000 });

    // 5. Verify Trainer can access operational routes
    await page.goto("/members");
    await expect(page.getByRole("heading", { name: "Members" })).toBeVisible();

    await page.goto("/reminders");
    await expect(
      page.getByRole("heading", { name: /WhatsApp Automation & Reminders/i })
    ).toBeVisible();
  });
});
