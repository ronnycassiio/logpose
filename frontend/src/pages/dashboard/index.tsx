import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { DashboardHeader } from "./components/DashboardHeader";
import { dashboardMetrics } from "./components/KpiGrid";
import { KpiCard } from "./components/KpiCard";
import { SalesBySource } from "./components/SalesBySource";
import { ApprovalBreakdown, ProductBreakdown } from "./components/SalesBreakdown";
import { fetchDashboardSummaryContext } from "@/services/dashboard";
import type { DashboardSummaryContext } from "@/types/dashboard";
import { PaymentSalesChart } from "./components/PaymentSalesChart";
import { WeeklySalesChart } from "./components/WeeklySalesChart";
import { DashboardBoard } from "./components/DashboardBoard";
import { fmtCompact } from "@/utils/format";
import { RiBox3Line, RiPercentLine } from "@remixicon/react";
import { RevenueChart } from "./components/RevenueChart";
import { PlatformChart } from "./components/PlatformChart";
import { TopCampaigns } from "./components/TopCampaigns";
import { HourlySalesChart } from "./components/HourlySalesChart";
import { GlobalFilterBar } from "@/components/layout/GlobalFilterBar";
import { useDashboard } from "@/hooks/use-dashboard";
import { fetchCustomersFilterOptions } from "@/services/customers";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useFacebookAccounts } from "@/hooks/useFacebookAccounts";
import type { UpsellOption } from "@/types/sale";
import { getStoredUser } from "@/services/auth";
import { DashboardEditor } from "./components/DashboardEditor";
import { ConversionFunnelCard } from "./components/ConversionFunnelCard";
import { defaultLayout, normalizeLayout, type Widget } from "./dashboardLayout";

export default function DashboardPage() {
  const { data, error, needsDates, settings, loading, updatedAt, filters, setFilters, reload } = useDashboard();
  const adAccounts = useFacebookAccounts();
  const user = getStoredUser();
  const layoutKey = `logpose.dashboard.layout.v2.${user?.id ?? "anonymous"}`;
  const [metricsHidden, setMetricsHidden] = useState(false);
  const [summaryContext, setSummaryContext] = useState<DashboardSummaryContext>();
  const [summaryVersion, setSummaryVersion] = useState(0);


  useEffect(() => {
    let active = true;
    fetchDashboardSummaryContext().then(context => {
      if (active) setSummaryContext(context);
    }).catch(() => {});
    return () => { active = false; };
  }, [summaryVersion]);

  async function refreshDashboard() {
    setSummaryVersion(version => version + 1);
    await reload();
  }
  const [showCart, setShowCart] = useState(() => {
    try { return localStorage.getItem(layoutKey + ".cart") === "true"; } catch { return false; }
  });
  const [draftCart, setDraftCart] = useState(false);
  const [layout, setLayout] = useState<Widget[]>(() => {
    try { return normalizeLayout(JSON.parse(localStorage.getItem(layoutKey) || "null")); }
    catch { return defaultLayout; }
  });
  const [draft, setDraft] = useState<Widget[] | null>(null);

  function saveLayout() {
    if (!draft) return;
    try {
      localStorage.setItem(layoutKey, JSON.stringify(draft));
      localStorage.setItem(layoutKey + ".cart", String(draftCart));
      setShowCart(draftCart);
      setLayout(draft);
      setDraft(null);
      toast.success("Visual salvo neste navegador.");
    } catch {
      toast.error("Não foi possível salvar o visual neste navegador.");
    }
  }
  const navigate = useNavigate();
  const [products, setProducts] = useState<{ id: number; name: string }[]>([]);
  const [upsells, setUpsells] = useState<UpsellOption[]>([]);
  const [platforms, setPlatforms] = useState<{ value: string; label: string }[]>([]);
  const [accounts, setAccounts] = useState<{ slug: string; name: string; platform: string }[]>([]);

  useEffect(() => {
    if (data?.meta_error === "token_invalid") {
      toast.error("Token do Facebook Ads inválido", {
        description: "O token de acesso expirou ou o app foi deletado. Atualize o token na página de integrações.",
        duration: Infinity,
        action: {
          label: "Corrigir agora",
          onClick: () => navigate("/facebook-ads"),
        },
        id: "meta-token-invalid",
      });
    }
  }, [data?.meta_error, navigate]);

  useEffect(() => {
    fetchCustomersFilterOptions().then((opt) => {
      setProducts(opt.products);
      setUpsells(opt.upsells ?? []);
      if (opt.platforms) setPlatforms(opt.platforms);
      if (opt.accounts) setAccounts(opt.accounts);
    }).catch(() => {});
  }, []);

  const adjustments = {
    opCostsEnabled: filters.opCostsEnabled,
    opCostsTotal: filters.metaAccountIds?.length === 0 ? 0 : settings?.operational_costs.reduce((s, c) => s + c.amount, 0) ?? 0,
    productCost: data?.costs?.product_cost,
    saleFees: data?.costs?.sale_fees,
    metaTax: data?.costs?.meta_tax,
    grossRevenue: data?.costs?.gross_revenue,
    missingGross: Boolean(data?.costs?.orders_without_gross),
    receivedRevenue: data?.costs?.received_revenue,

  };

  const metrics = data ? dashboardMetrics({ kpis: data.kpis, ...adjustments }) : null;
  const panels = data && metrics && {
    revenue: <KpiCard {...metrics.revenue} />,
    netRevenue: <KpiCard {...metrics.netRevenue} />,
    spend: <KpiCard {...metrics.spend} />,
    cpa: <KpiCard {...metrics.cpa} />,
    profit: <KpiCard {...metrics.profit} />,
    margin: <KpiCard {...metrics.margin} />,
    roas: <KpiCard {...metrics.roas} />,
    roi: <KpiCard {...metrics.roi} />,
    sales: <KpiCard {...metrics.sales} />,
    averageTicket: <KpiCard {...metrics.averageTicket} />,
    approval: <ApprovalBreakdown data={data.payment_approval ?? []} />,
    refunds: <KpiCard {...metrics.refunds} />,
    sources: <SalesBySource rows={data.sales_by_source ?? []} />,
    products: <ProductBreakdown data={data.sales_by_product ?? []} />,
    payments: <PaymentSalesChart data={data.sales_by_payment ?? []} />,
    weekdays: <WeeklySalesChart data={data.daily_revenue} />,
    productCost: <KpiCard title="Custo de produtos" value={fmtCompact(data.costs?.product_cost ?? 0)} icon={RiBox3Line} />,
    fees: <KpiCard title="Taxas" value={fmtCompact(data.costs?.sale_fees ?? 0)} icon={RiPercentLine} explanation="Taxas adicionais descontadas das vendas aprovadas no período." />,
    metaTax: <KpiCard title="Imposto Meta" value={fmtCompact(data.costs?.meta_tax ?? 0)} icon={RiPercentLine}
      explanation="Alíquotas configuradas em Taxas sobre o gasto em anúncios das contas Meta do período." />,
    funnel: <ConversionFunnelCard data={data.conversion_funnel} showCart={draft ? draftCart : showCart} />,
    daily: <RevenueChart data={data.daily_revenue} />,
    platforms: <PlatformChart data={data.platform_distribution} />,
    campaigns: <TopCampaigns data={data.top_campaigns} />,
    hourly: <HourlySalesChart data={data.hourly_sales} />,
  };

  return (
    <div className="flex min-w-0 flex-col gap-3 px-4 py-5 sm:px-5 xl:px-6">
      <DashboardHeader editing={draft !== null}
        onToggleEditor={() => { setDraft(draft ? null : layout); setDraftCart(showCart); }}
        metricsHidden={metricsHidden} onToggleMetrics={() => setMetricsHidden(value => !value)}
        lifetimeRevenue={summaryContext?.lifetime_revenue} userName={user?.name} />
      {draft && <DashboardEditor draft={draft} onChange={setDraft} onCancel={() => setDraft(null)}
        onSave={saveLayout} showCart={draftCart} onToggleCart={() => setDraftCart(value => !value)}
        onReset={() => { setDraft(defaultLayout); setDraftCart(false); }} />}
      <GlobalFilterBar
        filters={filters}
        onFiltersChange={setFilters}
        settings={settings}
        products={products}
        upsells={upsells}
        platforms={platforms}
        accounts={accounts}
        adAccounts={adAccounts.accounts}
        adAccountsLoading={adAccounts.isLoading}
        adAccountsError={Boolean(adAccounts.error)}
        trafficSources={summaryContext?.traffic_sources ?? []}
        updatedAt={updatedAt} onRefresh={refreshDashboard} metricsHidden={metricsHidden}
      />
      {!metricsHidden && Boolean(data?.costs?.orders_without_fee_data) && <p role="status" className="rounded-md bg-muted p-3 text-xs text-muted-foreground">
        Há pedidos sem meio de pagamento ou sem o valor necessário para calcular alguma taxa. O total de taxas está parcial.
      </p>}
      {needsDates || error ? (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4 text-sm">
          <p>{needsDates ? "Selecione as datas inicial e final em ordem para ver o período." : error}</p>
          {error && <Button variant="outline" size="sm" onClick={reload}>Tentar novamente</Button>}
        </div>
      ) : loading || !panels ? (
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : (
        <div className="dashboard-metrics dark:[--dashboard-metric-text:#D0D2D6] dark:[--card-foreground:var(--dashboard-metric-text)]">
          <DashboardBoard layout={draft ?? layout} editing={draft !== null} metricsHidden={metricsHidden} panels={panels} onChange={setDraft} />
        </div>
      )}
    </div>
  );
}
