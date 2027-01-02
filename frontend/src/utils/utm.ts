export const META_UTM = "utm_source=FB&utm_campaign={{campaign.name}}|{{campaign.id}}&utm_medium={{adset.name}}|{{adset.id}}&utm_content={{ad.name}}|{{ad.id}}&utm_term={{placement}}";

export function buildUtmLink(destination: string, fields: Record<string, string>) {
  const url = new URL(destination.trim());
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Informe uma URL de destino HTTP ou HTTPS.");
  }
  for (const [key, value] of Object.entries(fields)) {
    if (value.trim()) url.searchParams.set(key, value.trim());
    else url.searchParams.delete(key);
  }
  return url.href;
}

/** Código que o usuário cola nas páginas de vendas; o arquivo é servido pelo próprio GPTracking. */
export function utmScriptTag(origin: string) {
  return `<script src="${origin}/tkr.js" async></script>`;
}
