"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StateMessage } from "@/components/ui/state-message";
import { apiPatch, apiRequest } from "@/lib/api-client";
import { formatManilaDateTime } from "@/lib/formatters";
import { formatAdminPhp, getDaysUntilPurge } from "@/lib/admin-formatters";
import type { AdminOrder, OrderStatus, UpdateOrderRequest } from "@/types/api";

const nextOrderStatus: Partial<Record<OrderStatus, OrderStatus>> = {
  PLACED: "NOTICED",
  NOTICED: "PROCESSING",
  PROCESSING: "READY",
  READY: "RECEIVED",
};

const statusNames: Record<OrderStatus, string> = {
  PLACED: "Order placed",
  NOTICED: "Order noticed",
  PROCESSING: "Processing",
  READY: "Ready",
  RECEIVED: "Received",
  CANCELLED: "Cancelled",
};

function getStatusLabel(status: OrderStatus, fulfillment: AdminOrder["fulfillment"]): string {
  if (status === "READY") {
    return fulfillment === "DELIVERY" ? "Ready to deliver" : "Ready for pick-up";
  }
  return statusNames[status];
}

function getEditableStatuses(status: OrderStatus): OrderStatus[] {
  const statuses = [status];
  const nextStatus = nextOrderStatus[status];
  if (nextStatus) {
    statuses.push(nextStatus);
  }
  if (status !== "RECEIVED" && status !== "CANCELLED") {
    statuses.push("CANCELLED");
  }
  return statuses;
}

export function OrderCard({
  order,
  archived = false,
  onChanged,
}: {
  order: AdminOrder;
  archived?: boolean;
  onChanged: () => void;
}) {
  const [selectedStatus, setSelectedStatus] = useState(order.status);
  const [adminNote, setAdminNote] = useState(order.admin_note);
  const [saving, setSaving] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"archive" | "restore" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function saveOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setActionError(null);
    const request: UpdateOrderRequest = {
      status: selectedStatus,
      admin_note: adminNote,
    };
    try {
      await apiPatch<AdminOrder, UpdateOrderRequest>(`/admin/orders/${order.id}`, request);
      onChanged();
    } catch (error: unknown) {
      setActionError(error instanceof Error ? error.message : "The order could not be updated.");
    } finally {
      setSaving(false);
    }
  }

  async function runArchiveAction() {
    if (!confirmAction) {
      return;
    }
    const action = confirmAction;
    setSaving(true);
    setActionError(null);
    try {
      await apiRequest<void>(`/admin/orders/${order.id}/${action}`, { method: "POST" });
      setConfirmAction(null);
      onChanged();
    } catch (error: unknown) {
      setActionError(
        error instanceof Error ? error.message : `The order could not be ${action}d.`,
      );
    } finally {
      setSaving(false);
    }
  }

  const canArchive =
    order.status === "RECEIVED" || order.status === "CANCELLED";
  const daysUntilPurge = order.archived_at ? getDaysUntilPurge(order.archived_at) : null;

  return (
    <Card className="admin-order-card">
      <div className="admin-order-card__heading">
        <div>
          <h3>{order.full_name}</h3>
          <p>{order.tracking_code}</p>
        </div>
        <span className={`status-badge status-badge--${order.status.toLowerCase()}`}>
          {getStatusLabel(order.status, order.fulfillment)}
        </span>
      </div>
      <dl className="admin-order-details">
        <div>
          <dt>Purok</dt>
          <dd>{order.purok}</dd>
        </div>
        <div>
          <dt>Quantity</dt>
          <dd>{order.quantity}</dd>
        </div>
        <div>
          <dt>Fulfillment</dt>
          <dd>{order.fulfillment === "DELIVERY" ? "Delivery" : "Pick-up"}</dd>
        </div>
        <div>
          <dt>Total</dt>
          <dd>{formatAdminPhp(order.total)}</dd>
        </div>
        <div>
          <dt>Placed</dt>
          <dd>{formatManilaDateTime(order.created_at)}</dd>
        </div>
      </dl>

      {archived ? (
        <div className="archive-deletion-notice">
          {daysUntilPurge === 0
            ? "Scheduled for permanent deletion."
            : `${daysUntilPurge} ${daysUntilPurge === 1 ? "day" : "days"} until deletion.`}
        </div>
      ) : (
        <form className="admin-form admin-order-update" onSubmit={saveOrder}>
          <label className="form-field">
            <span className="form-field__label">Update status</span>
            <select
              className="form-field__input"
              onChange={(event) => setSelectedStatus(event.target.value as OrderStatus)}
              value={selectedStatus}
            >
              {getEditableStatuses(order.status).map((status) => (
                <option key={status} value={status}>
                  {getStatusLabel(status, order.fulfillment)}
                </option>
              ))}
            </select>
          </label>
          <label className="form-field">
            <span className="form-field__label">Note for customer</span>
            <textarea
              className="form-field__input admin-textarea"
              maxLength={200}
              onChange={(event) => setAdminNote(event.target.value)}
              value={adminNote}
            />
            <span className="form-field__helper">{adminNote.length}/200 characters</span>
          </label>
          <Button disabled={saving} type="submit">
            {saving ? "Saving..." : "Save update"}
          </Button>
        </form>
      )}

      {actionError ? (
        <StateMessage description={actionError} state="error" title="Update failed" />
      ) : null}
      {archived ? (
        confirmAction === "restore" ? (
          <div className="confirm-action">
            <p>Restore this order to the active orders list?</p>
            <div className="admin-actions">
              <Button disabled={saving} onClick={runArchiveAction}>
                Confirm restore
              </Button>
              <Button
                disabled={saving}
                onClick={() => setConfirmAction(null)}
                variant="secondary"
              >
                Keep archived
              </Button>
            </div>
          </div>
        ) : (
          <Button
            disabled={saving}
            onClick={() => setConfirmAction("restore")}
            variant="secondary"
          >
            Restore order
          </Button>
        )
      ) : canArchive ? (
        confirmAction === "archive" ? (
          <div className="confirm-action">
            <p>Archive this order? It will be permanently deleted after three days.</p>
            <div className="admin-actions">
              <Button disabled={saving} onClick={runArchiveAction}>
                Confirm archive
              </Button>
              <Button
                disabled={saving}
                onClick={() => setConfirmAction(null)}
                variant="secondary"
              >
                Keep active
              </Button>
            </div>
          </div>
        ) : (
          <Button
            disabled={saving}
            onClick={() => setConfirmAction("archive")}
            variant="secondary"
          >
            Archive order
          </Button>
        )
      ) : null}
    </Card>
  );
}
