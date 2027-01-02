import { MetricStrip } from "@/components/MetricStrip";
import type { SalesSummary } from "@/types/sale";
import { fmtFull, fmtNumber } from "@/utils/format";

export function SalesKpis({ summary, loading }: { summary: SalesSummary | null; loading: boolean }) {
  const approved = summary?.approved ?? 0;
  const total = summary?.total ?? 0;
  const chargebacks = summary?.chargebacks ?? 0;
  return <MetricStrip label="Resumo das vendas" loading={loading} metrics={[
    { label: "Faturamento aprovado", value: fmtFull(summary?.revenue ?? 0) },
    { label: "Vendas aprovadas", value: fmtNumber(approved), detail: total ? `de ${fmtNumber(total)} pedidos` : undefined },
    { label: "Ticket médio", value: fmtFull(summary?.avg_ticket ?? 0) },
    { label: "Pendentes", value: fmtNumber(summary?.pending ?? 0) },
    { label: "Reembolsos", value: fmtNumber(summary?.refunded ?? 0) },
    { label: "Chargebacks", value: fmtNumber(chargebacks), tone: chargebacks > 0 ? "negative" : undefined },
  ]} />;
}
