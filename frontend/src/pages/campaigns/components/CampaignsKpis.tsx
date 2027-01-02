import { StatGrid } from "@/components/StatGrid";
import { fmtFull, fmtNumber } from "@/utils/format";
import type { MetricRow } from "./campaignCellHelpers";

export function CampaignsKpis({ data }: { data: (MetricRow & { status?: string })[] }) {
  const sum = (key: "spend" | "revenue" | "sales" | "profit") => data.reduce((total, row) => total + row[key], 0);
  const spend = sum("spend");
  const revenue = sum("revenue");
  const profit = sum("profit");
  return <StatGrid label="Resumo das campanhas" stats={[
    { label: "Lucro", value: fmtFull(profit), tone: profit > 0 ? "positive" : profit < 0 ? "negative" : undefined },
    { label: "Faturamento", value: fmtFull(revenue) },
    { label: "Investido", value: fmtFull(spend) },
    { label: "ROAS", value: `${(spend > 0 ? revenue / spend : 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}x` },
    { label: "Vendas", value: fmtNumber(sum("sales")) },
    { label: "Campanhas ativas", value: fmtNumber(data.filter((row) => row.status === "active").length) },
  ]} />;
}
