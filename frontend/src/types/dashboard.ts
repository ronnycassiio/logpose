// ── Dashboard API types ──────────────────────────────────

export interface DashboardKpis {
  total_revenue: number;
  total_spend: number;
  profit: number;
  total_sales: number;
  average_ticket: number;
  cpa: number;
  roas: number;
  profit_margin: number;
  conversion_rate: number;
  total_clicks: number;
  chargeback_amount: number;
  chargeback_rate: number;
  refunded_count: number;
  refund_rate?: number;
  chargeback_count: number;
}

export interface DailyRevenue {
  date: string;
  revenue: number;
  spend: number;
  profit: number;
  sales: number;
}

export interface PlatformDist {
  name: string;
  value: number;
  sales: number;
  fill: string;
}

export interface TopCampaign {
  name: string;
  spend: number;
  revenue: number;
  sales: number;
  profit: number;
  roas: number;
  cpa: number;
}

export interface HourlySale {
  hour: string;
  sales: number;
  revenue: number;
}

export interface ConversionFunnel {
  link_clicks: number;
  landing_page_views: number;
  checkout_starts: number;
  add_to_cart: number;
  orders_started: number;
  orders_approved: number;
}

export interface DashboardCosts {
  product_cost: number;
  orders_without_product_cost: number;
  gross_revenue?: number;
  known_gross_revenue?: number;
  received_revenue?: number;
  sale_fees?: number;
  meta_tax?: number;
  orders_without_gross?: number;
  orders_without_fee_data?: number;
}

export interface SalesSource { name: string; sales: number; revenue: number }

export interface PaymentSale { method: "pix" | "card" | "boleto" | "other" | "unknown"; sales: number }

export interface PaymentApproval { method: "card" | "pix" | "boleto"; approved: number; total: number }

export interface DashboardSummaryContext { lifetime_revenue: number; traffic_sources: string[] }

export interface DashboardOverview {
  payment_approval?: PaymentApproval[];
  sales_by_product?: SalesSource[];
  sales_by_payment?: PaymentSale[];
  sales_by_source?: SalesSource[];
  costs?: DashboardCosts;
  conversion_funnel?: ConversionFunnel | null;
  kpis: DashboardKpis;
  daily_revenue: DailyRevenue[];
  platform_distribution: PlatformDist[];
  top_campaigns: TopCampaign[];
  hourly_sales: HourlySale[];
  meta_error?: string | null;
}
