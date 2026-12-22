import { expect, test } from "@playwright/test";

import {
  adminIdentity,
  fulfillJson,
  sampleExpense,
  sampleWalkInSale,
} from "./fixtures";

test("admin manages expenses, walk-in sales, and store settings", async ({ page }) => {
  let createdExpense: unknown;
  let createdWalkIn: unknown;
  let walkInRecord = sampleWalkInSale;
  await page.route("**/api/auth/me", (route) => fulfillJson(route, adminIdentity));
  await page.route("**/api/admin/expenses?*", (route) =>
    fulfillJson(route, [sampleExpense]),
  );
  await page.route("**/api/admin/expenses", async (route) => {
    createdExpense = route.request().postDataJSON();
    await fulfillJson(route, { ...sampleExpense, id: 9 }, 201);
  });
  await page.route("**/api/admin/expenses/*", (route) =>
    route.request().method() === "DELETE"
      ? route.fulfill({ status: 204 })
      : fulfillJson(route, sampleExpense),
  );
  await page.route("**/api/admin/walk-ins?*", (route) =>
    fulfillJson(route, [walkInRecord]),
  );
  await page.route("**/api/admin/walk-ins", async (route) => {
    if (route.request().method() !== "POST") {
      await fulfillJson(route, [walkInRecord]);
      return;
    }
    createdWalkIn = route.request().postDataJSON();
    walkInRecord = {
      ...sampleWalkInSale,
      id: 9,
      quantity: 3,
      amount: 1500,
    };
    await fulfillJson(route, walkInRecord, 201);
  });
  await page.route("**/api/admin/walk-ins/*/void", async (route) => {
    walkInRecord = {
      ...walkInRecord,
      voided_at: "2026-12-22T06:30:00Z",
      void_reason: "Entered by mistake",
    };
    await fulfillJson(route, walkInRecord);
  });
  await page.route("**/api/admin/settings", (route) =>
    route.request().method() === "PATCH"
      ? fulfillJson(route, { unit_price: 600, delivery_fee: 500, is_open: true })
      : fulfillJson(route, { unit_price: 500, delivery_fee: 500, is_open: true }),
  );
  await page.setViewportSize({ width: 360, height: 900 });

  await page.goto("/admin/expenses");
  await expect(page.getByText("Cleaning supplies")).toBeVisible();
  await expect(page.getByText("₱125.50")).toBeVisible();
  await page.getByRole("button", { name: "Add expense" }).click();
  await page.getByLabel("Amount (PHP)").fill("12.50");
  await page.getByLabel("Category").selectOption("Electricity");
  await page.getByLabel("Date").fill("2026-12-22");
  await page.getByLabel("Description").fill("New filters");
  await page.getByRole("button", { name: "Add expense", exact: true }).click();
  await expect(page.locator(".expense-form-card")).toHaveCount(0);
  expect(createdExpense).toMatchObject({
    category: "Electricity",
    amount: 1250,
    spent_on: "2026-12-22",
  });

  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Amount (PHP)").fill("14.00");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.locator(".expense-form-card")).toHaveCount(0);
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(page.getByRole("button", { name: "Confirm delete" })).toHaveCount(0);

  await page.goto("/admin/walk-in");
  await expect(page.getByRole("heading", { name: "Walk-in" })).toBeVisible();
  await expect(page.getByText("Current price:")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Admin navigation" })
    .getByRole("link", { name: "Finance" })).toHaveCount(0);
  await page.getByLabel("Containers sold").fill("3");
  await expect(page.locator(".walk-in-sale-preview")).toContainText("₱15");
  await page.getByRole("button", { name: "Record sale" }).click();
  expect(createdWalkIn).toMatchObject({ quantity: 3 });
  await expect(page.getByText("Sale recorded: 3 containers for ₱15.")).toBeVisible();
  await page.getByRole("button", { name: "Void sale" }).click();
  await page.getByLabel("Reason for voiding").fill("Entered by mistake");
  await page.getByRole("button", { name: "Confirm void" }).click();
  await expect(page.getByText("Voided", { exact: true })).toBeVisible();

  await page.goto("/admin/settings");
  await page.getByLabel("Price per container (PHP)").fill("6.00");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved")).toBeVisible();

  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
      )
      .toBe(true);
  }
});

test("admin routes redirect to sign-in when the session is missing", async ({ page }) => {
  await page.route("**/api/auth/me", (route) =>
    fulfillJson(route, { detail: "Not authenticated." }, 401),
  );
  await page.goto("/admin/dashboard");
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/login$/);
});
