"use client";

import { useState } from "react";

import { AdminPageHeading } from "@/components/admin/admin-page-heading";
import { ExpenseForm } from "@/components/admin/expense-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StateMessage } from "@/components/ui/state-message";
import { apiDelete } from "@/lib/api-client";
import { formatAdminPhp, getCurrentManilaMonth } from "@/lib/admin-formatters";
import { formatManilaDateTime } from "@/lib/formatters";
import { useApiResource } from "@/lib/use-api-resource";
import type { Expense } from "@/types/api";

export function ExpensesPage() {
  const [month, setMonth] = useState(() => getCurrentManilaMonth());
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const path = `/admin/expenses${month ? `?month=${encodeURIComponent(month)}` : ""}`;
  const { data: expenses, error, isLoading, retry } = useApiResource<Expense[]>(path);

  async function deleteExpense(expenseId: number) {
    setWorking(true);
    setDeleteError(null);
    try {
      await apiDelete(`/admin/expenses/${expenseId}`);
      setDeletingId(null);
      retry();
    } catch (requestError: unknown) {
      setDeleteError(
        requestError instanceof Error ? requestError.message : "The expense could not be deleted.",
      );
    } finally {
      setWorking(false);
    }
  }

  function onExpenseSaved() {
    setAdding(false);
    setEditingId(null);
    retry();
  }

  return (
    <div className="admin-page">
      <AdminPageHeading
        description="Record and manage station expenses. Amounts are saved in centavos."
        eyebrow="Admin"
        title="Expenses"
      />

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
        <Button
          onClick={() => {
            setMonth("");
          }}
          variant="secondary"
        >
          Show all months
        </Button>
        <Button
          onClick={() => {
            setAdding((current) => !current);
            setEditingId(null);
          }}
        >
          {adding ? "Close form" : "Add expense"}
        </Button>
      </div>

      {adding ? (
        <ExpenseForm onCancel={() => setAdding(false)} onSaved={onExpenseSaved} />
      ) : null}
      {deleteError ? (
        <StateMessage description={deleteError} state="error" title="Delete failed" />
      ) : null}
      {isLoading ? (
        <StateMessage
          description="Getting expenses for the selected period."
          state="loading"
          title="Loading expenses"
        />
      ) : null}
      {error ? (
        <div className="stack">
          <StateMessage description={error} state="error" title="Expenses unavailable" />
          <Button onClick={retry} variant="secondary">
            Try again
          </Button>
        </div>
      ) : null}
      {expenses && expenses.length > 0 ? (
        <section aria-label="Expenses" className="admin-record-list">
          {expenses.map((expense) => (
            <div className="admin-record" key={expense.id}>
              {editingId === expense.id ? (
                <ExpenseForm
                  expense={expense}
                  onCancel={() => setEditingId(null)}
                  onSaved={onExpenseSaved}
                />
              ) : (
                <Card className="expense-record-card">
                  <div className="admin-record__header">
                    <div>
                      <h2>{expense.category}</h2>
                      <p>{formatManilaDateTime(`${expense.spent_on}T00:00:00Z`)}</p>
                    </div>
                    <strong>{formatAdminPhp(expense.amount)}</strong>
                  </div>
                  {expense.description ? <p>{expense.description}</p> : null}
                  {deletingId === expense.id ? (
                    <div className="confirm-action">
                      <p>Delete this expense? This cannot be undone.</p>
                      <div className="admin-actions">
                        <Button
                          disabled={working}
                          onClick={() => deleteExpense(expense.id)}
                        >
                          {working ? "Deleting..." : "Confirm delete"}
                        </Button>
                        <Button
                          disabled={working}
                          onClick={() => setDeletingId(null)}
                          variant="secondary"
                        >
                          Keep expense
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="admin-actions">
                      <Button
                        onClick={() => {
                          setEditingId(expense.id);
                          setAdding(false);
                        }}
                        variant="secondary"
                      >
                        Edit
                      </Button>
                      <Button
                        onClick={() => {
                          setDeletingId(expense.id);
                          setDeleteError(null);
                        }}
                        variant="ghost"
                      >
                        Delete
                      </Button>
                    </div>
                  )}
                </Card>
              )}
            </div>
          ))}
        </section>
      ) : null}
      {expenses && expenses.length === 0 ? (
        <StateMessage
          description="Change the month filter or add a new expense."
          state="empty"
          title="No expenses for this period"
        />
      ) : null}
    </div>
  );
}
