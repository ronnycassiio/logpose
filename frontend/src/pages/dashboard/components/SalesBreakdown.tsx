import { RiInformationLine } from "@remixicon/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { PaymentApproval, SalesSource } from "@/types/dashboard";

const percent = new Intl.NumberFormat("pt-BR", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const number = new Intl.NumberFormat("pt-BR");
const methods = [{ id: "card", label: "Cartão de crédito" }, { id: "pix", label: "Pix" }, { id: "boleto", label: "Boleto" }] as const;

type BreakdownRow = { name: string; share: number | null; count?: number; detail?: string };

function Breakdown({ title, explanation, rows }: { title: string; explanation: string; rows: BreakdownRow[] }) {
  return (
    <Card className="gap-3 rounded-md border-0 py-4 shadow-none ring-0">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle>{title}</CardTitle>
          <span tabIndex={0} role="img" aria-label={explanation} title={explanation} className="shrink-0 text-muted-foreground">
            <RiInformationLine aria-hidden="true" className="size-4" />
          </span>
        </div>
      </CardHeader>
      <CardContent>
        {rows.length ? <ul className="divide-y divide-border/65">
          {rows.map(row => (
            <li key={row.name} title={row.detail} className="flex min-h-10 items-center gap-2 py-1.5 text-sm">
              <span className="min-w-0 flex-1 break-words leading-snug">{row.name}</span>
              {row.count !== undefined && <span className="text-xs tabular-nums text-muted-foreground">{number.format(row.count)}</span>}
              <svg viewBox="0 0 28 28" className="size-6 shrink-0" aria-hidden="true">
                <circle cx="14" cy="14" r="11" fill="none" className="stroke-muted-foreground/25" strokeWidth="3" />
                {row.share !== null && row.share > 0 && <circle cx="14" cy="14" r="11" pathLength="100" fill="none"
                  className="stroke-primary" strokeWidth="3" strokeDasharray={row.share * 100 + " 100"}
                  strokeLinecap="round" transform="rotate(-90 14 14)" />}
              </svg>
              <strong className="min-w-12 text-right text-xs tabular-nums">{row.share === null ? "N/A" : percent.format(row.share)}</strong>
            </li>
          ))}
        </ul> : <p className="py-2 text-sm text-muted-foreground">Sem vendas aprovadas neste período.</p>}
      </CardContent>
    </Card>
  );
}

export function ApprovalBreakdown({ data }: { data: PaymentApproval[] }) {
  return <Breakdown title="Taxa de aprovação" explanation="Pagamentos aprovados entre os pedidos registrados por meio de pagamento. N/A indica que esse meio não teve pedidos registrados."
    rows={methods.map(method => {
      const row = data.find(entry => entry.method === method.id);
      return { name: method.label, share: row?.total ? row.approved / row.total : null,
        detail: row?.total ? number.format(row.approved) + " de " + number.format(row.total) + " pagamentos aprovados" : undefined };
    })} />;
}

export function ProductBreakdown({ data }: { data: SalesSource[] }) {
  const total = data.reduce((sum, row) => sum + row.sales, 0);
  return <Breakdown title="Vendas por produto" explanation="Quantidade e participação de cada produto nas vendas aprovadas do período."
    rows={data.map(row => ({ name: row.name, count: row.sales, share: total ? row.sales / total : null }))} />;
}
