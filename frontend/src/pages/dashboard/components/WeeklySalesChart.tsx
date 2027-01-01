import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import type { DailyRevenue } from "@/types/dashboard";

const days = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const fullDays = ["Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado", "Domingo"];
const percent = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const chartConfig = { share: { label: "Participação", color: "var(--chart-1)" } } satisfies ChartConfig;

export function WeeklySalesChart({ data }: { data: DailyRevenue[] }) {
  const counts = days.map(() => 0);
  for (const row of data) {
    const weekday = new Date(row.date + "T12:00:00Z").getUTCDay();
    if (!Number.isNaN(weekday)) counts[(weekday + 6) % 7] += row.sales;
  }
  const total = counts.reduce((sum, value) => sum + value, 0);
  const rows = counts.map((sales, index) => ({ day: days[index], full: fullDays[index], sales, share: total ? 100 * sales / total : 0 }));

  return (
    <Card className="gap-2 rounded-md py-3 shadow-none ring-0">
      <CardHeader><CardTitle>Vendas por dia da semana</CardTitle><p className="text-xs text-muted-foreground">Participação nas vendas aprovadas do período</p></CardHeader>
      <CardContent className="pb-2">
        {total ? <ChartContainer config={chartConfig} className="aspect-auto h-[var(--dashboard-chart-height,180px)] min-h-24 w-full">
          <BarChart accessibilityLayer data={rows} margin={{ top: 5, left: 0, right: 4, bottom: 0 }}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={6} fontSize={11} interval={0} />
            <YAxis width={38} tickLine={false} axisLine={false} fontSize={10} tickFormatter={value => `${percent.format(value)}%`} />
            <ChartTooltip cursor={false} content={({ active, payload }) => {
              const row = payload?.[0]?.payload as typeof rows[number] | undefined;
              return active && row ? <div className="rounded-md border bg-card px-3 py-2 text-xs shadow-lg">
                <strong>{row.full}</strong><p>{row.sales.toLocaleString("pt-BR")} vendas · {percent.format(row.share)}%</p>
              </div> : null;
            }} />
            <Bar dataKey="share" fill="var(--color-share)" radius={[4, 4, 0, 0]} maxBarSize={32} />
          </BarChart>
        </ChartContainer> : <p className="py-3 text-sm text-muted-foreground">Sem vendas aprovadas neste período.</p>}
      </CardContent>
    </Card>
  );
}
