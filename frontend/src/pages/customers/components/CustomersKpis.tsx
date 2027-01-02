import { MetricStrip } from "@/components/MetricStrip";
import type { CustomersSummary } from "@/types/customer";
import { fmtFull, fmtNumber } from "@/utils/format";

export function CustomersKpis({ summary, loading }: { summary: CustomersSummary | null; loading: boolean }) {
  const customers = summary?.total_customers ?? 0;
  const orders = summary?.total_orders ?? 0;
  return <MetricStrip label="Resumo dos clientes" loading={loading} metrics={[
    { label: "Clientes", value: fmtNumber(customers) },
    { label: "Pedidos", value: fmtNumber(orders), detail: customers ? `${(orders / customers).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} por cliente` : undefined },
    { label: "Total faturado", value: fmtFull(summary?.total_spent ?? 0) },
    { label: "Ticket médio", value: fmtFull(summary?.avg_ticket ?? 0) },
  ]} />;
}
