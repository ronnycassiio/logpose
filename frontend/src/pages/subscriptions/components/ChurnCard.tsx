import { DetailList } from "@/components/DetailList";
import { Panel } from "@/components/Panel";
import type { SubscriptionMetrics } from "@/services/stripe";

const months = (value: number) => `${value.toLocaleString("pt-BR")} ${value === 1 ? "mês" : "meses"}`;

export function ChurnCard({ metrics }: { metrics: SubscriptionMetrics }) {
  return <Panel title="Retenção"><DetailList items={[
    { label: "Renovam a assinatura", value: `${metrics.renewal_rate.toLocaleString("pt-BR")}%` },
    { label: "Permanência média", value: months(metrics.avg_tenure_months) },
    { label: "Quem cancela sai após", value: months(metrics.avg_cancel_months) },
    { label: "Cancelados no período", value: metrics.total_canceled_period.toLocaleString("pt-BR") },
  ]} /></Panel>;
}
