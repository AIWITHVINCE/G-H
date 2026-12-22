"use client";

import { useState } from "react";

import { AdminPageHeading } from "@/components/admin/admin-page-heading";
import { WalkInSaleForm } from "@/components/admin/walk-in-sale-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StateMessage } from "@/components/ui/state-message";
import { TextField } from "@/components/ui/text-field";
import { apiPost } from "@/lib/api-client";
import { formatAdminPhp, getCurrentManilaMonth } from "@/lib/admin-formatters";
import { formatManilaDateTime } from "@/lib/formatters";
import { useApiResource } from "@/lib/use-api-resource";
import type {
  AdminSettings,
  WalkInSale,
  WalkInSaleVoidRequest,
} from "@/types/api";

export function WalkInSalesPage() {
  const [month, setMonth] = useState(() => getCurrentManilaMonth());
  const [voidingId, setVoidingId] = useState<number | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [working, setWorking] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const path = `/admin/walk-ins${month ? `?month=${encodeURIComponent(month)}` : ""}`;
  const {
    data: sales,
    error,
    isLoading,
    retry,
  } = useApiResource<WalkInSale[]>(path);
  const {
    data: settings,
    error: settingsError,
    isLoading: settingsLoading,
    retry: retrySettings,
  } = useApiResource<AdminSettings>("/admin/settings");
  const activeSales = sales?.filter((sale) => sale.voided_at === null) ?? [];
  const activeTotal = activeSales.reduce((total, sale) => total + sale.amount, 0);

  function onSaleRecorded(sale: WalkInSale) {
    setStatusMessage(
      `Sale recorded: ${sale.quantity} ${sale.quantity === 1 ? "container" : "containers"} for ${formatAdminPhp(sale.amount)}.`,
    );
    retry();
  }

  async function voidSale(saleId: number) {
    const reason = voidReason.trim();
    if (!reason) {
      setRequestError("Enter a reason before voiding this sale.");
      return;
    }
    setWorking(true);
    setRequestError(null);
    try {
      await apiPost<WalkInSale, WalkInSaleVoidRequest>(
        `/admin/walk-ins/${saleId}/void`,
        { reason },
      );
      setVoidingId(null);
      setVoidReason("");
      setStatusMessage("Sale voided and kept in the record.");
      retry();
    } catch (error: unknown) {
      setRequestError(
        error instanceof Error ? error.message : "The walk-in sale could not be voided.",
      );
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="admin-page">
      <AdminPageHeading
        description="Record counter sales so they are included in the dashboard income."
        eyebrow="Admin"
        title="Walk-in"
      />

      {settingsLoading ? (
        <StateMessage
          description="Getting the current container price."
          state="loading"
          title="Loading price"
        />
      ) : null}
      {settingsError ? (
        <div className="stack">
          <StateMessage description={settingsError} state="error" title="Price unavailable" />
          <Button onClick={retrySettings} variant="secondary">
            Try again
          </Button>
        </div>
      ) : null}
      {settings ? (
        <WalkInSaleForm onSaved={onSaleRecorded} unitPrice={settings.unit_price} />
      ) : null}

      <section aria-label="Walk-in sales summary" className="admin-status-grid">
        <Card className="admin-status-card">
          <span>Recorded sales</span>
          <strong>{activeSales.length}</strong>
        </Card>
        <Card className="admin-status-card">
          <span>Income for selected period</span>
          <strong>{formatAdminPhp(activeTotal)}</strong>
        </Card>
      </section>

      <div className="admin-toolbar">
        <label className="form-field admin-month-field">
          <span className="form-field__label">Filter by month</span>
          <input
            className="form-field__input"
            onChange={(event) => setMonth(event.target.value)}
            type="month"
            value={month}
          />
        </label>
        <Button onClick={() => setMonth("")} variant="secondary">
          Show all months
        </Button>
      </div>

      {statusMessage ? (
        <p className="walk-in-notice" role="status">
          {statusMessage}
        </p>
      ) : null}
      {requestError ? (
        <StateMessage description={requestError} state="error" title="Walk-in sale update failed" />
      ) : null}
      {isLoading ? (
        <StateMessage
          description="Getting sales for the selected period."
          state="loading"
          title="Loading walk-in sales"
        />
      ) : null}
      {error ? (
        <div className="stack">
          <StateMessage description={error} state="error" title="Walk-in sales unavailable" />
          <Button onClick={retry} variant="secondary">
            Try again
          </Button>
        </div>
      ) : null}

      {sales && sales.length > 0 ? (
        <section aria-label="Walk-in sale records" className="admin-record-list">
          {sales.map((sale) => (
            <Card className="walk-in-sale-record" key={sale.id}>
              <div className="admin-record__header">
                <div>
                  <h2>
                    {sale.quantity} {sale.quantity === 1 ? "container" : "containers"}
                  </h2>
                  <p>{formatManilaDateTime(sale.sold_at)}</p>
                </div>
                <strong>{formatAdminPhp(sale.amount)}</strong>
              </div>
              <dl className="admin-order-details">
                <div>
                  <dt>Price per container</dt>
                  <dd>{formatAdminPhp(sale.unit_price)}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>{sale.voided_at ? "Voided" : "Paid"}</dd>
                </div>
                {sale.void_reason ? (
                  <div>
                    <dt>Void reason</dt>
                    <dd>{sale.void_reason}</dd>
                  </div>
                ) : null}
              </dl>
              {sale.voided_at ? (
                <p className="walk-in-sale-voided">
                  Voided {formatManilaDateTime(sale.voided_at)}
                </p>
              ) : voidingId === sale.id ? (
                <div className="confirm-action">
                  <p>
                    Void this sale? It will stay listed for your records but stop counting toward
                    income.
                  </p>
                  <TextField
                    label="Reason for voiding"
                    maxLength={200}
                    onChange={(event) => setVoidReason(event.target.value)}
                    required
                    value={voidReason}
                  />
                  <div className="admin-actions">
                    <Button disabled={working} onClick={() => voidSale(sale.id)}>
                      {working ? "Voiding..." : "Confirm void"}
                    </Button>
                    <Button
                      disabled={working}
                      onClick={() => {
                        setVoidingId(null);
                        setVoidReason("");
                        setRequestError(null);
                      }}
                      variant="secondary"
                    >
                      Keep sale
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  onClick={() => {
                    setVoidingId(sale.id);
                    setRequestError(null);
                  }}
                  variant="secondary"
                >
                  Void sale
                </Button>
              )}
            </Card>
          ))}
        </section>
      ) : null}
      {sales && sales.length === 0 ? (
        <StateMessage
          description="Counter sales you record will appear here."
          state="empty"
          title="No walk-in sales for this period"
        />
      ) : null}
    </div>
  );
}
