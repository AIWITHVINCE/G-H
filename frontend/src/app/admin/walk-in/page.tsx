import type { Metadata } from "next";

import { WalkInSalesPage } from "@/components/admin/walk-in-sales-page";

export const metadata: Metadata = { title: "Walk-in" };

export default function AdminWalkInRoute() {
  return <WalkInSalesPage />;
}
