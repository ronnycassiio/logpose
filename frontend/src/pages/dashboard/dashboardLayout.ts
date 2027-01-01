export const widgetLabels = {
  revenue: "Faturamento", netRevenue: "Faturamento líquido", metaTax: "Imposto Meta", spend: "Gastos com anúncios", profit: "Lucro", margin: "Margem de lucro",
  funnel: "Funil de conversão (Meta Ads)", roas: "ROAS", roi: "ROI", sales: "Vendas", averageTicket: "Ticket médio", approval: "Taxa de aprovação",
  refunds: "Reembolso", sources: "Vendas por fonte", productCost: "Custo de produtos", fees: "Taxas",
  daily: "Desempenho diário", platforms: "Vendas por plataforma", campaigns: "Principais campanhas",
  hourly: "Vendas por hora", cpa: "CPA", weekdays: "Vendas por dia da semana",
  products: "Vendas por produto", payments: "Vendas por pagamento",
} as const;

export type WidgetId = keyof typeof widgetLabels;
export type Widget = { id: WidgetId; visible: boolean; width: number; height: number };
export const tracks = 48;
export const minimumWidth = 6;
export const rowPixels = 8;

const widths: Record<WidgetId, number> = {
  revenue: 13, netRevenue: 12, metaTax: 12, spend: 13, profit: 11, margin: 11, funnel: 28, roas: 10, roi: 10,
  sales: 10, averageTicket: 10, approval: 24, refunds: 10, sources: 24, productCost: 12, fees: 16,
  daily: 32, platforms: 16, campaigns: 24, hourly: 24, cpa: 10, weekdays: 24, products: 24, payments: 24,
};

const chartHeights: Partial<Record<WidgetId, number>> = {
  funnel: 42, daily: 48, platforms: 46, campaigns: 39, hourly: 39,
  weekdays: 38, products: 36, payments: 42, sources: 27, approval: 27,
};

export const defaultLayout: Widget[] = [
  "revenue", "spend", "profit", "margin", "funnel", "roas", "roi", "sales", "averageTicket",
  "refunds", "cpa", "netRevenue", "productCost", "fees", "metaTax", "sources", "approval", "payments", "products",
  "daily", "platforms", "campaigns", "hourly", "weekdays",
].map(id => ({ id: id as WidgetId, visible: true, width: widths[id as WidgetId], height: chartHeights[id as WidgetId] ?? 13 }));

export function clampHeight(height: number, id: WidgetId) {
  return Math.min(112, Math.max(chartHeights[id] ? 20 : 11, Math.round(height)));
}

export function normalizeLayout(value: unknown): Widget[] {
  if (!Array.isArray(value)) return defaultLayout;
  const found = new Map<WidgetId, Widget>();
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || typeof entry.width !== "number" ||
        !Number.isFinite(entry.width) || typeof entry.visible !== "boolean") continue;
    const id = entry.id === "conversion" ? "approval" : entry.id === "chargebacks" ? "refunds" : entry.id;
    if (!Object.hasOwn(widgetLabels, id) || found.has(id)) continue;
    const fallback = defaultLayout.find(widget => widget.id === id)!;
    const savedHeight = typeof entry.height === "number" && Number.isFinite(entry.height) ? entry.height : fallback.height;
    const isLegacyConversion = entry.id === "conversion";
    const width = isLegacyConversion ? Math.max(entry.width, fallback.width) : entry.width;
    const height = isLegacyConversion ? Math.max(savedHeight, fallback.height) : savedHeight;
    found.set(id, { id, visible: entry.visible, width: clampWidth(width), height: clampHeight(height, id) });
  }
  for (const widget of defaultLayout) if (!found.has(widget.id)) found.set(widget.id, widget);
  const layout = [...found.values()];
  return layout.some(widget => widget.visible) ? layout : defaultLayout;
}

export function clampWidth(width: number, minimum = minimumWidth) {
  return Math.min(tracks, Math.max(minimum, Math.round(width)));
}

export function moveWidget(layout: Widget[], from: WidgetId, to: WidgetId): Widget[] {
  const start = layout.findIndex(widget => widget.id === from);
  const end = layout.findIndex(widget => widget.id === to);
  if (start < 0 || end < 0 || start === end) return layout;
  const next = [...layout];
  const [moved] = next.splice(start, 1);
  next.splice(end, 0, moved);
  return next;
}
