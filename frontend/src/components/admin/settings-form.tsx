"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StateMessage } from "@/components/ui/state-message";
import { TextField } from "@/components/ui/text-field";
import { apiPatch } from "@/lib/api-client";
import { formatMoneyInput, parseMoneyInput } from "@/lib/admin-formatters";
import type { AdminSettings, UpdateSettingsRequest } from "@/types/api";

const moneyFieldSchema = z
  .string()
  .regex(/^\d+(?:\.\d{0,2})?$/, "Enter an amount with up to two decimal places.")
  .refine((value) => parseMoneyInput(value) !== null, "Enter a valid amount.");
const settingsFormSchema = z.object({
  unit_price: moneyFieldSchema,
  delivery_fee: moneyFieldSchema,
  is_open: z.boolean(),
});
type SettingsFormValues = z.infer<typeof settingsFormSchema>;

export function SettingsForm({
  settings,
}: {
  settings: AdminSettings | null;
}) {
  const [requestError, setRequestError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const form = useForm<SettingsFormValues>({
    defaultValues: {
      unit_price: settings ? formatMoneyInput(settings.unit_price) : "0.00",
      delivery_fee: settings ? formatMoneyInput(settings.delivery_fee) : "5.00",
      is_open: settings?.is_open ?? false,
    },
    mode: "onBlur",
  });
  const unitPriceRegistration = form.register("unit_price", {
    validate: (value) => {
      const result = moneyFieldSchema.safeParse(value);
      return result.success || result.error.issues[0]?.message || "Enter a valid price.";
    },
  });
  const deliveryFeeRegistration = form.register("delivery_fee", {
    validate: (value) => {
      const result = moneyFieldSchema.safeParse(value);
      return result.success || result.error.issues[0]?.message || "Enter a valid delivery fee.";
    },
  });
  const openRegistration = form.register("is_open");

  const saveSettings = form.handleSubmit(async (values) => {
    setRequestError(null);
    setSaved(false);
    const parsed = settingsFormSchema.safeParse(values);
    const unitPrice = parseMoneyInput(values.unit_price);
    const deliveryFee = parseMoneyInput(values.delivery_fee);
    if (!parsed.success || unitPrice === null || deliveryFee === null) {
      setRequestError("Check the prices and try again.");
      return;
    }

    const request: UpdateSettingsRequest = {
      unit_price: unitPrice,
      delivery_fee: deliveryFee,
      is_open: parsed.data.is_open,
    };
    try {
      await apiPatch<AdminSettings, UpdateSettingsRequest>("/admin/settings", request);
      setSaved(true);
    } catch (error: unknown) {
      setRequestError(
        error instanceof Error ? error.message : "Store settings could not be saved.",
      );
    }
  });

  return (
    <Card>
      <form className="admin-form settings-form" noValidate onSubmit={saveSettings}>
        <TextField
          error={form.formState.errors.unit_price?.message}
          inputMode="decimal"
          label="Price per container (PHP)"
          placeholder="0.00"
          required
          type="text"
          {...unitPriceRegistration}
        />
        <TextField
          error={form.formState.errors.delivery_fee?.message}
          inputMode="decimal"
          label="Delivery fee per gallon (PHP)"
          placeholder="5.00"
          required
          type="text"
          {...deliveryFeeRegistration}
        />
        <label className="settings-open-toggle">
          <input type="checkbox" {...openRegistration} />
          <span>
            <strong>Accepting orders</strong>
            <span>Customers can place orders while the store is open.</span>
          </span>
        </label>
        {requestError ? (
          <StateMessage description={requestError} state="error" title="Save failed" />
        ) : null}
        {saved ? (
          <StateMessage
            description="New prices apply to future orders. Existing orders keep their saved prices."
            state="empty"
            title="Settings saved"
          />
        ) : null}
        <Button disabled={form.formState.isSubmitting} type="submit">
          {form.formState.isSubmitting ? "Saving..." : "Save settings"}
        </Button>
      </form>
    </Card>
  );
}
