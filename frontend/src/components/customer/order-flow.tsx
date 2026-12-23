"use client";

import Link from "next/link";
import { useEffect, useState, type FormEventHandler } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StateMessage } from "@/components/ui/state-message";
import { TextField } from "@/components/ui/text-field";
import { apiGet, apiPost } from "@/lib/api-client";
import { formatPhp } from "@/lib/formatters";
import { rememberTrackingCode } from "@/lib/tracking-storage";
import type {
  CreateOrderRequest,
  CreateOrderResponse,
  Fulfillment,
  StoreSettings,
} from "@/types/api";

const MAX_ORDER_TOTAL = 2_147_483_647;
const quantitySchema = z
  .number()
  .int("Enter a whole number of containers.")
  .min(1, "Order at least one container.")
  .max(MAX_ORDER_TOTAL, "Enter a smaller quantity.");
const nameSchema = z
  .string()
  .trim()
  .min(2, "Enter your full name.")
  .max(120, "Use 120 characters or fewer.");
const purokSchema = z
  .string()
  .trim()
  .min(1, "Enter your purok.")
  .max(120, "Use 120 characters or fewer.");
const fulfillmentSchema = z.enum(["PICKUP", "DELIVERY"]);
const orderFormSchema = z.object({
  full_name: nameSchema,
  purok: purokSchema,
  quantity: quantitySchema,
  fulfillment: fulfillmentSchema,
});

type OrderFormValues = z.infer<typeof orderFormSchema>;
type OrderStep = "quantity" | "details" | "delivery" | "review" | "complete";

const progressSteps = ["Quantity", "Details", "Review", "Done"] as const;

function getStepIndex(step: OrderStep): number {
  if (step === "quantity") return 0;
  if (step === "details" || step === "delivery") return 1;
  if (step === "review") return 2;
  return 3;
}

function getOrderTotal(
  quantity: number,
  store: StoreSettings,
  fulfillment: Fulfillment,
): number | null {
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    return null;
  }
  const total =
    quantity * store.unit_price +
    (fulfillment === "DELIVERY" ? quantity * store.delivery_fee : 0);
  return Number.isSafeInteger(total) && total <= MAX_ORDER_TOTAL ? total : null;
}

export function OrderFlow() {
  const form = useForm<OrderFormValues>({
    defaultValues: {
      quantity: 1,
      fulfillment: "PICKUP",
    },
    mode: "onBlur",
  });
  const [store, setStore] = useState<StoreSettings | null>(null);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [loadingStore, setLoadingStore] = useState(true);
  const [refreshCount, setRefreshCount] = useState(0);
  const [step, setStep] = useState<OrderStep>("quantity");
  const [createdOrder, setCreatedOrder] = useState<CreateOrderResponse | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    apiGet<StoreSettings>("/store", { signal: controller.signal })
      .then(setStore)
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        setStore(null);
        setStoreError(
          error instanceof Error ? error.message : "Store information could not be loaded.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingStore(false);
        }
      });

    return () => controller.abort();
  }, [refreshCount]);

  const quantity = useWatch({ control: form.control, name: "quantity" });
  const fulfillment = useWatch({ control: form.control, name: "fulfillment" });
  const quantityRegistration = form.register("quantity", {
    valueAsNumber: true,
    validate: (value) => {
      const result = quantitySchema.safeParse(value);
      if (!result.success) {
        return result.error.issues[0]?.message ?? "Enter a valid quantity.";
      }
      if (store && getOrderTotal(value, store, fulfillment) === null) {
        return "That quantity makes the order total too large. Enter a smaller quantity.";
      }
      return true;
    },
  });
  const nameRegistration = form.register("full_name", {
    validate: (value) => {
      const result = nameSchema.safeParse(value);
      return result.success || result.error.issues[0]?.message || "Enter your full name.";
    },
  });
  const purokRegistration = form.register("purok", {
    validate: (value) => {
      const result = purokSchema.safeParse(value);
      return result.success || result.error.issues[0]?.message || "Enter your purok.";
    },
  });
  const fulfillmentRegistration = form.register("fulfillment", {
    validate: (value) => {
      const result = fulfillmentSchema.safeParse(value);
      return result.success || result.error.issues[0]?.message || "Choose pick-up or delivery.";
    },
  });

  const onContinueToDetails: FormEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    if (!(await form.trigger("quantity"))) {
      return;
    }
    setStep("details");
  };

  const onContinueFromDetails: FormEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    const detailsAreValid = await form.trigger(["full_name", "purok", "fulfillment"]);
    if (!detailsAreValid) {
      return;
    }
    const quantityIsValid = await form.trigger("quantity");
    if (!quantityIsValid) {
      setStep("quantity");
      return;
    }
    setStep(form.getValues("fulfillment") === "DELIVERY" ? "delivery" : "review");
  };

  const onCreateOrder = form.handleSubmit(async (values) => {
    setSubmitError(null);
    const parsedValues = orderFormSchema.safeParse(values);
    if (!parsedValues.success) {
      for (const issue of parsedValues.error.issues) {
        const fieldName = issue.path[0];
        if (
          fieldName === "full_name" ||
          fieldName === "purok" ||
          fieldName === "quantity" ||
          fieldName === "fulfillment"
        ) {
          form.setError(fieldName, { type: "validation", message: issue.message });
        }
      }
      return;
    }

    const orderRequest: CreateOrderRequest = parsedValues.data;
    try {
      const order = await apiPost<CreateOrderResponse, CreateOrderRequest>(
        "/orders",
        orderRequest,
      );
      setCreatedOrder(order);
      setStep("complete");
      try {
        rememberTrackingCode(order.tracking_code);
      } catch (error: unknown) {
        setStorageWarning(
          error instanceof Error
            ? error.message
            : "This device could not save your tracking code.",
        );
      }
    } catch (error: unknown) {
      setSubmitError(
        error instanceof Error ? error.message : "Your order could not be placed. Try again.",
      );
    }
  });

  if (loadingStore) {
    return (
      <StateMessage
        description="Getting the current price and store hours."
        state="loading"
        title="Loading order details"
      />
    );
  }

  if (storeError || !store) {
    return (
      <div className="stack">
        <StateMessage
          description={storeError ?? "Store pricing is not available yet."}
          state="error"
          title="You cannot place an order right now"
        />
        <Button
          onClick={() => {
            setLoadingStore(true);
            setStoreError(null);
            setRefreshCount((count) => count + 1);
          }}
          variant="secondary"
        >
          Try again
        </Button>
      </div>
    );
  }

  if (!store.is_open) {
    return (
      <StateMessage
        description="You can track an order you already placed from the home page."
        state="empty"
        title="The store is currently closed."
      />
    );
  }

  const formErrors = form.formState.errors;
  const stepIndex = getStepIndex(step);
  const previewTotal = getOrderTotal(quantity, store, fulfillment);
  const deliveryFeeTotal = fulfillment === "DELIVERY" ? quantity * store.delivery_fee : 0;
  const gallonLabel = quantity === 1 ? "gallon" : "gallons";

  if (step === "complete" && createdOrder) {
    return (
      <section aria-labelledby="order-complete-heading" className="order-panel">
        <Card className="order-card order-complete">
          <p className="eyebrow">Order confirmed</p>
          <h1 className="order-heading" id="order-complete-heading">
            Your order is in.
          </h1>
          <p>Keep this tracking code. We also saved it on this device when possible.</p>
          <p className="tracking-code" aria-label={`Tracking code ${createdOrder.tracking_code}`}>
            {createdOrder.tracking_code}
          </p>
          {storageWarning ? (
            <StateMessage
              description={`${storageWarning} Copy the code above so you can track your order.`}
              state="error"
              title="Save your tracking code"
            />
          ) : null}
          <dl className="summary-list">
            <div className="summary-row">
              <dt>Total</dt>
              <dd>{formatPhp(createdOrder.total)}</dd>
            </div>
            <div className="summary-row">
              <dt>Payment</dt>
              <dd>Cash on {createdOrder.fulfillment === "DELIVERY" ? "delivery" : "pick-up"}</dd>
            </div>
          </dl>
          <div className="order-actions">
            <Link
              className="button button--primary"
              href={`/track/${encodeURIComponent(createdOrder.tracking_code)}`}
            >
              Track this order
            </Link>
            <Link className="button button--secondary" href="/">
              Back to home
            </Link>
          </div>
        </Card>
      </section>
    );
  }

  return (
    <section aria-labelledby="order-heading" className="order-panel">
      <div className="order-intro">
        <p className="eyebrow">Order online</p>
        <h1 className="order-heading" id="order-heading">
          Place an order
        </h1>
        <p>Payment is cash at pick-up or on delivery.</p>
      </div>

      <ol aria-label="Order progress" className="step-list">
        {progressSteps.map((label, index) => (
          <li
            aria-current={index === stepIndex ? "step" : undefined}
            aria-label={`${label}${index < stepIndex ? ", complete" : ""}`}
            className={`step-item${index === stepIndex ? " step-item--current" : ""}${
              index < stepIndex ? " step-item--complete" : ""
            }`}
            key={label}
          >
            <span aria-hidden="true" className="step-marker">
              {index + 1}
            </span>
            <span className="step-label">{label}</span>
          </li>
        ))}
      </ol>

      {step === "quantity" ? (
        <form className="order-form" noValidate onSubmit={onContinueToDetails}>
          <Card className="order-card">
            <h2 className="section-heading">How many containers?</h2>
            <TextField
              autoComplete="off"
              error={formErrors.quantity?.message}
              inputMode="numeric"
              label="Quantity"
              max={MAX_ORDER_TOTAL}
              min={1}
              required
              step={1}
              type="number"
              {...quantityRegistration}
            />
            <p className="price-hint">Price per container: {formatPhp(store.unit_price)}</p>
            <div className="order-actions">
              <Button type="submit">Continue</Button>
            </div>
          </Card>
        </form>
      ) : null}

      {step === "details" ? (
        <form className="order-form" noValidate onSubmit={onContinueFromDetails}>
          <Card className="order-card">
            <h2 className="section-heading">Your details</h2>
            <p className="privacy-note">
              We use your name and purok to prepare your order and coordinate pick-up or delivery.
              The tracking page shows only your first name and last initial.
            </p>
            <TextField
              autoComplete="name"
              error={formErrors.full_name?.message}
              label="Full name"
              maxLength={120}
              required
              {...nameRegistration}
            />
            <TextField
              autoComplete="address-level3"
              error={formErrors.purok?.message}
              label="Purok"
              maxLength={120}
              required
              {...purokRegistration}
            />
            <fieldset
              aria-describedby={formErrors.fulfillment ? "fulfillment-error" : undefined}
              aria-invalid={formErrors.fulfillment ? true : undefined}
              className="fulfillment-group"
            >
              <legend>How would you like to get your order?</legend>
              <label className="fulfillment-option">
                <input
                  type="radio"
                  value="PICKUP"
                  {...fulfillmentRegistration}
                />
                <span>Pick-up</span>
              </label>
              <label className="fulfillment-option">
                <input
                  type="radio"
                  value="DELIVERY"
                  {...fulfillmentRegistration}
                />
                <span>Delivery</span>
              </label>
              {formErrors.fulfillment ? (
                <p className="form-field__error" id="fulfillment-error">
                  {formErrors.fulfillment.message}
                </p>
              ) : null}
            </fieldset>
            <div className="order-actions">
              <Button onClick={() => setStep("quantity")} type="button" variant="secondary">
                Back
              </Button>
              <Button type="submit">Continue</Button>
            </div>
          </Card>
        </form>
      ) : null}

      {step === "delivery" ? (
        <Card className="order-card">
          <h2 className="section-heading">Confirm delivery</h2>
          <p>
            Delivery adds {formatPhp(store.delivery_fee)} per gallon × {quantity} {gallonLabel}
            {" "}({formatPhp(deliveryFeeTotal)} total). Do you want to continue?
          </p>
          <div className="order-actions order-actions--stacked">
            <Button onClick={() => setStep("review")} type="button">
              Yes, add {formatPhp(deliveryFeeTotal)}
            </Button>
            <Button
              onClick={() => {
                form.setValue("fulfillment", "PICKUP", { shouldDirty: true });
                setStep("review");
              }}
              type="button"
              variant="secondary"
            >
              No, I&apos;ll pick it up
            </Button>
            <Button onClick={() => setStep("details")} type="button" variant="ghost">
              Back
            </Button>
          </div>
        </Card>
      ) : null}

      {step === "review" ? (
        <form className="order-form" noValidate onSubmit={onCreateOrder}>
          <Card className="order-card">
            <h2 className="section-heading">Review your order</h2>
            <dl className="summary-list">
              <div className="summary-row">
                <dt>Containers</dt>
                <dd>{quantity}</dd>
              </div>
              <div className="summary-row">
                <dt>Price per container</dt>
                <dd>{formatPhp(store.unit_price)}</dd>
              </div>
              <div className="summary-row">
                <dt>
                  Delivery fee
                  {fulfillment === "DELIVERY"
                    ? ` (${quantity} ${gallonLabel} × ${formatPhp(store.delivery_fee)})`
                    : ""}
                </dt>
                <dd>{formatPhp(deliveryFeeTotal)}</dd>
              </div>
              <div className="summary-row summary-row--total">
                <dt>Total</dt>
                <dd>{previewTotal === null ? "Check your quantity" : formatPhp(previewTotal)}</dd>
              </div>
            </dl>
            <p className="privacy-note">
              Pay cash at pick-up or when your delivery arrives. No online payment is needed.
            </p>
            {submitError ? (
              <StateMessage description={submitError} state="error" title="Order not placed" />
            ) : null}
            <div className="order-actions">
              <Button onClick={() => setStep("details")} type="button" variant="secondary">
                Back
              </Button>
              <Button disabled={form.formState.isSubmitting || previewTotal === null} type="submit">
                {form.formState.isSubmitting ? "Placing order..." : "Confirm order"}
              </Button>
            </div>
          </Card>
        </form>
      ) : null}
    </section>
  );
}
