import { useState } from "react";
import { RiBookOpenLine, RiCheckLine, RiDeleteBinLine, RiFileCopyLine } from "@remixicon/react";
import { toast } from "sonner";
import { PlatformLogo } from "@/components/PlatformLogo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { rotateWebhook, type WebhookEndpointAPI } from "@/services/integrations";
import { platformNames, type WebhookPlatform } from "@/utils/platforms";

interface WebhookCardProps {
  endpoint: WebhookEndpointAPI;
  onDelete: () => void;
  onEditSecret: () => void;
  onOpenGuide: () => void;
}

const SIGNATURE = {
  none: { text: "Falta adicionar", className: "text-muted-foreground" },
  waiting: { text: "Aguardando a primeira entrega", className: "text-muted-foreground" },
  ok: { text: "Conferida", className: "text-[var(--color-success)]" },
  mismatch: { text: "Não confere", className: "text-destructive" },
};

function connection(endpoint: WebhookEndpointAPI) {
  if (!endpoint.last_event_at) return { text: "Aguardando", color: "text-muted-foreground", dot: "bg-muted-foreground/50" };
  if (endpoint.signature === "mismatch") return { text: "Confira a chave", color: "text-destructive", dot: "bg-destructive" };
  return { text: "Recebendo", color: "text-[var(--color-success)]", dot: "bg-[var(--color-success)]" };
}

const formatDate = (value: string) =>
  new Date(value).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export function WebhookCard({ endpoint, onDelete, onEditSecret, onOpenGuide }: WebhookCardProps) {
  const [copied, setCopied] = useState(false);
  const [token, setToken] = useState(endpoint.delivery_token);
  const url = `${window.location.origin}/api/webhook/${endpoint.platform}/${endpoint.slug}`;
  const status = connection(endpoint);
  const secretName = endpoint.platform === "zedy" ? "Token" : "Chave secreta";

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
    <article className="flex min-w-0 flex-col rounded-lg bg-card text-card-foreground">
      <header className="flex items-center gap-3 p-4">
        <PlatformLogo platform={endpoint.platform as WebhookPlatform} size="xl" showLabel={false} />
        <div className="min-w-0 flex-1 leading-5">
          <h2 className="truncate text-[15px] font-semibold">{endpoint.name}</h2>
          <p className="truncate text-[13px] text-muted-foreground">
            {platformNames[endpoint.platform]}
            {endpoint.created_at && `, desde ${new Date(endpoint.created_at).toLocaleDateString("pt-BR")}`}
          </p>
        </div>
        <span className={cn("flex shrink-0 items-center gap-2 text-[13px] font-medium", status.color)}>
          <span aria-hidden className={cn("size-2 rounded-full", status.dot)} />
          {status.text}
        </span>
      </header>

      <div className="px-4 pb-4">
        <div className="flex h-11 items-center gap-2 rounded-lg border bg-muted/40 pl-3 pr-1.5">
          <span title={url} className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground">{url}</span>
          <Button size="sm" variant={endpoint.last_event_at ? "outline" : "default"} onClick={copy} className="shrink-0">
            {copied ? <RiCheckLine className="size-4" /> : <RiFileCopyLine className="size-4" />}
            {copied ? "Copiada" : "Copiar URL"}
          </Button>
        </div>
      </div>

      <dl className="grid flex-1 border-t text-sm sm:grid-cols-2 sm:divide-x max-sm:divide-y">
        <div className="min-w-0 px-4 py-3">
          <dt className="text-[13px] text-muted-foreground">Última entrega</dt>
          <dd className="mt-1 leading-5">
            {endpoint.last_event_at ? <>
              <span className="block break-words">{endpoint.last_event_result}</span>
              <span className="text-[13px] tabular-nums text-muted-foreground">{formatDate(endpoint.last_event_at)}</span>
            </> : "Nada recebido ainda"}
          </dd>
        </div>
        <div className="flex min-w-0 items-center justify-between gap-3 px-4 py-3">
          {endpoint.signature ? <>
            <div className="min-w-0 self-start">
              <dt className="text-[13px] text-muted-foreground">{secretName}</dt>
              <dd className={cn("mt-1 leading-5", SIGNATURE[endpoint.signature].className)}>{endpoint.signature === "ok" && endpoint.platform === "zedy" ? "Conferido" : SIGNATURE[endpoint.signature].text}</dd>
            </div>
            <Button size="sm" variant="outline" onClick={onEditSecret} className="shrink-0">
              {endpoint.signature !== "none" ? "Trocar" : endpoint.platform === "zedy" ? "Adicionar token" : "Adicionar chave"}
            </Button>
          </> : (
            <div className="self-start">
              <dt className="text-[13px] text-muted-foreground">Chave secreta</dt>
              <dd className="mt-1 leading-5">Não precisa</dd>
            </div>
          )}
        </div>
      </dl>

      <footer className="flex items-center justify-between border-t px-2 py-2">
        <Button variant="ghost" size="sm" onClick={onOpenGuide} className="text-muted-foreground hover:text-foreground">
          <RiBookOpenLine className="size-4" />
          Passo a passo
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label={`Excluir ${endpoint.name}`} title="Excluir webhook" onClick={onDelete}
          className="text-muted-foreground hover:text-destructive">
          <RiDeleteBinLine className="size-4" />
        </Button>
      </footer>
    </article>
  );
}
