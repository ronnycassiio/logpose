import { MetricStrip } from "@/components/MetricStrip";
import type { RecoverySummary } from "@/services/recovery";
import { fmtFull, fmtNumber } from "@/utils/format";

const channels = [["whatsapp", "WhatsApp"], ["email", "E-mail"], ["sms", "SMS"], ["back_redirect", "BackRedirect"], ["other", "Outro"]] as const;

export function RecoveryKpis({ summary, loading }: { summary: RecoverySummary | null; loading?: boolean }) {
  const recovered = summary?.recovered ?? 0;
  const byChannel = channels.filter(([key]) => summary?.by_channel?.[key]);
  return <div className="space-y-2">
    <MetricStrip label="Resumo da recuperação" loading={loading} metrics={[
      { label: "Valor em aberto", value: fmtFull(summary?.lost_amount ?? 0) },
      { label: "Oportunidades", value: fmtNumber(summary?.total ?? 0) },
      { label: "Recuperadas", value: fmtNumber(recovered) },
      { label: "Taxa de recuperação", value: `${(summary?.recovery_rate ?? 0).toLocaleString("pt-BR")}%` },
      { label: "Valor recuperado", value: fmtFull(summary?.recovered_amount ?? 0), tone: recovered > 0 ? "positive" : undefined },
    ]} />
    {!loading && byChannel.length > 0 && <p className="px-5 text-sm text-muted-foreground">
      Recuperadas por canal: {byChannel.map(([key, name]) => `${name} ${fmtNumber(summary!.by_channel[key])}`).join(", ")}
    </p>}
  </div>;
}
