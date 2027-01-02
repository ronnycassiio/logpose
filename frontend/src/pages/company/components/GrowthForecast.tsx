import { Panel, RankedList } from "@/components/Panel";
import type { MonthlyFinancial } from "@/types/company";
import { fmtFull } from "@/utils/format";

/** Meses do melhor para o pior, com a diferença para o recorde. */
export function GrowthForecast({ data }: { data: MonthlyFinancial[] }) {
  const months = data.filter((row) => row.revenue > 0).sort((a, b) => b.revenue - a.revenue);
  const best = months[0]?.revenue ?? 0;
  return (
    <Panel title="Melhores meses">
      <RankedList empty="Os meses aparecem aqui depois da primeira venda" items={months.slice(0, 6).map((row, index) => ({
        key: row.month, label: `${row.label} de ${row.month.slice(0, 4)}`, value: fmtFull(row.revenue), weight: row.revenue,
        detail: index ? `${Math.round((row.revenue / best - 1) * 100)}%` : "recorde",
      }))} />
    </Panel>
  );
}
