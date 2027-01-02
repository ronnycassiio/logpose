import { fmtFull } from "@/utils/format";

/** Dica dos gráficos: o período em cima e cada valor em uma linha. */
export function ChartTip({ title, rows }: { title: string; rows: { label: string; value: number; color?: string }[] }) {
  return (
    <div className="min-w-44 rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-sm">
      <p className="text-muted-foreground">{title}</p>
      {rows.map((row) => (
        <p key={row.label} className="mt-1 flex items-center gap-2">
          {row.color && <span aria-hidden className="size-2 rounded-full" style={{ background: row.color }} />}
          <span className="flex-1">{row.label}</span>
          <span className="font-semibold tabular-nums">{fmtFull(row.value)}</span>
        </p>
      ))}
    </div>
  );
}

export function ChartLegend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map((item) => <li key={item.label} className="flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-full" style={{ background: item.color }} />{item.label}</li>)}
    </ul>
  );
}

export const axisMoney = (value: number) => Math.abs(value) >= 1000 ? `${(value / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : value.toLocaleString("pt-BR");
