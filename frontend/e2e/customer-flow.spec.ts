import { expect, test } from "@playwright/test";

import { fulfillJson, storeSettings } from "./fixtures";

test("customer places a delivery order and tracks its progress", async ({ page }) => {
  let submittedOrder: unknown;
  await page.route("**/api/store", (route) => fulfillJson(route, storeSettings));
  await page.route("**/api/orders", async (route) => {
    submittedOrder = route.request().postDataJSON();
    await fulfillJson(
      route,
      {
        tracking_code: "WRS-ABCD2345EFGH",
        quantity: 2,
        unit_price: 500,
        delivery_fee: 700,
        total: 1700,
        fulfillment: "DELIVERY",
        status: "PLACED",
        created_at: "2026-12-22T06:00:00Z",
      },
      201,
    );
  });
  await page.route("**/api/orders/track/**", (route) =>
    fulfillJson(route, {
      tracking_code: "WRS-ABCD2345EFGH",
      customer_name: "Alex R.",
      quantity: 2,
      unit_price: 500,
      delivery_fee: 700,
      total: 1700,
      fulfillment: "DELIVERY",
      status: "READY",
      admin_note: "Your order is ready to deliver.",
      created_at: "2026-12-22T06:00:00Z",
    }),
  );

  await page.goto("/");
  await page.getByRole("link", { name: "Order now" }).click();
  await page.getByRole("spinbutton", { name: "Quantity" }).fill("2");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Full name").fill("Alex Rivera");
  await page.getByLabel("Purok").fill("Purok 2");
  await page.getByRole("radio", { name: "Delivery" }).check();
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Confirm delivery" })).toBeVisible();
  await expect(page.getByText(/Delivery adds ₱7\.00/)).toBeVisible();
  await page.getByRole("button", { name: /Yes, add/ }).click();
  await expect(page.locator(".summary-list")).toContainText("₱17.00");
  await expect(page.getByText("No online payment is needed.")).toBeVisible();
  await page.getByRole("button", { name: "Confirm order" }).click();

  await expect(page.getByText("WRS-ABCD2345EFGH")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("water-station-tracking-codes")))
    .toContain("WRS-ABCD2345EFGH");
  await page.getByRole("link", { name: "Track this order" }).click();
  await expect(page.getByRole("heading", { name: "Your order status" })).toBeVisible();
  await expect(page.getByText("Alex R.", { exact: true })).toBeVisible();
  await expect(page.getByText("Alex Rivera", { exact: true })).toHaveCount(0);
  await expect(page.locator(".order-status")).toContainText("Ready to Deliver");
  await expect(page.getByText("Your order is ready to deliver.")).toBeVisible();
  expect(submittedOrder).toMatchObject({
    full_name: "Alex Rivera",
    purok: "Purok 2",
    quantity: 2,
    fulfillment: "DELIVERY",
  });
  expect(submittedOrder).not.toHaveProperty("total");

  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
      )
      .toBe(true);
  }
});

test("customer sees a readable message for non-JSON store errors", async ({ page }) => {
  await page.route("**/api/store", (route) =>
    route.fulfill({
      status: 500,
      contentType: "text/plain",
      body: "Internal Server Error",
    }),
  );

  await page.goto("/");

  await expect(page.getByRole("alert")).toContainText("Store information is unavailable");
  await expect(page.getByText("Internal Server Error", { exact: true })).toBeVisible();
});
