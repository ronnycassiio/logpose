import { MetricStrip } from "@/components/MetricStrip";
import type { RefundsSummary } from "@/services/refunds";
import { fmtFull, fmtNumber } from "@/utils/format";

export function RefundsKpis({ summary, loading }: { summary: RefundsSummary | undefined; loading: boolean }) {
  const chargebacks = summary?.chargebacks ?? 0;
  const withReason = summary?.with_reason ?? 0;
  const all = withReason + (summary?.without_reason ?? 0);
  return <MetricStrip label="Resumo dos reembolsos" loading={loading} metrics={[
    { label: "Valor reembolsado", value: fmtFull(summary?.refund_amount ?? 0) },
    { label: "Reembolsos", value: fmtNumber(summary?.total_refunds ?? 0) },
    { label: "Taxa de reembolso", value: `${(summary?.refund_rate ?? 0).toLocaleString("pt-BR")}%` },
    { label: "Chargebacks", value: fmtNumber(chargebacks), detail: chargebacks ? fmtFull(summary?.chargeback_amount ?? 0) : undefined, tone: chargebacks > 0 ? "negative" : undefined },
    { label: "Com motivo registrado", value: fmtNumber(withReason), detail: all ? `de ${fmtNumber(all)}` : undefined },
  ]} />;
}
