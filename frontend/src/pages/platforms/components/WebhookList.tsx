import { useState } from "react";
import { RiCheckLine, RiFileCopyLine } from "@remixicon/react";
import { toast } from "sonner";
import { PlatformLogo } from "@/components/PlatformLogo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { rotateWebhook, type WebhookEndpointAPI } from "@/services/integrations";
import type { WebhookPlatform } from "@/utils/platforms";

function connection(endpoint: WebhookEndpointAPI) {
  if (!endpoint.last_event_at) return { text: "Aguardando", color: "text-muted-foreground", dot: "bg-muted-foreground/50" };
  if (endpoint.signature === "mismatch") return { text: "Chave não confere", color: "text-destructive", dot: "bg-destructive" };
  return { text: "Recebendo", color: "text-[var(--color-success)]", dot: "bg-[var(--color-success)]" };
}

function WebhookRow({ endpoint, onEdit }: { endpoint: WebhookEndpointAPI; onEdit: () => void }) {
  const [copied, setCopied] = useState(false);
  const [token, setToken] = useState(endpoint.delivery_token);
  const url = `${window.location.origin}/api/webhook/${endpoint.platform}/${endpoint.slug}`;
  const status = connection(endpoint);

  const copy = async () => {
    try {
      if (!token) {
        const renewed = await rotateWebhook(endpoint.id);
        if (!renewed.delivery_token) throw new Error("Credencial indisponível");
        setToken(renewed.delivery_token);
        toast.success("Nova URL criada. Copie de novo e atualize no checkout.");
        return;
      }
      await navigator.clipboard.writeText(`${url}/${token}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Não foi possível copiar a URL do webhook.");
    }
  };

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <PlatformLogo platform={endpoint.platform as WebhookPlatform} size="lg" showLabel={false} />
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-sm font-medium">{endpoint.name}</h2>
        <p className="truncate text-xs text-muted-foreground">{url}</p>
      </div>
      <span className={cn("flex shrink-0 items-center gap-1.5 text-xs sm:w-32", status.color)}>
        <span aria-hidden className={cn("size-1.5 rounded-full", status.dot)} />
        {status.text}
      </span>
      <div className="flex shrink-0 gap-2 max-sm:w-full">
        <Button size="sm" variant="outline" onClick={copy} className="w-24 max-sm:flex-1">
          {copied ? <RiCheckLine /> : <RiFileCopyLine />}
          {copied ? "Copiada" : "Copiar URL"}
        </Button>
        <Button size="sm" variant="outline" onClick={onEdit} aria-label={`Editar ${endpoint.name}`} className="max-sm:flex-1">Editar</Button>
      </div>
    </li>
  );
}

export function WebhookList({ endpoints, onEdit }: { endpoints: WebhookEndpointAPI[]; onEdit: (endpoint: WebhookEndpointAPI) => void }) {
  return (
    <ul className="divide-y overflow-hidden rounded-lg border bg-card text-card-foreground">
      {endpoints.map((endpoint) => <WebhookRow key={endpoint.id} endpoint={endpoint} onEdit={() => onEdit(endpoint)} />)}
    </ul>
  );
}
