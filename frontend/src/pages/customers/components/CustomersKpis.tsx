import { StatGrid } from "@/components/StatGrid";
import type { CustomersSummary } from "@/types/customer";
import { fmtFull, fmtNumber } from "@/utils/format";

export function CustomersKpis({ summary, loading }: { summary: CustomersSummary | null; loading: boolean }) {
  const customers = summary?.total_customers ?? 0;
  const orders = summary?.total_orders ?? 0;
  const repeat = summary?.repeat_customers ?? 0;
  return <StatGrid label="Resumo dos clientes" loading={loading && !summary} stats={[
    { label: "Total comprado", value: fmtFull(summary?.total_spent ?? 0), detail: `em ${fmtNumber(orders)} ${orders === 1 ? "pedido" : "pedidos"}` },
    { label: "Clientes", value: fmtNumber(customers), detail: "com primeira compra no período" },
    { label: "Compraram mais de uma vez", value: fmtNumber(repeat), detail: customers ? `${Math.round(repeat / customers * 100)}% dos clientes` : undefined },
    { label: "Ticket médio", value: fmtFull(summary?.avg_ticket ?? 0), detail: "por pedido" },
  ]} />;
}
