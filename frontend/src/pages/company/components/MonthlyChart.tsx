import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { axisMoney, ChartLegend, ChartTip } from "@/components/ChartTip";
import { Panel } from "@/components/Panel";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { CompanySettings, MonthlyFinancial } from "@/types/company";

const series = [
  { key: "revenue", label: "Faturamento", color: "var(--chart-1)" },
  { key: "spend", label: "Anúncios", color: "color-mix(in srgb, var(--muted-foreground) 55%, transparent)" },
  { key: "profit", label: "Lucro líquido", color: "var(--chart-2)" },
] as const;

export function MonthlyChart({ data, settings }: { data: MonthlyFinancial[]; settings: CompanySettings }) {
  const years = useMemo(() => [...new Set(data.map((row) => row.month.slice(0, 4)))].sort((a, b) => b.localeCompare(a)), [data]);
  const [year, setYear] = useState(years[0] || String(new Date().getFullYear()));
  const fixed = settings.operational_costs.reduce((sum, cost) => sum + cost.amount, 0);
  const rows = data.filter((row) => row.month.startsWith(year)).map((row) => ({ ...row, profit: row.revenue > 0 ? row.profit - fixed : 0 }));

  return (
    <Panel title="Mês a mês" actions={<div className="flex flex-wrap items-center gap-4">
      <ChartLegend items={[...series]} />
      <Select value={year} onValueChange={setYear}>
        <SelectTrigger aria-label="Ano" className="h-8 w-24"><SelectValue /></SelectTrigger>
        <SelectContent>{years.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent>
      </Select>
    </div>}>
      <ChartContainer config={{}} className="aspect-auto h-80 w-full px-2 pb-3">
        <BarChart data={rows} barGap={2} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.6} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
          <YAxis tickLine={false} axisLine={false} width={60} tickFormatter={axisMoney} />
          <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.6 }} content={({ active, payload, label }) => active && payload?.length
            ? <ChartTip title={String(label)} rows={series.map((item) => ({ ...item, value: Number(payload[0].payload[item.key]) }))} /> : null} />
          {series.map((item) => <Bar key={item.key} dataKey={item.key} fill={item.color} radius={[3, 3, 0, 0]} maxBarSize={20} isAnimationActive={false} />)}
        </BarChart>
      </ChartContainer>
    </Panel>
  );
}
