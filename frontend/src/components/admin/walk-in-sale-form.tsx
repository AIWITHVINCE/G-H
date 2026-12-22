"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/text-field";
import { apiPost } from "@/lib/api-client";
import { formatAdminPhp, MAX_MONEY_CENTAVOS } from "@/lib/admin-formatters";
import type { WalkInSale, WalkInSaleRequest } from "@/types/api";

export function WalkInSaleForm({
  unitPrice,
  onSaved,
}: {
  unitPrice: number;
  onSaved: (sale: WalkInSale) => void;
}) {
  const [requestError, setRequestError] = useState<string | null>(null);
  const form = useForm<WalkInSaleRequest>({
    defaultValues: { quantity: 1 },
    mode: "onBlur",
  });
  const quantity = useWatch({ control: form.control, name: "quantity" });
  const estimatedAmount =
    Number.isSafeInteger(quantity) &&
    quantity > 0 &&
    quantity * unitPrice <= MAX_MONEY_CENTAVOS
      ? quantity * unitPrice
      : null;
  const quantityRegistration = form.register("quantity", {
    valueAsNumber: true,
    validate: (value) => {
      if (!Number.isSafeInteger(value) || value <= 0) {
        return "Enter a whole number of containers greater than zero.";
      }
      if (value * unitPrice > MAX_MONEY_CENTAVOS) {
        return "The sale total is too large.";
      }
      return true;
    },
  });

  const submitSale = form.handleSubmit(async (values) => {
    setRequestError(null);
    try {
      const sale = await apiPost<WalkInSale, WalkInSaleRequest>("/admin/walk-ins", {
        quantity: values.quantity,
      });
      form.reset({ quantity: 1 });
      onSaved(sale);
    } catch (error: unknown) {
      setRequestError(
        error instanceof Error ? error.message : "The walk-in sale could not be recorded.",
      );
    }
  });

  return (
    <Card className="walk-in-sale-form">
      <div>
        <h2 className="section-heading">Record a counter sale</h2>
        <p>For customers who buy at the station without placing an online order.</p>
        <p>
          Current price: <strong>{formatAdminPhp(unitPrice)}</strong> per container
        </p>
      </div>
      <form className="admin-form" noValidate onSubmit={submitSale}>
        <TextField
          error={form.formState.errors.quantity?.message}
          inputMode="numeric"
          label="Containers sold"
          min={1}
          required
          step={1}
          type="number"
          {...quantityRegistration}
        />
        <p aria-live="polite" className="walk-in-sale-preview">
          Estimated total:{" "}
          <strong>{estimatedAmount === null ? "—" : formatAdminPhp(estimatedAmount)}</strong>
        </p>
        {requestError ? (
          <p className="form-field__error" role="alert">
            {requestError}
          </p>
        ) : null}
        <Button disabled={form.formState.isSubmitting} type="submit">
          {form.formState.isSubmitting ? "Recording..." : "Record sale"}
        </Button>
      </form>
    </Card>
  );
}
