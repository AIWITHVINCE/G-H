"use client";

import Link from "next/link";

import { AdminPageHeading } from "@/components/admin/admin-page-heading";
import { FinancialLineChart } from "@/components/admin/financial-line-chart";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StateMessage } from "@/components/ui/state-message";
import { formatAdminPhp } from "@/lib/admin-formatters";
import { formatManilaDateTime } from "@/lib/formatters";
import { useApiResource } from "@/lib/use-api-resource";
import type {
  AdminOrder,
  DashboardResponse,
  Expense,
  OrderStatus,
  WalkInSale,
} from "@/types/api";

const activeStatuses: OrderStatus[] = ["PLACED", "NOTICED", "PROCESSING", "READY"];
const statusNames: Record<OrderStatus, string> = {
  PLACED: "Order placed",
  NOTICED: "Order noticed",
  PROCESSING: "Processing",
  READY: "Ready",
  RECEIVED: "Received",
  CANCELLED: "Cancelled",
};

function RecentOrder({ order }: { order: AdminOrder }) {
  return (
    <li className="admin-list-item">
      <div className="admin-list-item__main">
        <strong>{order.full_name}</strong>
        <span>{order.tracking_code}</span>
      </div>
      <div className="admin-list-item__meta">
        <span className={`status-badge status-badge--${order.status.toLowerCase()}`}>
          {statusNames[order.status]}
        </span>
        <span>{formatAdminPhp(order.total)}</span>
      </div>
    </li>
  );
}

function RecentExpense({ expense }: { expense: Expense }) {
  return (
    <li className="admin-list-item">
      <div className="admin-list-item__main">
        <strong>{expense.category}</strong>
        <span>{expense.description || expense.spent_on}</span>
      </div>
      <strong>{formatAdminPhp(expense.amount)}</strong>
    </li>
  );
}

function RecentWalkInSale({ sale }: { sale: WalkInSale }) {
  return (
    <li className="admin-list-item">
      <div className="admin-list-item__main">
        <strong>{sale.quantity} {sale.quantity === 1 ? "container" : "containers"}</strong>
        <span>{formatManilaDateTime(sale.sold_at)}</span>
        {sale.void_reason ? <span>Void reason: {sale.void_reason}</span> : null}
      </div>
      <div className="admin-list-item__meta">
        <span className={`status-badge${sale.voided_at ? " status-badge--cancelled" : ""}`}>
          {sale.voided_at ? "Voided" : "Walk-in"}
        </span>
        <strong>{formatAdminPhp(sale.amount)}</strong>
      </div>
    </li>
  );
}

export function DashboardPage() {
  const { data, error, isLoading, retry } = useApiResource<DashboardResponse>(
    "/admin/dashboard",
  );

  return (
    <div className="admin-page">
      <AdminPageHeading
        description="A quick view of today's orders and this month's finances."
        eyebrow="Admin"
        title="Dashboard"
      />
      {isLoading ? (
        <StateMessage
          description="Getting the latest station activity."
          state="loading"
          title="Loading dashboard"
        />
      ) : null}
      {error ? (
        <div className="stack">
          <StateMessage description={error} state="error" title="Dashboard unavailable" />
          <Button onClick={retry} variant="secondary">
            Try again
          </Button>
        </div>
      ) : null}
      {data ? (
        <>
          <section aria-label="Key figures" className="admin-stat-grid">
            <Card className="admin-stat">
              <span>Orders today</span>
              <strong>{data.today_orders}</strong>
            </Card>
            <Card className="admin-stat">
              <span>This month&apos;s income</span>
              <strong>{formatAdminPhp(data.monthly_totals.income)}</strong>
            </Card>
            <Card className="admin-stat">
              <span>Walk-in income this month</span>
              <strong>{formatAdminPhp(data.monthly_totals.walk_in_income)}</strong>
            </Card>
            <Card className="admin-stat">
              <span>This month&apos;s expenses</span>
              <strong>{formatAdminPhp(data.monthly_totals.expenses)}</strong>
            </Card>
            <Card className="admin-stat">
              <span>This month&apos;s profit</span>
              <strong>{formatAdminPhp(data.monthly_totals.profit)}</strong>
            </Card>
          </section>

          <section aria-labelledby="active-orders-heading" className="admin-section">
            <div className="admin-section-heading">
              <h2 id="active-orders-heading">Active orders</h2>
              <Link href="/admin/orders">View all orders</Link>
            </div>
            <div className="admin-status-grid">
              {activeStatuses.map((status) => (
                <Card className="admin-status-card" key={status}>
                  <span>{statusNames[status]}</span>
                  <strong>{data.active_orders_by_status[status] ?? 0}</strong>
                </Card>
              ))}
            </div>
          </section>

          <section aria-labelledby="dashboard-chart-heading" className="admin-section">
            <div className="admin-section-heading">
              <h2 id="dashboard-chart-heading">Income and expenses this month</h2>
              <Link href="/admin/walk-in">Record a walk-in sale</Link>
            </div>
            <Card>
              <FinancialLineChart data={data.income_vs_expenses} />
            </Card>
          </section>

          <div className="admin-two-column">
            <section aria-labelledby="recent-orders-heading" className="admin-section">
              <div className="admin-section-heading">
                <h2 id="recent-orders-heading">Latest orders</h2>
                <Link href="/admin/orders">Orders</Link>
              </div>
              <Card>
                {data.latest_orders.length > 0 ? (
                  <ul className="admin-list">
                    {data.latest_orders.map((order) => (
                      <RecentOrder key={order.id} order={order} />
                    ))}
                  </ul>
                ) : (
                  <StateMessage
                    description="New customer orders will appear here."
                    state="empty"
                    title="No orders yet"
                  />
                )}
              </Card>
            </section>
            <section aria-labelledby="recent-expenses-heading" className="admin-section">
              <div className="admin-section-heading">
                <h2 id="recent-expenses-heading">Latest expenses</h2>
                <Link href="/admin/expenses">Expenses</Link>
              </div>
              <Card>
                {data.latest_expenses.length > 0 ? (
                  <ul className="admin-list">
                    {data.latest_expenses.map((expense) => (
                      <RecentExpense expense={expense} key={expense.id} />
                    ))}
                  </ul>
                ) : (
                  <StateMessage
                    description="Record an expense to keep the monthly totals accurate."
                    state="empty"
                    title="No expenses yet"
                  />
                )}
              </Card>
            </section>
            <section aria-labelledby="recent-walk-ins-heading" className="admin-section">
              <div className="admin-section-heading">
                <h2 id="recent-walk-ins-heading">Latest walk-in sales</h2>
                <Link href="/admin/walk-in">Walk-in</Link>
              </div>
              <Card>
                {data.latest_walk_in_sales.length > 0 ? (
                  <ul className="admin-list">
                    {data.latest_walk_in_sales.map((sale) => (
                      <RecentWalkInSale key={sale.id} sale={sale} />
                    ))}
                  </ul>
                ) : (
                  <StateMessage
                    description="Counter sales you record will appear here."
                    state="empty"
                    title="No walk-in sales yet"
                  />
                )}
              </Card>
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
