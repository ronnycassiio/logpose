import type { PaymentSale } from "@/types/dashboard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const series = [
  { method: "pix", name: "Pix", color: "#286be4" },
  { method: "card", name: "Cartão", color: "#38b8d9" },
  { method: "boleto", name: "Boleto", color: "#e4ba54" },
  { method: "other", name: "Outros", color: "#df6384" },
  { method: "unknown", name: "Não informado", color: "#7c8ca6" },
] as const;
const number = new Intl.NumberFormat("pt-BR");
const percent = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export function PaymentSalesChart({ data }: { data: PaymentSale[] }) {
  const counts = new Map(data.map(row => [row.method, row.sales]));
  const total = data.reduce((sum, row) => sum + row.sales, 0);
  let start = 0;
  const slices = series.filter(row => row.method !== "unknown" || counts.get(row.method)).map(row => {
    const sales = counts.get(row.method) ?? 0;
    const share = total ? 100 * sales / total : 0;
    const segment = { ...row, sales, share, start };
    start += share;
    return segment;
  });

  return (
    <Card className="gap-2 rounded-md py-3 shadow-none ring-0">
      <CardHeader><CardTitle>Vendas por pagamento</CardTitle></CardHeader>
      <CardContent className="grid gap-3">
        {total ? <>
          <div className="relative mx-auto aspect-square w-full max-w-[190px]" style={{ height: "clamp(96px, var(--dashboard-chart-height, 190px), 190px)" }}>
            <svg viewBox="0 0 200 200" className="size-full" role="img" aria-label={`${number.format(total)} vendas aprovadas por meio de pagamento`}>
              <circle cx="100" cy="100" r="74" stroke="var(--muted)" strokeWidth="30" fill="none" />
              {slices.filter(row => row.sales).map(row => <circle key={row.method} cx="100" cy="100" r="74" pathLength="100"
                fill="none" stroke={row.color} strokeWidth="30" strokeDasharray={`${row.share} ${100 - row.share}`}
                strokeDashoffset={-row.start} transform="rotate(-90 100 100)">
                <title>{row.name}: {number.format(row.sales)} vendas ({percent.format(row.share)}%)</title>
              </circle>)}
              {slices.filter(row => row.share >= 9).map(row => {
                const angle = (row.start + row.share / 2) * 2 * Math.PI / 100 - Math.PI / 2;
                return <text key={row.method} x={100 + 74 * Math.cos(angle)} y={100 + 74 * Math.sin(angle)}
                  textAnchor="middle" dominantBaseline="middle" fontSize="11" fontWeight="700"
                  fill={row.method === "pix" ? "#fff" : "#12223a"} pointerEvents="none">{percent.format(row.share)}%</text>;
              })}
            </svg>
            <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
              <span className="text-xs text-muted-foreground">Total</span><strong className="text-xl tabular-nums">{number.format(total)}</strong>
            </div>
          </div>
          <ul className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 text-xs">
            {slices.map(row => <li key={row.method} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2 rounded-full" style={{ background: row.color }} />
              <span>{row.name}</span><strong className="tabular-nums">{number.format(row.sales)}</strong>
            </li>)}
          </ul>
        </> : <p className="py-3 text-sm text-muted-foreground">Sem vendas aprovadas neste período.</p>}
      </CardContent>
    </Card>
  );
}
