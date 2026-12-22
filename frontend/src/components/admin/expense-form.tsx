"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/text-field";
import { apiPatch, apiPost } from "@/lib/api-client";
import { formatMoneyInput, parseMoneyInput } from "@/lib/admin-formatters";
import type { Expense, ExpenseCategory, ExpenseRequest } from "@/types/api";

const expenseCategories: ExpenseCategory[] = [
  "Maintenance",
  "Water Refilling Station",
  "Electricity",
  "Supplies",
  "Other",
];
const expenseSchema = z.object({
  category: z.enum(expenseCategories),
  amount: z
    .string()
    .regex(/^\d+(?:\.\d{0,2})?$/, "Enter an amount with up to two decimal places.")
    .refine((value) => parseMoneyInput(value) !== null, "Enter a valid amount."),
  spent_on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date.")
    .refine((value) => {
      const date = new Date(`${value}T00:00:00.000Z`);
      return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
    }, "Choose a valid date."),
  description: z.string().max(1000, "Use 1,000 characters or fewer."),
});
type ExpenseFormValues = z.infer<typeof expenseSchema>;

function getTodayDate(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Manila",
    year: "numeric",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  if (!year || !month || !day) {
    throw new Error("Today's Manila date could not be determined.");
  }
  return `${year}-${month}-${day}`;
}

export function ExpenseForm({
  expense,
  onSaved,
  onCancel,
}: {
  expense?: Expense;
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const [requestError, setRequestError] = useState<string | null>(null);
  const form = useForm<ExpenseFormValues>({
    defaultValues: {
      category: expense?.category ?? "Other",
      amount: expense ? formatMoneyInput(expense.amount) : "",
      spent_on: expense?.spent_on ?? getTodayDate(),
      description: expense?.description ?? "",
    },
    mode: "onBlur",
  });
  const categoryRegistration = form.register("category", {
    validate: (value) => expenseSchema.shape.category.safeParse(value).success || "Choose a category.",
  });
  const amountRegistration = form.register("amount", {
    validate: (value) => {
      const result = expenseSchema.shape.amount.safeParse(value);
      return result.success || result.error.issues[0]?.message || "Enter a valid amount.";
    },
  });
  const dateRegistration = form.register("spent_on", {
    validate: (value) => {
      const result = expenseSchema.shape.spent_on.safeParse(value);
      return result.success || result.error.issues[0]?.message || "Choose a valid date.";
    },
  });
  const descriptionRegistration = form.register("description", {
    validate: (value) => {
      const result = expenseSchema.shape.description.safeParse(value);
      return result.success || result.error.issues[0]?.message || "Enter a shorter description.";
    },
  });

  const submitExpense = form.handleSubmit(async (values) => {
    setRequestError(null);
    const parsed = expenseSchema.safeParse(values);
    const amount = parseMoneyInput(values.amount);
    if (!parsed.success || amount === null) {
      setRequestError("Check the expense details and try again.");
      return;
    }

    const request: ExpenseRequest = {
      ...parsed.data,
      amount,
    };
    try {
      if (expense) {
        await apiPatch<Expense, ExpenseRequest>(`/admin/expenses/${expense.id}`, request);
      } else {
        await apiPost<Expense, ExpenseRequest>("/admin/expenses", request);
      }
      onSaved();
    } catch (error: unknown) {
      setRequestError(
        error instanceof Error ? error.message : "The expense could not be saved.",
      );
    }
  });

  return (
    <Card className="expense-form-card">
      <h2 className="section-heading">{expense ? "Edit expense" : "Add an expense"}</h2>
      <form className="admin-form" noValidate onSubmit={submitExpense}>
        <label className="form-field">
          <span className="form-field__label">Category</span>
          <select className="form-field__input" {...categoryRegistration}>
            {expenseCategories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
          {form.formState.errors.category ? (
            <span className="form-field__error">{form.formState.errors.category.message}</span>
          ) : null}
        </label>
        <TextField
          error={form.formState.errors.amount?.message}
          inputMode="decimal"
          label="Amount (PHP)"
          placeholder="0.00"
          required
          type="text"
          {...amountRegistration}
        />
        <TextField
          error={form.formState.errors.spent_on?.message}
          label="Date"
          required
          type="date"
          {...dateRegistration}
        />
        <label className="form-field">
          <span className="form-field__label">Description</span>
          <textarea
            className="form-field__input admin-textarea"
            maxLength={1000}
            {...descriptionRegistration}
          />
          {form.formState.errors.description ? (
            <span className="form-field__error">
              {form.formState.errors.description.message}
            </span>
          ) : null}
        </label>
        {requestError ? (
          <p className="form-field__error" role="alert">
            {requestError}
          </p>
        ) : null}
        <div className="admin-actions">
          <Button disabled={form.formState.isSubmitting} type="submit">
            {form.formState.isSubmitting ? "Saving..." : expense ? "Save changes" : "Add expense"}
          </Button>
          {onCancel ? (
            <Button onClick={onCancel} type="button" variant="secondary">
              Cancel
            </Button>
          ) : null}
        </div>
      </form>
    </Card>
  );
}
