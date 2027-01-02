import { useState } from "react";
import { RiExternalLinkLine } from "@remixicon/react";

/** Identificação do checkout: nome ou código em cima, endereço embaixo. */
export function CheckoutIdentifierCell({ url, checkoutCode, platform, name }: { url: string; checkoutCode: string | null; platform: string; name: string | null }) {
  const title = name || (platform === "payt" ? checkoutCode : null);
  const href = url.startsWith("http") ? url : `https://${url}`;
  const link = url && (
    <a href={href} target="_blank" rel="noreferrer" title={url} className="flex min-w-0 items-center gap-1 text-[13px] font-normal text-muted-foreground underline-offset-4 hover:underline">
      <span className="truncate">{url.replace(/^https?:\/\//, "")}</span><RiExternalLinkLine aria-hidden className="size-3.5 shrink-0" />
    </a>
  );
  return <div className="max-w-80 leading-5">{title && <p className="truncate">{title}</p>}{link}</div>;
}

export function ProductAvatar({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  const [failed, setFailed] = useState(false);
  return (
    <span aria-hidden className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-accent text-sm font-semibold text-accent-foreground">
      {logoUrl && !failed ? <img src={logoUrl} alt="" className="size-10 object-contain" onError={() => setFailed(true)} /> : name.charAt(0).toUpperCase()}
    </span>
  );
}
