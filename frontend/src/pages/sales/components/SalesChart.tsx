import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Panel } from "@/components/Panel";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import type { SalesSummary } from "@/types/sale";
import { fmtFull } from "@/utils/format";

type Point = NonNullable<SalesSummary["series"]>[number];
const titles = { hour: "Faturamento por hora", day: "Faturamento por dia", month: "Faturamento por mês" };

function label(at: string, unit: keyof typeof titles) {
  if (unit === "hour") return `${at.slice(11, 13)}h`;
  if (unit === "day") return `${at.slice(8, 10)}/${at.slice(5, 7)}`;
  return new Date(`${at}-15T12:00:00`).toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }).replace(".", "").replace(" de ", "/");
}

export function SalesChart({ summary }: { summary: SalesSummary | null }) {
  const unit = summary?.series_unit ?? "day";
  const series = summary?.series ?? [];
  const empty = !series.some((point) => point.sales > 0);
  return (
    <Panel title={titles[unit]}>
      {empty ? <div className="flex min-h-52 flex-1 items-center justify-center px-4 pb-4 text-sm text-muted-foreground">Nenhuma venda aprovada neste período</div> : (
        <ChartContainer config={{ revenue: { label: "Faturamento", color: "var(--chart-1)" } }} className="aspect-auto min-h-52 w-full flex-1 px-2 pb-3">
          <BarChart data={series} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.6} />
            <XAxis dataKey="at" tickLine={false} axisLine={false} tickMargin={8} minTickGap={20} tickFormatter={(at: string) => label(at, unit)} />
            <YAxis tickLine={false} axisLine={false} width={56} tickCount={4} tickFormatter={(value: number) => value >= 1000 ? `${(value / 1000).toLocaleString("pt-BR")} mil` : value.toLocaleString("pt-BR")} />
            <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.6 }} content={({ active, payload }) => {
              const point = payload?.[0]?.payload as Point | undefined;
              return active && point ? <div className="rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-sm">
                <p className="text-muted-foreground">{label(point.at, unit)}</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums">{fmtFull(point.revenue)}</p>
                <p className="tabular-nums text-muted-foreground">{point.sales} {point.sales === 1 ? "venda" : "vendas"}</p>
              </div> : null;
            }} />
            <Bar dataKey="revenue" fill="var(--color-revenue)" radius={[3, 3, 0, 0]} maxBarSize={36} isAnimationActive={false} />
          </BarChart>
        </ChartContainer>
      )}
    </Panel>
  );
}
