import type { Metadata } from "next";

import { OrdersPage } from "@/components/admin/orders-page";

export const metadata: Metadata = { title: "Order archive" };

export default function AdminArchiveRoute() {
  return <OrdersPage archived />;
}
