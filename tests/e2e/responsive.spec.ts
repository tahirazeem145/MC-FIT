import { test, expect } from "@playwright/test";

const VIEWPORTS = [
  { name: "Desktop", width: 1280, height: 800 },
  { name: "Tablet", width: 768, height: 1024 },
  { name: "Android Mobile", width: 390, height: 844 },
];

for (const vp of VIEWPORTS) {
  test(`Responsive layout check (${vp.name} ${vp.width}x${vp.height})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/login");

    await expect(page.getByText("Welcome Back!")).toBeVisible();
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasHorizontalOverflow).toBe(false);

    // Sign in as Owner and verify mobile menu vs desktop sidebar
    await page.getByPlaceholder("Enter Password").fill("mcfit@admin");
    await page.getByRole("button", { name: /Login to Dashboard/i }).click();
    await page.waitForURL("**/dashboard", { timeout: 20_000 });

    if (vp.width < 1024) {
      await expect(
        page.getByRole("button", { name: "Open menu" })
      ).toBeVisible();
    } else {
      await expect(page.locator("header nav")).toBeVisible();
    }
  });
}
