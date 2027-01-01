import type { DashboardKpis } from "@/types/dashboard";

export interface DashboardDeductions {
  opCostsEnabled: boolean;
  opCostsTotal: number;
  productCost?: number;
  grossRevenue?: number;
  missingGross?: boolean;
  receivedRevenue?: number;
  saleFees?: number;
  metaTax?: number;
}

export function financialMetrics(kpis: DashboardKpis, deductions: DashboardDeductions) {
  const revenue = deductions.grossRevenue ?? kpis.total_revenue;
  const received = deductions.receivedRevenue ?? kpis.total_revenue;
  const operatingCosts = deductions.opCostsEnabled ? deductions.opCostsTotal : 0;
  const saleCosts = (deductions.productCost ?? 0) + (deductions.saleFees ?? 0);
  const adCosts = kpis.total_spend + (deductions.metaTax ?? 0);
  const costs = saleCosts + adCosts + operatingCosts + Math.max(0, revenue - received);
  const netRevenue = received - saleCosts;
  const profit = netRevenue - adCosts - operatingCosts;
  let margin: number | null = null;
  if (kpis.total_spend === 0) margin = 0;
  else if (revenue > 0) margin = profit / revenue * 100;

  return {
    revenue,
    netRevenue,
    profit,
    margin,
    roi: costs > 0 ? profit / costs * 100 : null,
    roas: kpis.total_spend > 0 ? revenue / kpis.total_spend : null,
  };
}
