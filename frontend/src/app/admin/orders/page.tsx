import type { Metadata } from "next";

import { OrdersPage } from "@/components/admin/orders-page";

export const metadata: Metadata = { title: "Orders" };

export default function AdminOrdersRoute() {
  return <OrdersPage />;
}
