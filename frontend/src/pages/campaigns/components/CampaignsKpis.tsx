import { MetricCard } from "@/components/MetricCard";
import type { MetricRow } from "./campaignCellHelpers";
import { fmtCompact, fmtNumber } from "@/utils/format";

interface CampaignsKpisProps {
  data: (MetricRow & { status?: string })[];
}

export function CampaignsKpis({ data }: CampaignsKpisProps) {
  const totalSpend = data.reduce((s, c) => s + c.spend, 0);
  const totalRevenue = data.reduce((s, c) => s + c.revenue, 0);
  const totalSales = data.reduce((s, c) => s + c.sales, 0);
  const totalProfit = data.reduce((s, c) => s + c.profit, 0);
  const avgRoas = totalSpend > 0 ? totalRevenue / totalSpend : 0;
  const activeCampaigns = data.filter((c) => c.status === "active").length;

  const metrics = [
    { label: "Ativas", value: String(activeCampaigns), color: "text-primary" },
    { label: "Investido", value: fmtCompact(totalSpend), color: "text-foreground" },
    { label: "Faturamento", value: fmtCompact(totalRevenue), color: "text-primary" },
    { label: "Lucro", value: fmtCompact(totalProfit), color: "text-[var(--color-success)]" },
    { label: "Vendas", value: fmtNumber(totalSales), color: "text-foreground" },
    { label: "ROAS", value: `${avgRoas.toFixed(2)}x`, color: "text-primary" },
  ];

  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3 xl:grid-cols-6 [&_[data-slot=card]]:rounded-none [&_[data-slot=card]]:ring-0">
      {metrics.map((m) => (
        <MetricCard key={m.label} {...m} />
      ))}
    </div>
  );
}
