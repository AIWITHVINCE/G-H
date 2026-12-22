"use client";

import { useId } from "react";

import { formatAdminPhp } from "@/lib/admin-formatters";
import type { DailyFinancial } from "@/types/api";

function getPoints(values: number[], maxValue: number): string {
  return getCoordinates(values, maxValue)
    .map((point) => `${point.x},${point.y}`)
    .join(" ");
}

function getCoordinates(values: number[], maxValue: number) {
  const width = 700;
  const height = 220;
  const padding = 12;
  return values.map((value, index) => ({
    x:
      values.length === 1
        ? width / 2
        : padding + (index / (values.length - 1)) * (width - padding * 2),
    y: height - padding - (value / maxValue) * (height - padding * 2),
  }));
}

export function FinancialLineChart({
  data,
  title = "Income compared with expenses",
}: {
  data: DailyFinancial[];
  title?: string;
}) {
  const titleId = useId();
  const maxValue = Math.max(1, ...data.flatMap((day) => [day.income, day.expenses]));

  if (data.length === 0) {
    return (
      <div className="chart-empty">
        <p>No financial activity for this period yet.</p>
      </div>
    );
  }

  return (
    <div className="financial-chart">
      <svg
        aria-labelledby={titleId}
        className="financial-chart__svg"
        preserveAspectRatio="none"
        role="img"
        viewBox="0 0 700 220"
      >
        <title id={titleId}>{title}</title>
        <line className="chart-grid-line" x1="0" x2="700" y1="208" y2="208" />
        <line className="chart-grid-line" x1="0" x2="700" y1="114" y2="114" />
        <line className="chart-grid-line" x1="0" x2="700" y1="12" y2="12" />
        <polyline
          className="chart-line chart-line--income"
          points={getPoints(
            data.map((day) => day.income),
            maxValue,
          )}
        />
        {getCoordinates(
          data.map((day) => day.income),
          maxValue,
        ).map((point, index) => (
          <circle
            className="chart-point chart-point--income"
            cx={point.x}
            cy={point.y}
            key={`income-${data[index]?.date}`}
            r="4"
          />
        ))}
        <polyline
          className="chart-line chart-line--expenses"
          points={getPoints(
            data.map((day) => day.expenses),
            maxValue,
          )}
        />
        {getCoordinates(
          data.map((day) => day.expenses),
          maxValue,
        ).map((point, index) => (
          <circle
            className="chart-point chart-point--expenses"
            cx={point.x}
            cy={point.y}
            key={`expense-${data[index]?.date}`}
            r="4"
          />
        ))}
      </svg>
      <div aria-label="Chart legend" className="chart-legend">
        <span className="chart-legend__item">
          <span aria-hidden="true" className="chart-legend__swatch chart-legend__swatch--income" />
          Income
        </span>
        <span className="chart-legend__item">
          <span
            aria-hidden="true"
            className="chart-legend__swatch chart-legend__swatch--expenses"
          />
          Expenses
        </span>
      </div>
      <details className="chart-data">
        <summary>View daily figures</summary>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Income</th>
                <th scope="col">Expenses</th>
              </tr>
            </thead>
            <tbody>
              {data.map((day) => (
                <tr key={day.date}>
                  <th scope="row">{day.date}</th>
                  <td>{formatAdminPhp(day.income)}</td>
                  <td>{formatAdminPhp(day.expenses)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
