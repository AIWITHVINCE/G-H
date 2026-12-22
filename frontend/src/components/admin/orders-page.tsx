"use client";

import { useState, type FormEvent } from "react";

import { AdminPageHeading } from "@/components/admin/admin-page-heading";
import { OrderCard } from "@/components/admin/order-card";
import { Button } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/state-message";
import { useApiResource } from "@/lib/use-api-resource";
import type { AdminOrder, Fulfillment, OrderStatus } from "@/types/api";

interface OrderFilters {
  search: string;
  status: OrderStatus | "";
  purok: string;
  fulfillment: Fulfillment | "";
}

function getOrdersPath(filters: OrderFilters, archived: boolean): string {
  const params = new URLSearchParams();
  if (filters.search.trim()) params.set("search", filters.search.trim());
  if (filters.status) params.set("status", filters.status);
  if (filters.purok.trim()) params.set("purok", filters.purok.trim());
  if (filters.fulfillment) params.set("fulfillment", filters.fulfillment);
  if (archived) params.set("archived", "true");
  const query = params.toString();
  return `/admin/orders${query ? `?${query}` : ""}`;
}

export function OrdersPage({ archived = false }: { archived?: boolean }) {
  const [filters, setFilters] = useState<OrderFilters>({
    search: "",
    status: "",
    purok: "",
    fulfillment: "",
  });
  const [appliedFilters, setAppliedFilters] = useState(filters);
  const path = getOrdersPath(appliedFilters, archived);
  const { data: orders, error, isLoading, retry } = useApiResource<AdminOrder[]>(path, 15000);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAppliedFilters({ ...filters });
  }

  return (
    <div className="admin-page">
      <AdminPageHeading
        description={
          archived
            ? "Restore eligible orders before they are permanently deleted three days after archiving."
            : "Review customer details, update order progress, and add notes."
        }
        eyebrow="Admin"
        title={archived ? "Order archive" : "Orders"}
      />

      <form className="admin-filter-form" onSubmit={applyFilters}>
        <label className="form-field">
          <span className="form-field__label">Search name or tracking code</span>
          <input
            className="form-field__input"
            maxLength={120}
            onChange={(event) =>
              setFilters((current) => ({ ...current, search: event.target.value }))
            }
            value={filters.search}
          />
        </label>
        <label className="form-field">
          <span className="form-field__label">Status</span>
          <select
            className="form-field__input"
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                status: event.target.value as OrderStatus | "",
              }))
            }
            value={filters.status}
          >
            <option value="">All statuses</option>
            <option value="PLACED">Order placed</option>
            <option value="NOTICED">Order noticed</option>
            <option value="PROCESSING">Processing</option>
            <option value="READY">Ready</option>
            <option value="RECEIVED">Received</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </label>
        <label className="form-field">
          <span className="form-field__label">Purok</span>
          <input
            className="form-field__input"
            maxLength={120}
            onChange={(event) =>
              setFilters((current) => ({ ...current, purok: event.target.value }))
            }
            value={filters.purok}
          />
        </label>
        <label className="form-field">
          <span className="form-field__label">Fulfillment</span>
          <select
            className="form-field__input"
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                fulfillment: event.target.value as Fulfillment | "",
              }))
            }
            value={filters.fulfillment}
          >
            <option value="">Pick-up or delivery</option>
            <option value="PICKUP">Pick-up</option>
            <option value="DELIVERY">Delivery</option>
          </select>
        </label>
        <div className="admin-actions admin-filter-actions">
          <Button type="submit">Apply filters</Button>
          <Button
            onClick={() => {
              const cleared: OrderFilters = {
                search: "",
                status: "",
                purok: "",
                fulfillment: "",
              };
              setFilters(cleared);
              setAppliedFilters(cleared);
            }}
            type="button"
            variant="secondary"
          >
            Clear
          </Button>
        </div>
      </form>

      {isLoading ? (
        <StateMessage
          description="Getting the latest orders."
          state="loading"
          title={archived ? "Loading archive" : "Loading orders"}
        />
      ) : null}
      {error ? (
        <div className="stack">
          <StateMessage description={error} state="error" title="Orders could not be loaded" />
          <Button onClick={retry} variant="secondary">
            Try again
          </Button>
        </div>
      ) : null}
      {orders && orders.length > 0 ? (
        <section aria-label={archived ? "Archived orders" : "Orders"} className="admin-order-list">
          {orders.map((order) => (
            <OrderCard
              archived={archived}
              key={`${order.id}-${order.updated_at}`}
              onChanged={retry}
              order={order}
            />
          ))}
        </section>
      ) : null}
      {orders && orders.length === 0 ? (
        <StateMessage
          description={
            archived
              ? "Orders that are archived will appear here."
              : "Try changing the filters or wait for a new customer order."
          }
          state="empty"
          title={archived ? "No archived orders" : "No matching orders"}
        />
      ) : null}
    </div>
  );
}
