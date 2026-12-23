import { expect, test } from "@playwright/test";

import type { AdminOrder } from "../src/types/api";
import {
  adminIdentity,
  archivedOrder,
  completedOrder,
  fulfillJson,
  placedOrder,
  sampleWalkInSale,
} from "./fixtures";

test("admin signs in, updates an order, archives and restores it", async ({ page }) => {
  let submittedOrderUpdate: unknown;
  const deliveryOrder: AdminOrder = { ...placedOrder, fulfillment: "DELIVERY" };
  await page.route("**/api/auth/login", (route) => fulfillJson(route, adminIdentity));
  await page.route("**/api/auth/me", (route) => fulfillJson(route, adminIdentity));
  await page.route("**/api/admin/dashboard", (route) =>
    fulfillJson(route, {
      today_orders: 7,
      active_orders_by_status: { PLACED: 2, NOTICED: 1, PROCESSING: 1, READY: 1 },
      monthly_totals: {
        income: 250000,
        walk_in_income: 50000,
        expenses: 75000,
        profit: 175000,
      },
      latest_orders: [placedOrder],
      latest_expenses: [],
      latest_walk_in_sales: [sampleWalkInSale],
      income_vs_expenses: [
        { date: "2026-12-21", income: 50000, expenses: 12000 },
      ],
    }),
  );
  await page.route("**/api/admin/orders", (route) =>
    fulfillJson(route, [deliveryOrder, completedOrder]),
  );
  await page.route("**/api/admin/orders?*", (route) =>
    fulfillJson(route, [archivedOrder]),
  );
  await page.route("**/api/admin/orders/1", async (route) => {
    submittedOrderUpdate = route.request().postDataJSON();
    await fulfillJson(route, {
      ...deliveryOrder,
      status: "RECEIVED",
    });
  });
  await page.route("**/api/admin/orders/2/archive", (route) =>
    fulfillJson(route, completedOrder),
  );
  await page.route("**/api/admin/orders/3/restore", (route) =>
    fulfillJson(route, archivedOrder),
  );
  await page.setViewportSize({ width: 360, height: 900 });

  await page.goto("/admin/login");
  await page.getByLabel("Admin email").fill(adminIdentity.email);
  await page.getByLabel("Password").fill("test-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByText("₱2,500")).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Key figures" }).getByText("₱500"),
  ).toBeVisible();

  await page.getByRole("button", { name: "More" }).click();
  const moreMenu = page.locator(".admin-mobile-menu");
  await expect(moreMenu).toContainText("Archive");
  await expect(moreMenu).toContainText("Expenses");
  await expect(moreMenu).toContainText("Settings");
  await page.goto("/admin/orders");
  await expect(page.getByText("Alex Rivera")).toBeVisible();
  const firstOrder = page.locator(".admin-order-card").first();
  await expect(firstOrder.locator("select")).toHaveCount(0);
  await expect(firstOrder.getByRole("button", { name: "Mark delivered" })).toBeVisible();
  await expect(firstOrder.getByRole("button", { name: "Cancel order" })).toBeVisible();
  await firstOrder.getByRole("button", { name: "Mark delivered" }).click();
  expect(submittedOrderUpdate).toMatchObject({
    status: "RECEIVED",
    admin_note: "",
  });
  await expect(firstOrder.getByRole("button", { name: "Save note" })).toBeEnabled();

  const completed = page.locator(".admin-order-card").nth(1);
  await completed.getByRole("button", { name: "Archive order" }).click();
  await page.getByRole("button", { name: "Confirm archive" }).click();
  await expect(completed.getByRole("button", { name: "Confirm archive" })).toHaveCount(0);

  await page.goto("/admin/archive");
  await expect(page.getByText("Taylor Cruz")).toBeVisible();
  await expect(page.getByText(/days? until deletion/)).toBeVisible();
  await page.getByRole("button", { name: "Restore order" }).click();
  await page.getByRole("button", { name: "Confirm restore" }).click();
  await expect(page.getByRole("button", { name: "Confirm restore" })).toHaveCount(0);

  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
      )
      .toBe(true);
  }
});
