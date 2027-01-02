import { KpiCard } from "@/pages/dashboard/components/KpiCard";
import { calcCompanyKpis } from "@/utils/company-kpis";
import { fmtCompact } from "@/utils/format";
import type { MonthlyFinancial, CompanySettings } from "@/types/company";

interface CompanyKpisProps {
  data: MonthlyFinancial[];
  settings: CompanySettings;
  totalSalesCount: number;
  uniqueCustomersCount: number;
}

export function CompanyKpis({ data, settings, totalSalesCount, uniqueCustomersCount }: CompanyKpisProps) {
  const k = calcCompanyKpis(data, settings, totalSalesCount, uniqueCustomersCount);
  const year = data.at(-1)?.month.slice(0, 4) ?? new Date().getFullYear();

  const kpis = [
    {
      title: "Faturamento anual",
      value: fmtCompact(k.totalRevenue),
      rawValue: k.totalRevenue,
      subtitle: `${k.currentMonth} meses ativos`,
      variant: "default" as const,
    },
    {
      title: "Lucro líquido",
      value: fmtCompact(k.netProfit),
      rawValue: k.netProfit,
      subtitle: "Após custos operacionais",
      variant: k.netProfit > 0 ? ("profit" as const) : ("loss" as const),
    },
    {
      title: "Ticket médio",
      value: fmtCompact(k.aov),
      rawValue: k.aov,
      subtitle: `${k.totalSales} vendas no período`,
      variant: "default" as const,
    },
    {
      title: "Compras por cliente",
      value: k.repurchaseRate.toLocaleString("pt-BR", { maximumFractionDigits: 2 }),
      variant: "default" as const,
    },
    {
      title: "ROI",
      value: `${k.realRoi.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`,
      subtitle: "Com custos operacionais",
      variant: k.realRoi > 0 ? ("profit" as const) : ("loss" as const),
    },
    {
      title: "Investido",
      value: fmtCompact(k.totalSpend),
      rawValue: k.totalSpend,
      variant: "default" as const,
    },
    {
      title: `Projeção ${year}`,
      value: fmtCompact(k.projectedAnnualRevenue),
      rawValue: k.projectedAnnualRevenue,
      subtitle: `Média/mês: ${fmtCompact(k.avgMonthlyRevenue)}`,
      variant: "default" as const,
    },
    {
      title: "Crescimento",
      value: `${k.growthRate >= 0 ? "+" : ""}${k.growthRate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`,
      subtitle: "vs mês anterior",
      variant: k.growthRate >= 0 ? ("profit" as const) : ("loss" as const),
    },
  ];

  return (
    <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
      {kpis.map((kpi) => (
        <KpiCard key={kpi.title} {...kpi} />
      ))}
    </div>
  );
}
