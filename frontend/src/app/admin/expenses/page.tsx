import type { Metadata } from "next";

import { ExpensesPage } from "@/components/admin/expenses-page";

export const metadata: Metadata = { title: "Expenses" };

export default function AdminExpensesRoute() {
  return <ExpensesPage />;
}
