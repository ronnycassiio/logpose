import { StatGrid } from "@/components/StatGrid";
import type { SalesSummary } from "@/types/sale";
import { fmtFull, fmtNumber } from "@/utils/format";

export function SalesKpis({ summary, loading }: { summary: SalesSummary | null; loading: boolean }) {
  const approved = summary?.approved ?? 0;
  const total = summary?.total ?? 0;
  const lost = (summary?.refunded ?? 0) + (summary?.chargebacks ?? 0);
  return <StatGrid label="Resumo das vendas" loading={loading && !summary} stats={[
    { label: "Faturamento aprovado", value: fmtFull(summary?.revenue ?? 0), detail: "antes de taxas e custos" },
    { label: "Vendas aprovadas", value: fmtNumber(approved), detail: `de ${fmtNumber(total)} ${total === 1 ? "pedido" : "pedidos"}` },
    { label: "Ticket médio", value: fmtFull(summary?.avg_ticket ?? 0), detail: "por venda aprovada" },
    { label: "Reembolsos e chargebacks", value: fmtNumber(lost), detail: fmtFull((summary?.amounts?.refunded ?? 0) + (summary?.amounts?.chargeback ?? 0)), tone: lost > 0 ? "negative" : undefined },
  ]} />;
}
