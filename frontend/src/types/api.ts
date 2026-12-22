export type Fulfillment = "PICKUP" | "DELIVERY";

export type OrderStatus =
  | "PLACED"
  | "NOTICED"
  | "PROCESSING"
  | "READY"
  | "RECEIVED"
  | "CANCELLED";

export interface StoreSettings {
  unit_price: number;
  delivery_fee: number;
  is_open: boolean;
}

export interface CreateOrderRequest {
  full_name: string;
  purok: string;
  quantity: number;
  fulfillment: Fulfillment;
}

export interface CreateOrderResponse {
  tracking_code: string;
  quantity: number;
  unit_price: number;
  delivery_fee: number;
  total: number;
  fulfillment: Fulfillment;
  status: OrderStatus;
  created_at: string;
}

export interface TrackingOrder {
  tracking_code: string;
  customer_name: string;
  quantity: number;
  unit_price: number;
  delivery_fee: number;
  total: number;
  fulfillment: Fulfillment;
  status: OrderStatus;
  admin_note: string;
  created_at: string;
}

export interface AdminIdentity {
  id: number;
  email: string;
}

export interface AdminOrder {
  id: number;
  tracking_code: string;
  full_name: string;
  purok: string;
  quantity: number;
  unit_price: number;
  delivery_fee: number;
  total: number;
  fulfillment: Fulfillment;
  status: OrderStatus;
  admin_note: string;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

export type ExpenseCategory =
  | "Maintenance"
  | "Water Refilling Station"
  | "Electricity"
  | "Supplies"
  | "Other";

export interface Expense {
  id: number;
  category: ExpenseCategory;
  amount: number;
  spent_on: string;
  description: string;
  created_at: string;
}

export interface FinancialTotals {
  income: number;
  walk_in_income: number;
  expenses: number;
  profit: number;
}

export interface DailyFinancial {
  date: string;
  income: number;
  expenses: number;
}

export interface WalkInSale {
  id: number;
  quantity: number;
  unit_price: number;
  amount: number;
  sold_at: string;
  voided_at: string | null;
  void_reason: string | null;
}

export interface WalkInSaleRequest {
  quantity: number;
}

export interface WalkInSaleVoidRequest {
  reason: string;
}

export interface DashboardResponse {
  today_orders: number;
  active_orders_by_status: Record<string, number>;
  monthly_totals: FinancialTotals;
  latest_orders: AdminOrder[];
  latest_expenses: Expense[];
  latest_walk_in_sales: WalkInSale[];
  income_vs_expenses: DailyFinancial[];
}

export interface UpdateOrderRequest {
  status: OrderStatus;
  admin_note: string;
}

export interface ExpenseRequest {
  category: ExpenseCategory;
  amount: number;
  spent_on: string;
  description: string;
}

export type AdminSettings = StoreSettings;

export type UpdateSettingsRequest = AdminSettings;
