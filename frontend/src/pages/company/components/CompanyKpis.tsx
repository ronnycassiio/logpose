import { StatGrid, type Stat } from "@/components/StatGrid";
import { calcCompanyKpis } from "@/utils/company-kpis";
import { fmtDecimal, fmtFull, fmtNumber } from "@/utils/format";
import type { CompanySettings, MonthlyFinancial } from "@/types/company";

interface CompanyKpisProps {
  data: MonthlyFinancial[];
  settings: CompanySettings;
  totalSalesCount: number;
  uniqueCustomersCount: number;
}

const tone = (value: number): Stat["tone"] => value > 0 ? "positive" : value < 0 ? "negative" : undefined;

export function CompanyKpis({ data, settings, totalSalesCount, uniqueCustomersCount }: CompanyKpisProps) {
  const k = calcCompanyKpis(data, settings, totalSalesCount, uniqueCustomersCount);
  const year = data.at(-1)?.month.slice(0, 4) ?? new Date().getFullYear();
  return <>
    <StatGrid label="Resultado do ano" stats={[
      { label: "Lucro líquido", value: fmtFull(k.netProfit), tone: tone(k.netProfit), detail: "depois de anúncios, taxas e custos operacionais" },
      { label: "Faturamento do ano", value: fmtFull(k.totalRevenue), detail: `em ${k.currentMonth} ${k.currentMonth === 1 ? "mês" : "meses"}` },
      { label: "Investido em anúncios", value: fmtFull(k.totalSpend) },
      { label: "ROI", value: `${fmtDecimal(k.realRoi)}%`, tone: tone(k.realRoi), detail: "com custos operacionais" },
    ]} />
    <StatGrid label="Ritmo da operação" stats={[
      { label: `Projeção para ${year}`, value: fmtFull(k.projectedAnnualRevenue), detail: `média de ${fmtFull(k.avgMonthlyRevenue)} por mês` },
      { label: "Crescimento", value: `${k.growthRate > 0 ? "+" : ""}${fmtDecimal(k.growthRate)}%`, tone: tone(k.growthRate), detail: "em relação ao mês anterior" },
      { label: "Ticket médio", value: fmtFull(k.aov), detail: `em ${fmtNumber(k.totalSales)} vendas` },
      { label: "Compras por cliente", value: fmtDecimal(k.repurchaseRate, 2), detail: `${fmtNumber(uniqueCustomersCount)} clientes` },
    ]} />
  </>;
}
