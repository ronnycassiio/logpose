import { useId } from "react";
import { Link } from "react-router-dom";
import type { ConversionFunnel } from "@/types/dashboard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const stages = [
  { key: "link_clicks", name: "Cliques" },
  { key: "landing_page_views", name: "Visitas à página" },
  { key: "add_to_cart", name: "Adição ao carrinho" },
  { key: "checkout_starts", name: "ICs" },
  { key: "orders_started", name: "Vendas iniciadas" },
  { key: "orders_approved", name: "Vendas aprovadas" },
] as const;

const number = new Intl.NumberFormat("pt-BR");
const percent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });

export function ConversionFunnelCard({ data, showCart }: {
  data: ConversionFunnel | null | undefined;
  showCart: boolean;
}) {
  const gradient = useId();
  const visible = stages.filter(stage => showCart || stage.key !== "add_to_cart");
  const counts = visible.map(stage => data?.[stage.key] ?? 0);
  const max = Math.max(1, ...counts);
  const halfHeights = counts.map(count => 80 * count / max);
  const cell = 600 / visible.length;
  const path = (sign: number) => halfHeights.map((height, index) => {
    const y = 90 + height * sign;
    if (index === 0) return `M 0 ${y} H ${cell / 2}`;
    const cx = cell * index;
    const previous = 90 + halfHeights[index - 1] * sign;
    return `C ${cx} ${previous}, ${cx} ${y}, ${cx + cell / 2} ${y}`;
  }).join(" ") + ` H 600`;
  const top = path(-1);
  const bottom = path(1);
  const lastTop = 90 - halfHeights[halfHeights.length - 1];
  const lastBottom = 90 + halfHeights[halfHeights.length - 1];

  return (
    <Card className="min-w-0 gap-3 rounded-md border-0 py-4 shadow-none ring-0">
      <CardHeader>
        <CardTitle>Funil de conversão (Meta Ads)</CardTitle>
      </CardHeader>
      <CardContent>
        {!data ? <p className="py-5 text-sm text-muted-foreground">Selecione uma conta Meta com acesso aos dados para ver o funil.</p> : (
            <div className="grid min-w-0 grid-rows-[auto_auto_auto] gap-y-2" style={{ gridTemplateColumns: `repeat(${visible.length}, minmax(0, 1fr))` }}>
              {visible.map((stage, index) => <span key={stage.key} className="row-start-1 self-end px-0.5 text-center text-[10px] font-medium leading-tight @md:text-xs"
                style={{ gridColumn: index + 1 }} title={stage.key === "checkout_starts" ? "Inícios de checkout" : undefined}>{stage.name}</span>)}
              <div className="relative col-span-full row-start-2 h-[var(--dashboard-chart-height,176px)] max-h-64 overflow-hidden rounded-md bg-background/45">
                <svg viewBox="0 0 600 180" preserveAspectRatio="none" className="size-full" aria-hidden="true">
                  <defs>
                    <linearGradient id={gradient} x1="0%" x2="100%">
                      <stop offset="0%" stopColor="#2089d8" />
                      <stop offset="55%" stopColor="#3653c9" />
                      <stop offset="100%" stopColor="#a04e99" />
                    </linearGradient>
                    <clipPath id={gradient + "-clip"}><path d={`${top} V 90 H 0 Z ${bottom} V 90 H 0 Z`} /></clipPath>
                  </defs>
                  <rect width="600" height="180" fill={`url(#${gradient})`} clipPath={`url(#${gradient}-clip)`} />
                  <path d={`${top} ${bottom} M 600 ${lastTop} V ${lastBottom}`} fill="none" stroke="#93bcf7" strokeOpacity=".65" vectorEffect="non-scaling-stroke" />
                  {visible.slice(1).map((stage, index) => <line key={stage.key} x1={(index + 1) * cell} x2={(index + 1) * cell}
                    y1="0" y2="180" stroke="#a8baf2" strokeOpacity=".22" vectorEffect="non-scaling-stroke" />)}
                </svg>
                <div className="pointer-events-none absolute inset-0 grid items-center" style={{ gridTemplateColumns: `repeat(${visible.length}, minmax(0, 1fr))` }}>
                  {visible.map((stage, index) => <span key={stage.key} className="mx-auto rounded bg-[#141d32]/85 px-1 py-0.5 text-[10px] font-semibold text-white tabular-nums @md:text-xs">
                    {data.link_clicks > 0 ? percent.format(counts[index] / data.link_clicks) : "—"}
                  </span>)}
                </div>
              </div>
              {visible.map((stage, index) => <span key={stage.key} className="row-start-3 text-center text-sm font-semibold tabular-nums"
                style={{ gridColumn: index + 1 }} aria-label={`${stage.name}: ${number.format(counts[index])}`}>{number.format(counts[index])}</span>)}
            </div>
        )}
      </CardContent>
      {!!data?.checkout_starts && data.orders_started === 0 && (
        <p className="px-6 text-xs text-muted-foreground">
          Há inícios de checkout na Meta. Para contar vendas aqui, o GPTracking precisa receber pedidos do checkout com a UTM da campanha.{" "}
          <Link to="/utms" className="text-primary underline">Ver UTMs</Link>
        </p>
      )}
    </Card>
  );
}
