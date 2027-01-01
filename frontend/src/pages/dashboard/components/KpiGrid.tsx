import {
  RiMoneyDollarBoxLine, RiLineChartLine, RiBarChartLine, RiFocus3Line,
  RiShoppingBagLine, RiPercentLine, RiErrorWarningLine, RiFundsLine,
} from "@remixicon/react";
import type { ComponentProps } from "react";
import { KpiCard } from "./KpiCard";
import type { DashboardKpis } from "@/types/dashboard";
import { fmtCompact } from "@/utils/format";
import { financialMetrics, type DashboardDeductions } from "../financialMetrics";

interface KpiGridProps extends DashboardDeductions {
  kpis: DashboardKpis;
}

const percent = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const multiplier = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function resultTone(value: number | null): "default" | "profit" | "loss" {
  if (value === null || value === 0) return "default";
  return value > 0 ? "profit" : "loss";
}

export function dashboardMetrics({ kpis, ...deductions }: KpiGridProps) {
  const { revenue, netRevenue, profit, margin, roi, roas } = financialMetrics(kpis, deductions);
  const paidOrders = kpis.total_sales + kpis.refunded_count + kpis.chargeback_count;
  const refundRate = kpis.refund_rate ?? (paidOrders ? kpis.refunded_count / paidOrders * 100 : 0);
  return {
    revenue: { title: deductions.missingGross ? "Faturamento registrado" : "Faturamento", value: fmtCompact(revenue),
      rawValue: revenue, icon: RiMoneyDollarBoxLine,
      explanation: deductions.missingGross ? "Inclui o valor disponível para pedidos históricos sem o total bruto pago." : undefined },
    netRevenue: { title: "Faturamento líquido", value: fmtCompact(netRevenue), rawValue: netRevenue,
      icon: RiMoneyDollarBoxLine, explanation: "Valor recebido, descontados custos de produto e taxas adicionais por venda." },
    spend: { title: "Gastos com anúncios", value: fmtCompact(kpis.total_spend), rawValue: kpis.total_spend,
      icon: RiBarChartLine },
    cpa: { title: "CPA", value: kpis.total_sales && kpis.total_spend ? fmtCompact(kpis.cpa) : "—",
      rawValue: kpis.total_sales && kpis.total_spend ? kpis.cpa : undefined, icon: RiFocus3Line,
      explanation: "Gastos com anúncios divididos pelo número de vendas aprovadas." },
    profit: { title: "Lucro", value: fmtCompact(profit), rawValue: profit,
      icon: RiLineChartLine, variant: resultTone(profit),
      explanation: "Faturamento líquido menos mídia, imposto sobre anúncios e custos gerais quando ativados." },
    margin: { title: "Margem de lucro", value: margin === null ? "—" : `${percent.format(margin)}%`,
      icon: RiPercentLine, variant: resultTone(margin),
      explanation: "Lucro dividido pelo faturamento bruto. Sem gasto com anúncios no período, a margem é exibida como 0%." },
    roas: { title: "ROAS", value: roas === null ? "—" : `${multiplier.format(roas)}x`,
      icon: RiFocus3Line, variant: resultTone(roas === null ? null : roas - 1),
      explanation: "Faturamento bruto dividido pelos gastos com anúncios. 1x significa que a receita igualou o custo da mídia." },
    roi: { title: "ROI", value: roi === null ? "—" : `${percent.format(roi)}%`,
      icon: RiFundsLine, variant: resultTone(roi),
      explanation: "Lucro dividido pelos custos registrados e pelas deduções ativadas. Sem custos registrados, o ROI fica indisponível." },
    sales: { title: "Vendas", value: kpis.total_sales.toLocaleString("pt-BR"),
      icon: RiShoppingBagLine },
    averageTicket: { title: "Ticket médio", value: fmtCompact(kpis.average_ticket), rawValue: kpis.average_ticket,
      icon: RiMoneyDollarBoxLine },
    refunds: { title: "Reembolso", value: `${percent.format(refundRate)}%`, icon: RiErrorWarningLine,
      variant: refundRate > 0 ? "loss" as const : "default" as const,
      explanation: "Pedidos reembolsados sobre o total de pedidos que tiveram pagamento aprovado." },
  } satisfies Record<string, ComponentProps<typeof KpiCard>>;
}
