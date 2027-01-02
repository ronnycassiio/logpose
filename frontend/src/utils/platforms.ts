/** Plataformas de venda aceitas pelos webhooks do GPTracking. */
export const WEBHOOK_PLATFORMS = ["yampi", "zedy", "kiwify", "payt", "api"] as const;
export type WebhookPlatform = (typeof WEBHOOK_PLATFORMS)[number];

export const platformNames: Record<string, string> = {
  yampi: "Yampi", zedy: "Zedy", kiwify: "Kiwify", payt: "PayT", api: "API",
};
