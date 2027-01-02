/** Nome legível da origem da venda. Sem UTM, devolve null. */
export function originName(source: string | null, src?: string | null): string | null {
  const value = source || src;
  if (!value) return null;
  return /^(fb|facebook|ig|instagram|meta)/i.test(value) ? "Meta Ads" : value;
}

/** As UTMs da Meta chegam como "nome|id"; na tela basta o nome. */
export const campaignName = (campaign: string | null) => campaign?.replace(/\|\d+$/, "") || null;

export const dateTime = (value: string | null) => value
  ? new Date(value).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "") : "—";
