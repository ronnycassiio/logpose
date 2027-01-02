import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { axisMoney, ChartTip } from "@/components/ChartTip";
import { Panel } from "@/components/Panel";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import type { MrrHistoryPoint } from "@/services/stripe";
import { monthName, monthShort } from "../months";

export function MrrEvolutionChart({ data }: { data: MrrHistoryPoint[] }) {
  return (
    <Panel title="Evolução da receita recorrente">
      {data.length === 0 ? <p className="flex min-h-64 flex-1 items-center justify-center px-4 pb-4 text-sm text-muted-foreground">O histórico aparece depois do primeiro mês com assinaturas</p> : (
        <ChartContainer config={{}} className="aspect-auto min-h-72 w-full flex-1 px-2 pb-3">
          <AreaChart data={data} margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.6} />
            <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} tickFormatter={monthShort} />
            <YAxis tickLine={false} axisLine={false} width={60} tickFormatter={axisMoney} />
            <ChartTooltip cursor={{ stroke: "var(--border)" }} content={({ active, payload, label }) => active && payload?.length
              ? <ChartTip title={monthName(String(label))} rows={[{ label: "Receita recorrente", value: Number(payload[0].value) }]} /> : null} />
            <Area dataKey="mrr" type="monotone" fill="var(--primary)" fillOpacity={0.1} stroke="var(--primary)" strokeWidth={2} isAnimationActive={false} />
          </AreaChart>
        </ChartContainer>
      )}
    </Panel>
  );
}
