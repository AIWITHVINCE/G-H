import type { Metadata } from "next";

import { DashboardPage } from "@/components/admin/dashboard-page";

export const metadata: Metadata = { title: "Admin dashboard" };

export default function AdminDashboardRoute() {
  return <DashboardPage />;
}
