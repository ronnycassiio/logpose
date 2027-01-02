import { StatGrid } from "@/components/StatGrid";
import type { RefundsSummary } from "@/services/refunds";
import { fmtFull, fmtNumber } from "@/utils/format";

export function RefundsKpis({ summary, loading }: { summary: RefundsSummary | undefined; loading: boolean }) {
  const chargebacks = summary?.chargebacks ?? 0;
  const withReason = summary?.with_reason ?? 0;
  const all = withReason + (summary?.without_reason ?? 0);
  return <StatGrid label="Resumo dos reembolsos" loading={loading && !summary} stats={[
    { label: "Valor reembolsado", value: fmtFull(summary?.refund_amount ?? 0), detail: `em ${fmtNumber(summary?.refunded ?? 0)} ${summary?.refunded === 1 ? "pedido" : "pedidos"}` },
    { label: "Chargebacks", value: fmtFull(summary?.chargeback_amount ?? 0), detail: `em ${fmtNumber(chargebacks)} ${chargebacks === 1 ? "pedido" : "pedidos"}`, tone: chargebacks > 0 ? "negative" : undefined },
    { label: "Taxa de reembolso", value: `${(summary?.refund_rate ?? 0).toLocaleString("pt-BR")}%`, detail: "sobre as vendas do período" },
    { label: "Com motivo registrado", value: fmtNumber(withReason), detail: `de ${fmtNumber(all)}` },
  ]} />;
}
