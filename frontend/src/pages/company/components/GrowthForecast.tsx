import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { calcCompanyKpis } from "@/utils/company-kpis";
import type { MonthlyFinancial, CompanySettings } from "@/types/company";
import { fmtCompact } from "@/utils/format";

interface GrowthForecastProps {
  data: MonthlyFinancial[];
  settings: CompanySettings;
}

const trendFormat = new Intl.NumberFormat("pt-BR", {
  style: "percent", signDisplay: "exceptZero", maximumFractionDigits: 1,
});

export function GrowthForecast({ data, settings }: GrowthForecastProps) {
  const kpis = calcCompanyKpis(data, settings);
  const activeMonths = data.filter(month => month.revenue > 0);
  const bestMonth = activeMonths.reduce<MonthlyFinancial | null>(
    (best, month) => !best || month.revenue > best.revenue ? month : best, null,
  );
  const lastMonth = activeMonths.at(-1);
  const year = lastMonth?.month.slice(0, 4) ?? new Date().getFullYear();
  const items = [
    { label: `Projeção para ${year}`, value: lastMonth ? fmtCompact(kpis.projectedAnnualRevenue) : "—" },
    { label: "Melhor mês", value: bestMonth ? `${bestMonth.label} · ${fmtCompact(bestMonth.revenue)}` : "—" },
    { label: "Último mês", value: lastMonth ? fmtCompact(lastMonth.revenue) : "—" },
    { label: "Variação mensal", value: activeMonths.length > 1 ? trendFormat.format(kpis.growthRate / 100) : "—" },
  ];

  return (
    <Card className="gap-3 border-border/40 py-4 shadow-none">
      <CardHeader><CardTitle>Previsão de crescimento</CardTitle></CardHeader>
      <CardContent>
        <dl className="divide-y divide-border/65">
          {items.map(({ label, value }) => (
            <div key={label} className="flex items-baseline justify-between gap-2 py-2.5">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="text-right text-sm font-medium tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {activeMonths.length > 0 && <table className="mt-4 w-full text-xs">
          <thead className="border-b text-muted-foreground">
            <tr><th scope="col" className="pb-2 text-left font-medium">Mês</th>
              <th scope="col" className="pb-2 text-right font-medium">Faturamento</th></tr>
          </thead>
          <tbody className="divide-y divide-border/65">
            {activeMonths.map(month => (
              <tr key={month.month}>
                <th scope="row" className="py-2 text-left font-normal">{month.label}</th>
                <td className="py-2 text-right tabular-nums">{fmtCompact(month.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>}
      </CardContent>
    </Card>
  );
}
