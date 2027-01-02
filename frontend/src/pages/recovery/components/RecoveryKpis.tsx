import { StatGrid } from "@/components/StatGrid";
import type { RecoverySummary } from "@/services/recovery";
import { fmtFull, fmtNumber } from "@/utils/format";

export function RecoveryKpis({ summary, loading }: { summary: RecoverySummary | null; loading?: boolean }) {
  const recovered = summary?.recovered ?? 0;
  return <StatGrid label="Resumo da recuperação" loading={loading && !summary} stats={[
    { label: "Valor em aberto", value: fmtFull(summary?.lost_amount ?? 0), detail: `em ${fmtNumber(summary?.pending ?? 0)} ${summary?.pending === 1 ? "oportunidade" : "oportunidades"}` },
    { label: "Valor recuperado", value: fmtFull(summary?.recovered_amount ?? 0), tone: recovered > 0 ? "positive" : undefined, detail: `em ${fmtNumber(recovered)} ${recovered === 1 ? "venda" : "vendas"}` },
    { label: "Taxa de recuperação", value: `${(summary?.recovery_rate ?? 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`, detail: `de ${fmtNumber(summary?.total ?? 0)} no período` },
    { label: "Ticket em aberto", value: fmtFull(summary?.pending ? summary.lost_amount / summary.pending : 0), detail: "por oportunidade" },
  ]} />;
}
