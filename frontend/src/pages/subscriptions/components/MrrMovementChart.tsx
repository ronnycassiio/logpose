import { Bar, BarChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from "recharts";
import { axisMoney, ChartLegend, ChartTip } from "@/components/ChartTip";
import { Panel } from "@/components/Panel";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import type { MrrHistoryPoint } from "@/services/stripe";
import { monthName, monthShort } from "../months";

const colors = { gained: "var(--chart-2)", lost: "var(--destructive)" };

export function MrrMovementChart({ data }: { data: MrrHistoryPoint[] }) {
  const rows = data.map((row) => ({ ...row, lost: -row.churned_mrr }));
  return (
    <Panel title="O que entrou e o que saiu" actions={<ChartLegend items={[{ label: "Novas assinaturas", color: colors.gained }, { label: "Cancelamentos", color: colors.lost }]} />}>
      {data.length === 0 ? <p className="flex min-h-48 flex-1 items-center justify-center px-4 pb-4 text-sm text-muted-foreground">Sem movimentação no período</p> : (
        <ChartContainer config={{}} className="aspect-auto min-h-52 w-full flex-1 px-2 pb-3">
          <BarChart data={rows} stackOffset="sign" margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.6} />
            <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} tickFormatter={monthShort} />
            <YAxis tickLine={false} axisLine={false} width={60} tickFormatter={axisMoney} />
            <ReferenceLine y={0} stroke="var(--border)" />
            <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.6 }} content={({ active, payload, label }) => {
              const row = payload?.[0]?.payload as MrrHistoryPoint | undefined;
              return active && row ? <ChartTip title={monthName(String(label))} rows={[
                { label: "Novas assinaturas", value: row.new_mrr, color: colors.gained }, { label: "Cancelamentos", value: -row.churned_mrr, color: colors.lost },
                { label: "Saldo", value: row.new_mrr - row.churned_mrr }]} /> : null;
            }} />
            <Bar dataKey="new_mrr" stackId="mrr" fill={colors.gained} radius={[3, 3, 0, 0]} maxBarSize={32} isAnimationActive={false} />
            <Bar dataKey="lost" stackId="mrr" fill={colors.lost} radius={[3, 3, 0, 0]} maxBarSize={32} isAnimationActive={false} />
          </BarChart>
        </ChartContainer>
      )}
    </Panel>
  );
}
