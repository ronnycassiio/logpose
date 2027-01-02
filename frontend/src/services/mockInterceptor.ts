import { kpiData, dailyRevenueData, platformData, topCampaigns, hourlyData } from "../data/mock-dashboard";
import { campaignsData } from "../data/mock-campaigns";
import { adSetsData } from "../data/mock-adsets";
import { adsData } from "../data/mock-ads";
import { salesData } from "../data/mock-sales";
import { customersData } from "../data/mock-customers";
import { productsData } from "../data/mock-products";
import { funnelData } from "../data/mock-funnel";
import { recoveryData } from "../data/mock-recovery";
import { monthlyFinancialData, defaultCompanySettings } from "../data/mock-company";
import type { FinancialSettings, MetaTax, SaleFee } from "../types/financialSettings";

const previewCosts = {
  products: [{ id: 1, name: "Aparelho abdominal", amount: 24.9 as number | null }, { id: 2, name: "Kit de treino", amount: null as number | null }],
  fees: [{ platform: "kiwify", rate: 4, fixed: 1.2 }, { platform: "payt", rate: 3.5, fixed: 0.9 }, { platform: "api", rate: 0, fixed: 0 }],
};

const previewFinancial: FinancialSettings = {
  taxes: [], fees: [], accounts: [{ id: 1, label: "Conta principal" }, { id: 2, label: "Conta secundária" }],
  products: [
    { source_name: "Cinta abdominal Bege P", display_name: "Cinta abdominal Bege P", recurrence: "none", amount: 0, sales: 20 },
    { source_name: "Cinta abdominal Preta M", display_name: "Cinta abdominal Preta M", recurrence: "none", amount: 0, sales: 11 },
  ],
};
const demoHistoricalCosts = new Map<string, number>();
let previewRuleId = 0;

function editDemoRules<T extends MetaTax | SaleFee>(rules: T[], method: string, id: number, body: T) {
  if (method === "POST") rules.push({ ...body, id: ++previewRuleId });
  const index = rules.findIndex(rule => rule.id === id);
  if (method === "PUT" && index >= 0) rules[index] = { ...body, id };
  if (method === "DELETE" && index >= 0) rules.splice(index, 1);
}

export async function getMockData(endpoint: string, _options?: any): Promise<any> {
  // Mock delay to simulate network
  await new Promise((resolve) => setTimeout(resolve, 500));

  const [path] = endpoint.split("?");

  if (path === "/jornada") {
    const at = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
    return {
      days: 7, visitors: 2, checkouts: 1, last_event_at: at(3),
      journeys: [
        { visitor: "a1b2c3d4", source: "FB", campaign: "Campanha de exemplo", adset: "Conjunto 01", ad: "Anúncio 01", reached_checkout: true, last_at: at(3),
          steps: [{ step: "page_view", page: "sualoja.com.br/produto", at: at(6) }, { step: "checkout", page: "checkout.exemplo.com.br/pedido", at: at(3) }] },
        { visitor: "e5f6a7b8", source: null, campaign: null, adset: null, ad: null, reached_checkout: false, last_at: at(40),
          steps: [{ step: "page_view", page: "sualoja.com.br/", at: at(40) }] },
      ],
    };
  }

  if (path === "/mcp/connections") return {
    url: `${window.location.origin}/api/mcp`,
    connections: [{ id: 1, client_name: "Claude", user: "Administrador", can_write: false, created_at: new Date(Date.now() - 86_400_000).toISOString(), last_used_at: new Date().toISOString() }],
  };
  if (path.startsWith("/mcp/connections/")) return null;

  if (path === "/financial-settings") return structuredClone(previewFinancial);
  if (path.startsWith("/financial-settings/")) {
    const [, , group, id] = path.split("/");
    if (group === "taxes") editDemoRules(previewFinancial.taxes, _options.method, Number(id), _options.body);
    if (group === "fees") editDemoRules(previewFinancial.fees, _options.method, Number(id), _options.body);
    if (group === "products" && _options.method === "PUT") {
      const body = _options.body;
      const row = previewFinancial.products.find(product => product.source_name === body.source_name);
      if (row) {
        row.display_name = body.display_name;
        row.recurrence = body.recurrence;
        row.amount = Number(body.amount);
        if (body.apply === "all") demoHistoricalCosts.set(row.source_name, row.amount);
      }
    }
    return null;
  }
  if (path === "/dashboard/summary-context") return {
    lifetime_revenue: dailyRevenueData.reduce((sum, row) => sum + row.revenue, 0) * 3,
    traffic_sources: ["Bio", "Meta Ads"],
  };
  if (path === "/dashboard/costs") return structuredClone(previewCosts);
  if (path.startsWith("/dashboard/costs/") && _options?.method === "PUT") {
    const [, , , kind, id] = path.split("/");
    if (kind === "products") {
      const product = previewCosts.products.find(product => product.id === Number(id));
      if (product) product.amount = Number(_options.body.amount);
    } else {
      const fee = previewCosts.fees.find(fee => fee.platform === id);
      if (fee) Object.assign(fee, _options.body);
    }
    return null;
  }

  if (path === "/dashboard/overview") {
    const query = new URLSearchParams(endpoint.split("?")[1]);
    const preset = query.get("preset") ?? "today";
    const accounts = query.get("meta_accounts")?.split(",") ?? ["1", "2"];
    const source = query.get("source");
    const sourceShare = source === "Meta Ads" ? 0.8 : source === "Bio" ? 0.2 : source === null ? 1 : 0;
    const showMedia = source === null || source === "Meta Ads";
    const revenueShare = sourceShare * ((accounts.includes("1") ? 0.83 : 0) + (accounts.includes("2") ? 0.17 : 0));
    const spendShare = showMedia ? (accounts.includes("1") ? 0.35 : 0) + (accounts.includes("2") ? 0.65 : 0) : 0;
    const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo", dateStyle: "short" }).format(new Date());
    const daysAgo = (days: number) => new Date(Date.parse(today) - days * 86400000).toISOString().slice(0, 10);
    const monthStart = today.slice(0, 7) + "-01";
    const lastMonthEnd = new Date(Date.parse(monthStart) - 86400000).toISOString().slice(0, 10);
    const periods: Record<string, [string, string]> = {
      today: [today, today],
      yesterday: [daysAgo(1), daysAgo(1)],
      "7d": [daysAgo(6), today],
      this_month: [monthStart, today],
      last_month: [lastMonthEnd.slice(0, 7) + "-01", lastMonthEnd],
      custom: [query.get("start_date") ?? "", query.get("end_date") ?? ""],
    };
    const [from, to] = periods[preset] ?? ["", today];
    const sample = [...dailyRevenueData, ...dailyRevenueData, ...dailyRevenueData];
    const daily = sample.map((row, index) => {
      const revenue = row.revenue * revenueShare;
      const spend = row.spend * spendShare;
      return { date: daysAgo(sample.length - index - 1), revenue, spend, profit: revenue - spend,
        sales: Math.round(revenue / kpiData.averageTicket) };
    }).filter(row => (revenueShare || spendShare) && row.date >= from && row.date <= to);
    const revenue = daily.reduce((sum, row) => sum + row.revenue, 0);
    const spend = daily.reduce((sum, row) => sum + row.spend, 0);
    const sales = daily.reduce((sum, row) => sum + row.sales, 0);
    const ratio = revenue / kpiData.totalRevenue;
    const clicks = Math.round(kpiData.totalClicks * spendShare * daily.length / 28);
    const mainProductSales = Math.round(sales * 20 / 31);
    const metaSales = source === "Bio" ? 0 : source === "Meta Ads" ? sales : Math.round(sales * 0.8);
    const pixSales = Math.floor(sales * 0.74);
    const cardSales = Math.floor(sales * 0.24);
    const platforms = platformData.map((row, index) => ({
      ...row, value: row.value * ratio, sales: index === 0 ? Math.round(sales * 0.62) : sales - Math.round(sales * 0.62),
    }));
    const [first, second] = previewFinancial.products;
    const productCost = mainProductSales * (demoHistoricalCosts.get(first.source_name) ?? 0) +
      (sales - mainProductSales) * (demoHistoricalCosts.get(second.source_name) ?? 0);
    const saleFees = previewFinancial.fees.filter(fee => !fee.included_in_commission).reduce((sum, fee) => {
      const matching = fee.method === "all" ? pixSales + cardSales : fee.method === "pix" ? pixSales : fee.method === "card" ? cardSales : 0;
      const amountPerSale = fee.type === "fixed" ? Number(fee.value) : (sales ? revenue / sales : 0) * Number(fee.value) / 100;
      return sum + matching * (Math.round(amountPerSale * 100) / 100);
    }, 0);
    const metaTax = [1, 2].reduce((sum, id) => {
      if (!spendShare || !accounts.includes(String(id))) return sum;
      const rules = [...previewFinancial.taxes].reverse();
      const selected = rules.find(rule => rule.scope === "accounts" && rule.account_ids.includes(id)) ??
        rules.find(rule => rule.scope === "currency") ?? rules.find(rule => rule.scope === "all");
      const rate = Number(selected?.rate ?? 0) / 100;
      return sum + spend * (id === 1 ? 0.35 : 0.65) / spendShare * (selected?.base === "invoice" ? rate / (1 - rate) : rate);
    }, 0);
    return {
      costs: {
        product_cost: productCost,
        orders_without_product_cost: 0,
        gross_revenue: revenue, known_gross_revenue: revenue, received_revenue: revenue,
        sale_fees: saleFees, meta_tax: metaTax,
      },
      sales_by_product: sales ? [
        { name: first.display_name, sales: mainProductSales, revenue: revenue * 20 / 31 },
        { name: second.display_name, sales: sales - mainProductSales, revenue: revenue * 11 / 31 },
      ].filter(row => row.sales > 0) : [],
      payment_approval: [
        { method: "card", approved: cardSales, total: cardSales },
        { method: "pix", approved: pixSales, total: Math.ceil(pixSales / 0.8) },
        { method: "boleto", approved: 0, total: 0 },
      ],
      sales_by_payment: [
        { method: "pix", sales: pixSales },
        { method: "card", sales: cardSales },
        { method: "boleto", sales: 0 },
        { method: "other", sales: sales - pixSales - cardSales },
      ],
      sales_by_source: sales ? [
        { name: "Meta Ads", sales: metaSales, revenue: revenue * (source === "Meta Ads" ? 1 : source === "Bio" ? 0 : 0.8) },
        { name: "Bio", sales: sales - metaSales, revenue: revenue * (source === "Bio" ? 1 : source === "Meta Ads" ? 0 : 0.2) },
      ].filter(source => source.sales > 0) : [],
      kpis: {
        total_revenue: revenue, total_spend: spend, profit: revenue - spend, total_sales: sales,
        average_ticket: sales ? revenue / sales : 0, cpa: sales ? spend / sales : 0,
        roas: spend ? revenue / spend : 0, profit_margin: revenue ? (revenue - spend) / revenue * 100 : 0,
        conversion_rate: clicks ? Number((sales / clicks * 100).toFixed(2)) : 0, total_clicks: clicks,
        chargeback_amount: kpiData.chargebackAmount * ratio, chargeback_rate: sales ? kpiData.chargebackRate : 0,
        refunded_count: Math.round(45 * ratio), chargeback_count: Math.round(22 * ratio),
      },
      conversion_funnel: showMedia && (accounts.includes("1") || accounts.includes("2")) ? {
        link_clicks: clicks,
        landing_page_views: Math.round(clicks * 0.72),
        add_to_cart: Math.round(clicks * 0.17),
        checkout_starts: Math.max(sales + Math.round(sales * 0.3), Math.round(clicks * 0.09)),
        orders_started: sales + Math.round(sales * 0.3),
        orders_approved: sales,
      } : null,
      daily_revenue: daily,
      platform_distribution: sales ? platforms : [],
      top_campaigns: sales && showMedia ? topCampaigns.slice(0, 1).map(row => ({ ...row, revenue, spend, sales,
        profit: revenue - spend, roas: spend ? revenue / spend : 0, cpa: spend / sales })) : [],
      hourly_sales: hourlyData.map(row => ({ ...row, revenue: row.revenue * ratio, sales: Math.round(row.sales * ratio) })),
    };
  }

  if (path === "/campaigns/data" || path === "/campaigns/workspace") {
    const mapAd = (ad: any) => ({
      id: ad.id,
      ad_set_id: ad.adSetId,
      name: ad.name,
      status: ad.status,
      budget: ad.budget,
      spend: ad.spend,
      clicks: ad.clicks,
      impressions: ad.impressions,
      cpc: ad.cpc,
      ctr: ad.ctr,
      landing_page_views: ad.landingPageViews,
      initiate_checkout: ad.initiateCheckout,
      connect_rate: ad.connectRate,
      sales: ad.sales,
      revenue: ad.revenue,
      profit: ad.profit,
      roas: ad.roas,
      cpa: ad.cpa,
      no_id_sales: Math.floor((ad.sales || 0) * 0.1),
      plays_vsl: Math.floor((ad.landingPageViews || 0) * 0.42),
      play_rate: ad.landingPageViews ? 42.0 : 0,
    });

    const mapAdSet = (as_: any) => ({
      id: as_.id,
      campaign_id: as_.campaignId,
      name: as_.name,
      status: as_.status,
      budget: as_.budget,
      spend: as_.spend,
      clicks: as_.clicks,
      impressions: as_.impressions,
      cpc: as_.cpc,
      ctr: as_.ctr,
      landing_page_views: as_.landingPageViews,
      initiate_checkout: as_.initiateCheckout,
      connect_rate: as_.connectRate,
      sales: as_.sales,
      revenue: as_.revenue,
      profit: as_.profit,
      roas: as_.roas,
      cpa: as_.cpa,
      no_id_sales: Math.floor((as_.sales || 0) * 0.1),
      plays_vsl: Math.floor((as_.landingPageViews || 0) * 0.42),
      play_rate: as_.landingPageViews ? 42.0 : 0,
      ads: adsData.filter((ad) => ad.adSetId === as_.id).map(mapAd),
    });

    const mapCampaign = (c: any, i: number) => ({
      ...c,
      account_id: c.account_id === "act_987654321" ? 2 : 1,
      account_label: c.account_name,
      in_focus: c.status === "active",
      landing_page_views: c.landingPageViews,
      initiate_checkout: c.initiateCheckout,
      connect_rate: c.connectRate,
      no_id_sales: Math.floor((c.sales || 0) * 0.1),
      plays_vsl: Math.floor((c.landingPageViews || 0) * 0.42),
      play_rate: c.landingPageViews ? 42.5 + i : 0,
      adsets: adSetsData.filter((as_) => as_.campaignId === c.id).map(mapAdSet),
    });

    return {
      campaigns: campaignsData.filter((c) => c.id !== "unidentified").map((c, i) => mapCampaign(c, i)),
      unidentified: mapCampaign(campaignsData.find((c) => c.id === "unidentified") || {}, 99),
      account_errors: {},
    };
  }

  if (path === "/campaigns/conversion") {
    return campaignsData.filter(c => c.id !== "unidentified").map(c => ({
      campaign_id: c.id,
      total_transactions: c.sales + 40,
      approved_count: c.sales,
      approved_revenue: c.revenue,
      pending_count: 20,
      pending_revenue: 1500,
      refunded_count: 15,
      refunded_revenue: 800,
      chargeback_count: 5,
      chargeback_revenue: 400,
      trial_count: 0,
      trial_revenue: 0,
      approval_rate: 85.5,
      recovery_rate: 12.0,
      loss_rate: 2.5,
    }));
  }

  if (path.startsWith("/sales")) {
    if (path.includes("summary")) {
      const pick = (status: string) => salesData.filter((sale) => sale.status === status);
      const sum = (rows: typeof salesData) => rows.reduce((total, sale) => total + sale.amount, 0);
      const approved = pick("approved");
      return {
        total: salesData.length, approved: approved.length, refunded: pick("refunded").length,
        chargebacks: pick("chargeback").length, pending: pick("pending").length, trial: pick("trial").length,
        revenue: sum(approved), avg_ticket: approved.length ? sum(approved) / approved.length : 0,
        amounts: Object.fromEntries(["approved", "pending", "refunded", "chargeback"].map((status) => [status, sum(pick(status))])),
        series_unit: "hour",
        series: Array.from({ length: 16 }, (_, hour) => {
          const rows = approved.filter((sale) => new Date(sale.date).getHours() === hour);
          return { at: `2026-03-09T${String(hour).padStart(2, "0")}:00:00`, revenue: sum(rows), sales: rows.length };
        }),
      };
    }
    if (path.includes("filter-options")) {
      return {
        products: [{ id: 1, name: "Produto Mock" }],
        platforms: [{ value: "kiwify", label: "Kiwify" }],
        accounts: [
          { slug: "act_123456789", name: "GPTracking - Oficial", platform: "facebook" },
          { slug: "act_987654321", name: "GPTracking - Secundária", platform: "facebook" }
        ],
        upsells: [],
        campaigns: ["Campanha Mock"]
      };
    }
    const mappedSales = salesData.map((s, i) => ({
      ...s,
      id: i + 1,
      external_id: s.id,
      customer_email: s.customerEmail,
      product_name: s.product,
      product_id: 1,
      utm_campaign: s.utmCampaign,
      utm_content: s.utmContent,
      utm_medium: s.utmMedium,
      utm_source: s.utmSource,
      webhook_slug: null,
      checkout_url: null,
      order_bumps: [],
      created_at: s.date
    }));
    const wanted = new URLSearchParams(endpoint.split("?")[1]).get("status");
    const rows = mappedSales.filter((sale) => !wanted || sale.status === wanted);
    return { items: rows, total: rows.length, page: 1, per_page: 20 };
  }

  if (path.startsWith("/customers")) {
    if (path.includes("summary")) {
       return { 
         total_customers: customersData.length, 
         total_orders: customersData.reduce((acc, c) => acc + c.totalOrders, 0),
         total_spent: customersData.reduce((acc, c) => acc + c.totalSpent, 0),
         unique_products: 3,
         repeat_customers: customersData.filter((c) => c.totalOrders > 1).length,
         avg_ticket: customersData.reduce((acc, c) => acc + c.totalSpent, 0) / customersData.reduce((acc, c) => acc + c.totalOrders, 0)
       };
    }
    if (path.includes("filter-options")) {
      return {
        products: [{ id: 1, name: "Produto Mock" }],
        platforms: [{ value: "kiwify", label: "Kiwify" }],
        accounts: [
          { slug: "act_123456789", name: "GPTracking - Oficial", platform: "facebook" },
          { slug: "act_987654321", name: "GPTracking - Secundária", platform: "facebook" }
        ],
        upsells: []
      };
    }
    const mappedCustomers = customersData.map(c => ({
      ...c,
      total_spent: c.totalSpent,
      total_orders: c.totalOrders,
      first_purchase_at: c.firstPurchase,
      last_purchase_at: c.lastPurchase
    }));
    return { items: mappedCustomers, total: mappedCustomers.length, page: 1, per_page: 20 };
  }

  if (path.startsWith("/products")) {
    const parts = path.split("/").filter(Boolean);
    
    if (parts.length === 1) {
      return productsData.map((p: any, i: number) => ({
        id: i + 1,
        name: p.name,
        logo_url: null,
      }));
    }
    
    if (parts.length === 3 && parts[2] === "checkouts") {
      const productIdIndex = parseInt(parts[1]) - 1;
      const product = productsData[productIdIndex];
      return product ? product.checkouts.map((c: any, i: number) => ({
        id: i + 1,
        url: c.url,
        price: c.price,
        platform: c.platform || "kiwify",
        checkout_code: null,
        name: c.id,
      })) : [];
    }

    if (parts.length === 3 && parts[2] === "order-bumps") {
      const pId = parseInt(parts[1]) - 1;
      return productsData[pId]?.orderBumps.map((ob: any, i: number) => ({
        id: i + 1, product_id: pId + 1, external_id: ob.id, name: ob.name, price: ob.price, created_at: null
      })) || [];
    }
    if (parts.length === 3 && parts[2] === "upsells") {
      const pId = parseInt(parts[1]) - 1;
      return productsData[pId]?.upsells.map((up: any, i: number) => ({
        id: i + 1, product_id: pId + 1, external_id: up.id, name: up.name, price: up.price, created_at: null
      })) || [];
    }
    if (parts.length === 2 && parts[1] === "stats") {
      return productsData.map((p: any, i: number) => ({
        product_id: i + 1,
        checkouts: p.checkouts.map((c: any, ci: number) => ({
          id: ci + 1, url: c.url, price: c.price, name: c.url, sales: c.sales, revenue: c.revenue, abandons: c.abandons, conversion_rate: c.conversionRate
        })),
        order_bumps: p.orderBumps.map((ob: any, oi: number) => ({
          id: oi + 1, external_id: ob.id, name: ob.name, price: ob.price, sales: ob.sales, revenue: ob.revenue, conversion_rate: ob.conversionRate
        })),
        upsells: p.upsells.map((up: any, ui: number) => ({
          id: ui + 1, external_id: up.id, name: up.name, price: up.price, sales: up.sales, revenue: up.revenue, conversion_rate: up.conversionRate
        }))
      }));
    }

    return productsData;
  }

  if (path.startsWith("/funnel")) {
    if (path.includes("recovery-data")) {
      return funnelData.map(f => ({
        ...f,
        stages: [
          { name: "Eventos Gerados", value: f.stages[3]?.value || 100 },
          { name: "Recuperados", value: Math.floor((f.stages[3]?.value || 100) * 0.15), revenue: Math.floor((f.stages[3]?.value || 100) * 0.15) * 197 }
        ]
      }));
    }
    return funnelData;
  }

  if (path.startsWith("/recovery")) {
    if (path.includes("summary")) {
       return { 
         total: 195,
         recovered: 30,
         pending: 165,
         recovery_rate: 15.38,
         recovered_amount: 15000,
         lost_amount: 45000,
         open_by_type: { abandoned_cart: { count: 98, amount: 26400 }, unpaid_pix: { count: 43, amount: 11700 }, declined_card: { count: 24, amount: 6900 } },
         by_channel: {
           whatsapp: 18,
           email: 5,
           sms: 2,
           back_redirect: 3,
           other: 2
         }
       };
    }
    if (path.includes("list")) {
      return { items: recoveryData, total: recoveryData.length, page: 1, per_page: 20 };
    }
  }

  if (path.startsWith("/company")) {
    if (path.includes("settings")) {
      return {
        tax_rate: 0,
        operational_costs: defaultCompanySettings.operationalCosts,
      };
    }
    if (path.includes("dashboard")) {
      return {
        year: 2026,
        monthly: monthlyFinancialData.map(m => ({
          ...m,
          losses: 0
        })),
        total_sales: 847,
        unique_customers: 523,
      };
    }
    if (path.includes("kpi-colors")) {
      return {
        roas: null,
        cpa: null,
        ctr: null,
        cpc: null
      };
    }
    if (path.includes("ai-instructions")) {
      return {
        metrics: {
          roas: null,
          cpa: null,
          cpc: null,
          connect_rate: null
        },
        additional_prompt: ""
      };
    }
  }

  if (path.startsWith("/refunds")) {
    if (path.includes("summary")) {
      return {
        total_refunds: 145, refunded: 100, chargebacks: 45,
        refund_amount: 15400, chargeback_amount: 8500,
        refund_rate: 3.2, with_reason: 80, without_reason: 65
      };
    }
    if (path.includes("reasons/stats")) {
      return [
        { code: "didnt_like", count: 40 },
        { code: "too_expensive", count: 20 },
        { code: "technical_issues", count: 15 },
        { code: "not_as_described", count: 5 }
      ];
    }
    if (path.includes("list")) {
      return {
        items: [
          { id: 1, external_id: "REF-001", platform: "kiwify", status: "refunded", amount: 197, customer_email: "cliente1@email.com", product_name: "Ebook Fitness", product_id: 1, created_at: "2026-03-01T10:00:00", reason_code: "didnt_like", reason_text: "Não gostei" },
          { id: 2, external_id: "CB-002", platform: "payt", status: "chargeback", amount: 297, customer_email: "cliente2@email.com", product_name: "Curso Marketing", product_id: 2, created_at: "2026-03-02T14:30:00", reason_code: null, reason_text: null }
        ],
        total: 2, page: 1, per_page: 10
      };
    }
  }

  if (path.startsWith("/subscriptions")) {
    if (path.includes("metrics")) {
      return {
        mrr: 15500, arr: 186000, ltv: 850,
        trials: { count: 45, potential_value: 4500, conversion_rate: 65, churn_rate: 35 },
        renewal_rate: 85, cancellation_rate: 15, ticket_medio: 97,
        active_customers: 160, new_customers_month: 20,
        avg_tenure_months: 8.5, avg_cancel_months: 2.1, churn_rate: 10, total_canceled_period: 15
      };
    }
    if (path.includes("mrr-history")) {
      return {
        mrr_history: [
          { month: "Jan", mrr: 12000, new_mrr: 2000, churned_mrr: 500, net_mrr: 1500 },
          { month: "Fev", mrr: 13500, new_mrr: 2500, churned_mrr: 1000, net_mrr: 1500 },
          { month: "Mar", mrr: 15500, new_mrr: 3000, churned_mrr: 1000, net_mrr: 2000 }
        ]
      };
    }
    if (path.includes("products")) {
      return [{ id: "prod_1", name: "Assinatura VIP" }];
    }
  }

  if (path.startsWith("/stripe")) {
    if (path.includes("accounts")) {
      return [{ id: 1, name: "Stripe Principal", key_suffix: "demo", created_at: "2026-01-10T10:00:00" }];
    }
  }

  if (path === "/vturb/players") {
    return [
      { id: "vt1", name: "VSL Principal", duration: 1200, pitch_time: 900, created_at: "2026-01-15T00:00:00", account_name: "Conta 1", plays_30d: 4500 },
      { id: "vt2", name: "Upsell Video", duration: 600, pitch_time: 300, created_at: "2026-02-10T00:00:00", account_name: "Conta 1", plays_30d: 1200 }
    ];
  }

  if (path === "/facebook/oauth/profiles") {
    return { enabled: true, profiles: [
      { id: "p1", name: "Marina Duarte", expired: false },
      { id: "p2", name: "Caio Nogueira", expired: true },
    ] };
  }

  if (/^\/facebook\/oauth\/profiles\/[^/]+\/accounts$/.test(path)) {
    const names = ["CA1 Cinta", "CA2 Cinta", "CA3 Escala", "CA4 Testes", "CA5 Remarketing", "CA6 Criativos", "CA7 Reserva", "CA8 Antiga"];
    return names.map((name, index) => ({
      id: `act_48210377${index}152`, name, currency: "BRL", status: index === 7 ? 2 : 1,
      connected: index < 2, from_profile: index < 2,
    }));
  }

  if (path === "/facebook/accounts") {
    return [
      { id: 1, label: "GPTracking - Oficial", account_id: "act_123456789", business_id: null, meta_profile_id: "p1", token_valid: true, created_at: "2026-01-01T00:00:00" },
      { id: 2, label: "GPTracking - Secundária", account_id: "act_987654321", business_id: null, meta_profile_id: null, token_valid: true, created_at: "2026-02-01T00:00:00" },
    ];
  }

  if (path.startsWith("/users")) {
    return [
      { id: 1, name: "Admin", email: "admin@gptracking.com", role: "owner", status: "active", invite_token: null, created_at: "2026-01-01T00:00:00" },
      { id: 2, name: "Gestor", email: "gestor@gptracking.com", role: "admin", status: "active", invite_token: null, created_at: "2026-02-01T00:00:00" }
    ];
  }


  if (path === "/ai/training-level") {
    return {
      count: 920,
      percentage: 92,
      level: "Quase lá",
      max_records: 1000,
    };
  }

  // ─── Campaign Creator ───────────────────────────────────────────────

  if (path === "/campaigns/create/pixels") {
    return {
      pixels: [
        { id: "px_1234567890", name: "Pixel Principal - GPTracking", last_fired_time: "2026-05-01T14:30:00" },
        { id: "px_0987654321", name: "Pixel Secundário - Checkout", last_fired_time: "2026-04-30T22:10:00" },
      ],
    };
  }

  if (path === "/campaigns/create/pages") {
    return {
      pages: [
        {
          id: "pg_111222333",
          name: "GPTracking Oficial",
          picture: { data: { url: "https://ui-avatars.com/api/?name=Log+Pose&background=6366f1&color=fff&size=64" } },
        },
        {
          id: "pg_444555666",
          name: "GPTracking - Marketing Digital",
          picture: { data: { url: "https://ui-avatars.com/api/?name=Marketing&background=10b981&color=fff&size=64" } },
        },
      ],
      instagram_accounts: [
        { id: "ig_999888777", username: "gptracking.oficial", profile_pic: "https://ui-avatars.com/api/?name=LP&background=e879f9&color=fff&size=64" },
        { id: "ig_666555444", username: "gptracking.marketing", profile_pic: "https://ui-avatars.com/api/?name=LM&background=f59e0b&color=fff&size=64" },
      ],
    };
  }

  if (path === "/campaigns/create/interests") {
    const query = endpoint.split("q=")[1]?.toLowerCase() ?? "";
    const allInterests = [
      { id: "int_001", name: "Marketing Digital", audience_size: 45000000 },
      { id: "int_002", name: "Empreendedorismo", audience_size: 32000000 },
      { id: "int_003", name: "Fitness e Musculação", audience_size: 28000000 },
      { id: "int_004", name: "Emagrecimento", audience_size: 21000000 },
      { id: "int_005", name: "Negócios Online", audience_size: 18500000 },
      { id: "int_006", name: "Investimentos", audience_size: 15000000 },
      { id: "int_007", name: "Cursos Online", audience_size: 12000000 },
      { id: "int_008", name: "Renda Extra", audience_size: 9800000 },
      { id: "int_009", name: "Saúde e Bem-estar", audience_size: 38000000 },
      { id: "int_010", name: "Tecnologia", audience_size: 55000000 },
      { id: "int_011", name: "E-commerce", audience_size: 14000000 },
      { id: "int_012", name: "Copywriting", audience_size: 4500000 },
    ];
    const filtered = query
      ? allInterests.filter((i) => i.name.toLowerCase().includes(decodeURIComponent(query)))
      : allInterests.slice(0, 6);
    return { interests: filtered };
  }

  if (path === "/campaigns/create/publish") {
    return {
      success: true,
      campaign_id: "mock_camp_" + Date.now(),
      adset_id: "mock_adset_" + Date.now(),
      campaigns_created: 2,
      ads_created: 2,
      errors: [],
      account_results: [
        { account_id: 1, account_label: "GPTracking - Oficial", success: true, campaigns_created: 1, ads_created: 1, errors: [] },
        { account_id: 2, account_label: "GPTracking - Secundária", success: true, campaigns_created: 1, ads_created: 1, errors: [] },
      ],
    };
  }

  if (path === "/campaigns/create/import") {
    return { success: true, data: _options?.body ?? {} };
  }

  // ─── Gemini AI ──────────────────────────────────────────────────────

  if (path === "/gemini/status") {
    return { configured: true, count: 1 };
  }

  if (path === "/gemini/accounts") {
    return [
      { id: 1, name: "GPTracking AI", key_suffix: "demo", model: "gemini-2.0-flash", created_at: "2026-01-10T00:00:00" },
    ];
  }

  if (path === "/gemini/chat") {
    const body = _options?.body as { message?: string } | undefined;
    const msg = (body?.message ?? "").toLowerCase();

    let response = "";

    if (msg.includes("melhor campanha") || msg.includes("top campanha")) {
      response = `## 🏆 Melhor Campanha\n\nAnalisando os dados atuais, a **Campaign - Curso Marketing Digital** é a sua melhor campanha:\n\n- **Faturamento:** R$ 35.200\n- **Vendas:** 234\n- **Lucro:** R$ 22.900\n- **ROAS:** 2,86\n\nApesar de ter o maior volume, o **ROAS ainda está abaixo de 3x**. Recomendo testar novos criativos no conjunto "Retargeting 7d" para melhorar o índice de conversão.`;
    } else if (msg.includes("roas")) {
      response = `## 📊 Análise de ROAS\n\nVeja o ROAS atual das suas campanhas ativas:\n\n| Campanha | ROAS |\n|---|---|\n| Ebook Fitness | 3,34 |\n| Mentoria Premium | **4,0** ✅ |\n| Lançamento VIP | 3,18 |\n| Curso Marketing | 2,86 ⚠️ |\n\nA **Mentoria Premium** tem o melhor ROAS (4,0x). Recomendo aumentar o orçamento dela em ~20% para escalar esse resultado.\n\nA **Curso Marketing** está abaixo de 3x — considere revisar os criativos ou pausar os conjuntos de baixo desempenho.`;
    } else if (msg.includes("pausar") || msg.includes("pausa")) {
      response = `## ⏸️ Campanhas para Pausar\n\nBaseando-me nos dados atuais, recomendo pausar:\n\n1. **PLR Bundle Pack** — ROAS 2,25 com CPA de R$56. Está consumindo orçamento sem retorno adequado.\n2. **Desafio 21 Dias** — Status "concluída" mas ainda gerando gastos.\n\nAntes de pausar, verifique se há conjuntos específicos dentro dessas campanhas que ainda estejam performando bem. Posso analisar os conjuntos de cada uma se desejar.`;
    } else if (msg.includes("cpa")) {
      response = `## 💰 Análise de CPA\n\nO CPA médio da operação está em **R$ 48,71**. Por campanha:\n\n- 🟢 Lançamento VIP: **R$ 42,80** (melhor)\n- 🟢 Ebook Fitness: R$ 44,97\n- 🟡 Mentoria Premium: R$ 50,00\n- 🟡 Curso Marketing: R$ 52,56\n- 🔴 PLR Bundle Pack: **R$ 56,00** (pior)\n\nO seu CPA ideal deveria estar abaixo de **R$ 50** para manter margem saudável. As campanhas Ebook Fitness e Lançamento VIP estão dentro do target.`;
    } else if (msg.includes("vendas") || msg.includes("receita") || msg.includes("faturamento")) {
      response = `## 💵 Resumo de Vendas\n\nDados consolidados da operação:\n\n- **Total de vendas:** 981\n- **Faturamento:** R$ 137.250\n- **Gasto total:** R$ 46.350\n- **Lucro líquido:** R$ 90.900\n- **ROAS médio:** 3,06\n\nA campanha com maior volume é o **Curso Marketing Digital** (234 vendas). Para maximizar o lucro, foque em escalar a **Mentoria Premium** — ela tem o melhor ROAS (4,0x) e margem mais alta.`;
    } else if (msg.includes("escalar") || msg.includes("aumentar orçamento")) {
      response = `## 🚀 Estratégia de Escala\n\nPara escalar com segurança, recomendo:\n\n**1. Mentoria Premium** (ROAS 4,0x)\n→ Aumente o orçamento diário de R$350 para R$500-600 gradualmente (+20% a cada 3 dias)\n\n**2. Lançamento VIP** (ROAS 3,18x, CPA R$42,80)\n→ Duplique o orçamento do conjunto "Lista VIP Lookalike"\n\n**Evite escalar:**\n- PLR Bundle Pack (ROAS abaixo de 2,5x)\n- Desafio 21 Dias (campanha encerrada)\n\n> ⚠️ Nunca aumente mais que 30% do orçamento de uma vez para não sair da fase de aprendizado.`;
    } else if (msg.includes("criativo") || msg.includes("anúncio")) {
      response = `## 🎨 Análise de Criativos\n\nOs melhores anúncios atualmente:\n\n1. **"Criativo Depoimento Ana"** — CTR 3,28%, ROAS 4,5x ⭐\n2. **"VSL Mentoria Case"** — CTR 3,56%, ROAS 4,5x ⭐\n3. **"VIP Exclusivo Feed"** — CPA R$ 39,47 (mais eficiente)\n\n**Padrão observado:** Criativos de **depoimento e case** superam os de imagem genérica em todos os conjuntos. Recomendo produzir mais vídeos UGC e VSL com histórias reais.`;
    } else if (msg.includes("relatório") || msg.includes("resumo")) {
      response = `## 📋 Relatório Geral — Hoje\n\n**Desempenho Atual:**\n- Faturamento: **R$ 137.250**\n- Gastos: R$ 46.350\n- Lucro: **R$ 90.900** (margem 66%)\n- Vendas: 981\n- ROAS médio: **3,06x**\n\n**Destaques:**\n✅ Mentoria Premium com ROAS 4,0x — escale com prioridade\n⚠️ Curso Marketing com ROAS 2,86 — revisar criativos\n🔴 PLR Bundle Pack pausado — aguardando otimização\n\n**Recomendação do dia:** Aloque mais verba na Mentoria Premium e teste novos criativos UGC no Curso Marketing Digital.`;
    } else {
      response = `Olá! Sou a **GPTracking AI**, sua assistente de análise de campanhas. 🧭\n\nPosso te ajudar com:\n\n- 📊 **Análise de ROAS, CPA e métricas** das suas campanhas\n- 🎯 **Recomendações** de quais campanhas escalar ou pausar\n- 💡 **Insights sobre criativos** de melhor desempenho\n- 📋 **Relatórios resumidos** da operação\n- 🚀 **Estratégias de escala** segura\n\nMe pergunte algo como: *"Qual campanha tem melhor ROAS?"*, *"O que devo pausar?"* ou *"Como posso escalar?"*`;
    }

    return { response };
  }

  if (path === "/gemini/daily-report") {
    return {
      spend_today: 1580,
      response: `## 🌅 Relatório Diário — GPTracking AI\n\n**Bom dia!** Aqui está o resumo de hoje:\n\n### 💰 Financeiro\n- **Faturamento:** R$ 4.890\n- **Gasto:** R$ 1.580\n- **Lucro estimado:** R$ 3.310\n- **ROAS do dia:** 3,09x\n\n### 🏆 Destaques\n1. **Mentoria Premium** — melhor ROAS do dia (4,1x) ✅\n2. **Lançamento VIP** — CPA de R$ 41 (abaixo da meta) ✅\n3. **Curso Marketing** — ROAS em queda (2,7x) ⚠️\n\n### 📌 Ações Recomendadas\n- Aumentar orçamento da **Mentoria Premium** em 20%\n- Revisar criativos do **Curso Marketing Digital**\n- Pausar conjunto "Broad 18-55" (ROAS 2,07x)\n\n> Quer que eu execute alguma dessas ações?`,
    };
  }

  if (path === "/campaigns/ai-action") {
    const body = _options?.body as { action?: string; entity_name?: string } | undefined;
    const action = body?.action ?? "action";
    const name = body?.entity_name ?? "entidade";
    return {
      status: "success",
      message: `${action === "pause" ? "Pausada" : action === "activate" ? "Ativada" : "Atualizada"}: ${name}`,
    };
  }

  // Return undefined to fallback to normal fetch if endpoint is not mocked
  return undefined;
}
