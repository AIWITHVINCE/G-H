import type { Page, Route } from "@playwright/test";

import type {
  AdminIdentity,
  AdminOrder,
  Expense,
  StoreSettings,
  WalkInSale,
} from "../src/types/api";

export const adminIdentity: AdminIdentity = {
  id: 1,
  email: "station-admin@example.test",
};

export const storeSettings: StoreSettings = {
  unit_price: 2500,
  delivery_fee: 500,
  is_open: true,
};

export const placedOrder: AdminOrder = {
  id: 1,
  tracking_code: "WRS-ABCD2345EFGH",
  full_name: "Alex Rivera",
  purok: "Purok 2",
  quantity: 2,
  unit_price: 500,
  delivery_fee: 0,
  total: 1000,
  fulfillment: "PICKUP",
  status: "PLACED",
  admin_note: "",
  created_at: "2026-12-22T06:00:00Z",
  updated_at: "2026-12-22T06:00:00Z",
  archived_at: null,
};

export const completedOrder: AdminOrder = {
  ...placedOrder,
  id: 2,
  tracking_code: "WRS-JKLM2345NPQR",
  full_name: "Jamie Santos",
  status: "RECEIVED",
  admin_note: "Completed",
};

export const archivedOrder: AdminOrder = {
  ...placedOrder,
  id: 3,
  tracking_code: "WRS-TUVW2345XYZA",
  full_name: "Taylor Cruz",
  status: "CANCELLED",
  archived_at: "2026-12-21T06:00:00Z",
};

export const sampleExpense: Expense = {
  id: 8,
  category: "Supplies",
  amount: 12550,
  spent_on: "2026-12-20",
  description: "Cleaning supplies",
  created_at: "2026-12-20T05:00:00Z",
};

export const sampleWalkInSale: WalkInSale = {
  id: 7,
  quantity: 1,
  unit_price: 500,
  amount: 500,
  sold_at: "2026-12-22T06:00:00Z",
  voided_at: null,
  void_reason: null,
};

export async function fulfillJson(
  route: Route,
  body: unknown,
  status = 200,
): Promise<void> {
  await route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

export async function mockAdminSession(page: Page): Promise<void> {
  await page.route("**/api/auth/me", (route) =>
    fulfillJson(route, adminIdentity),
  );
}
