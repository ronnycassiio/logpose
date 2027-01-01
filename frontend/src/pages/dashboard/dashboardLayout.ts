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
  revenue: 17, spend: 12, margin: 8, profit: 11, funnel: 17, sales: 12, roas: 8, roi: 11,
  sources: 12, approval: 19, fees: 12, refunds: 8, productCost: 11, daily: 32, platforms: 17,
  cpa: 12, campaigns: 31, payments: 24, products: 24, hourly: 24, weekdays: 24, averageTicket: 19,
  netRevenue: 12, metaTax: 12,
};

const chartHeights: Partial<Record<WidgetId, number>> = {
  funnel: 53, daily: 48, platforms: 52, campaigns: 39, hourly: 45,
  weekdays: 45, products: 41, payments: 41, sources: 27, approval: 27,
};

const defaultOrder: WidgetId[] = [
  "revenue", "spend", "margin", "profit", "funnel", "sales", "roas", "roi", "sources", "approval",
  "fees", "refunds", "productCost", "daily", "platforms", "cpa", "campaigns", "payments", "products",
  "hourly", "weekdays", "averageTicket", "netRevenue", "metaTax",
];

export const defaultLayout: Widget[] = defaultOrder.map(id => ({
  id, visible: id !== "daily", width: widths[id], height: chartHeights[id] ?? 13,
}));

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
