import { StatGrid } from "@/components/StatGrid";
import type { SubscriptionMetrics } from "@/services/stripe";
import { fmtFull, fmtNumber } from "@/utils/format";

export function SubscriptionKpiGrid({ metrics }: { metrics: SubscriptionMetrics }) {
  return <StatGrid label="Resumo das assinaturas" stats={[
    { label: "Receita recorrente por mês (MRR)", value: fmtFull(metrics.mrr), detail: `${fmtFull(metrics.arr)} por ano` },
    { label: "Assinantes ativos", value: fmtNumber(metrics.active_customers), detail: `${fmtNumber(metrics.new_customers_month)} novos no mês` },
    { label: "Cancelamento (churn)", value: `${metrics.churn_rate.toLocaleString("pt-BR")}%`, detail: `${fmtNumber(metrics.total_canceled_period)} cancelados no período`, tone: metrics.churn_rate > 5 ? "negative" : undefined },
    { label: "Valor por cliente (LTV)", value: fmtFull(metrics.ltv), detail: `ticket médio de ${fmtFull(metrics.ticket_medio)}` },
  ]} />;
}
