import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { SalesSource } from "@/types/dashboard";

const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const percent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });

export function SalesBySource({ rows, title = "Vendas por fonte", description = "Vendas aprovadas por utm_source" }: {
  rows: SalesSource[]; title?: string; description?: string;
}) {
  const total = rows.reduce((sum, row) => sum + row.sales, 0);
  return <Card className="gap-2 rounded-md py-4 shadow-none ring-0">
    <CardHeader><CardTitle>{title}</CardTitle><p className="text-xs text-muted-foreground">{description}</p></CardHeader>
    <CardContent>
      {rows.length ? <ol className="divide-y divide-border">
        {rows.map(row => <li key={row.name} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1 py-2">
          <span className="break-words font-medium">{row.name}</span><strong className="tabular-nums">{row.sales.toLocaleString("pt-BR")}</strong>
          <span className="text-xs text-muted-foreground">{money.format(row.revenue)}</span><span className="text-right text-xs text-muted-foreground">{percent.format(row.sales / total)}</span>
        </li>)}
      </ol> : <p className="py-2 text-sm text-muted-foreground">Sem vendas aprovadas neste período.</p>}
    </CardContent>
  </Card>;
}
