import { DetailList } from "@/components/DetailList";
import { Panel } from "@/components/Panel";
import type { TrialMetrics } from "@/services/stripe";
import { fmtFull } from "@/utils/format";

export function TrialCard({ trials }: { trials: TrialMetrics }) {
  return <Panel title="Períodos de teste"><DetailList items={[
    { label: "Em teste agora", value: trials.count.toLocaleString("pt-BR") },
    { label: "Valor se todos assinarem", value: fmtFull(trials.potential_value) },
    { label: "Viram clientes", value: `${trials.conversion_rate.toLocaleString("pt-BR")}%` },
    { label: "Não continuam", value: `${trials.churn_rate.toLocaleString("pt-BR")}%` },
  ]} /></Panel>;
}
