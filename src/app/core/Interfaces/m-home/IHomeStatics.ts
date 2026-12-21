export interface IPeakHour {
  hour: string;
  orders_count: number;
}

export interface IHourlyOrder {
  hour: number;
  from: string;
  to: string;
  label: string;
  orders_count: number;
  total_amount: number | string;
  is_highlighted: boolean;
}

export interface IHourlySummary {
  total_orders: number;
  total_amount: number | string;
  max_orders_in_hour: number;
  highlighted_hours: number[];
}

export interface ISuperAdminResponse {
  totalOrders: number;
  totalDelivered: number;
  totalCancelled: number;
  totalPending?: number;
  totalOrdersMoney: number | string;
  totalDeliveredMoney: number | string;
  totalCancelledMoney: number | string;
  totalPendingMoney?: number | string;
  peak_hour?: IPeakHour | null;
  hourly_orders?: IHourlyOrder[];
  hourly_summary?: IHourlySummary | null;
  branches: Branch[];
  usersTotal: number;
  categoriesTotal: number;
  productsTotal: number;
}

export interface Branch {
  id: number;
  title_ar: string;
  title_en: string;
  total_orders: number;
  total_orders_money: number | string;
  delivered_orders: number;
  delivered_orders_money: number | string;
  cancelled_orders: number;
  cancelled_orders_money: number | string;
  pending_orders?: number;
  pending_orders_money?: number | string;
}
