"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StateMessage } from "@/components/ui/state-message";
import { apiGet } from "@/lib/api-client";
import { formatManilaDateTime, formatPhp } from "@/lib/formatters";
import type { OrderStatus, TrackingOrder } from "@/types/api";

const trackingCodePattern = /^WRS-[A-Z0-9]{12}$/;
const progressStatuses: Exclude<OrderStatus, "CANCELLED">[] = [
  "PLACED",
  "NOTICED",
  "PROCESSING",
  "READY",
  "RECEIVED",
];

function getStatusLabel(status: OrderStatus, fulfillment: TrackingOrder["fulfillment"]): string {
  if (status === "READY") {
    return fulfillment === "DELIVERY" ? "Ready to Deliver" : "Ready for Pick-up";
  }
  const labels: Record<OrderStatus, string> = {
    PLACED: "Order Placed",
    NOTICED: "Order Noticed",
    PROCESSING: "Processing",
    READY: "Ready",
    RECEIVED: "Received",
    CANCELLED: "Cancelled",
  };
  return labels[status];
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The order status could not be loaded.";
}

export function TrackingView({ trackingCode }: { trackingCode: string }) {
  const [request, setRequest] = useState<{
    trackingCode: string;
    order?: TrackingOrder;
    error?: string;
  }>({ trackingCode: "" });
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    if (!trackingCodePattern.test(trackingCode)) {
      return;
    }

    const controller = new AbortController();
    apiGet<TrackingOrder>(`/orders/track/${encodeURIComponent(trackingCode)}`, {
      signal: controller.signal,
    })
      .then((order) => {
        setRequest({ trackingCode, order });
      })
      .catch((requestError: unknown) => {
        if (!controller.signal.aborted) {
          setRequest({ trackingCode, error: getErrorMessage(requestError) });
        }
      })

    return () => controller.abort();
  }, [refreshCount, trackingCode]);

  if (!trackingCodePattern.test(trackingCode)) {
    return (
      <StateMessage
        description="This tracking code does not look right. Check the code and try again."
        state="error"
        title="We could not find this order"
      />
    );
  }

  const loading = request.trackingCode !== trackingCode;
  const { order, error } = request;

  if (loading) {
    return (
      <StateMessage
        description="Checking the latest order status."
        state="loading"
        title="Loading your order"
      />
    );
  }

  if (error || !order) {
    return (
      <div className="stack">
        <StateMessage
          description={error ?? "No order information was returned."}
          state="error"
          title="We could not find this order"
        />
        <div className="order-actions">
          <Button
            onClick={() => {
              setRequest({ trackingCode: "" });
              setRefreshCount((count) => count + 1);
            }}
            variant="secondary"
          >
            Try again
          </Button>
          <Link className="button button--ghost" href="/">
            Back to home
          </Link>
        </div>
      </div>
    );
  }

  const cancelled = order.status === "CANCELLED";
  const currentStepIndex =
    order.status === "CANCELLED" ? -1 : progressStatuses.indexOf(order.status);

  return (
    <section aria-labelledby="tracking-heading" className="order-panel">
      <div className="order-intro">
        <p className="eyebrow">Order tracking</p>
        <h1 className="order-heading" id="tracking-heading">
          Your order status
        </h1>
      </div>

      <Card className="order-card tracking-summary">
        <dl className="summary-list">
          <div className="summary-row">
            <dt>Tracking code</dt>
            <dd>{order.tracking_code}</dd>
          </div>
          <div className="summary-row">
            <dt>Customer</dt>
            <dd>{order.customer_name}</dd>
          </div>
          <div className="summary-row">
            <dt>Containers</dt>
            <dd>{order.quantity}</dd>
          </div>
          <div className="summary-row">
            <dt>Fulfillment</dt>
            <dd>{order.fulfillment === "DELIVERY" ? "Delivery" : "Pick-up"}</dd>
          </div>
          <div className="summary-row">
            <dt>Total</dt>
            <dd>{formatPhp(order.total)}</dd>
          </div>
          <div className="summary-row">
            <dt>Order placed</dt>
            <dd>{formatManilaDateTime(order.created_at)}</dd>
          </div>
        </dl>
        <p className={`order-status${cancelled ? " order-status--cancelled" : ""}`}>
          Current status: <strong>{getStatusLabel(order.status, order.fulfillment)}</strong>
        </p>
      </Card>

      {cancelled ? (
        <StateMessage
          description="This order will not move through the remaining steps."
          state="error"
          title="This order was cancelled."
        />
      ) : (
        <Card className="order-card">
          <h2 className="section-heading">Progress</h2>
          <ol aria-label="Order progress" className="tracking-progress">
            {progressStatuses.map((status, index) => {
              const isComplete = index < currentStepIndex;
              const isCurrent = index === currentStepIndex;
              const progressLabel = getStatusLabel(status, order.fulfillment);
              return (
                <li
                  aria-current={isCurrent ? "step" : undefined}
                  className={`tracking-progress__item${
                    isComplete ? " tracking-progress__item--complete" : ""
                  }${isCurrent ? " tracking-progress__item--current" : ""}`}
                  key={status}
                >
                  <span aria-hidden="true" className="tracking-progress__marker">
                    {index + 1}
                  </span>
                  <div className="tracking-progress__content">
                    <span>{progressLabel}</span>
                    <span className="tracking-progress__state">
                      {isComplete ? "Complete" : isCurrent ? "Current status" : "Not yet"}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        </Card>
      )}

      <Card className="order-card tracking-note">
        <h2 className="section-heading">Note from the station</h2>
        <p>{order.admin_note || "There is no update note yet."}</p>
      </Card>

      <div className="order-actions">
        <Link className="button button--primary" href="/">
          Track another order
        </Link>
        <Link className="button button--secondary" href="/order">
          Place another order
        </Link>
      </div>
    </section>
  );
}
