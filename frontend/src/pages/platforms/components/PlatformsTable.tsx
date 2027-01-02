import { Panel } from "@/components/Panel";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RiFileCopyLine, RiDeleteBinLine } from "@remixicon/react";
import { useState } from "react";
import { rotateWebhook } from "@/services/integrations";
import { toast } from "sonner";
import type { WebhookEndpointAPI } from "@/services/integrations";
import { PlatformLogo } from "@/components/PlatformLogo";
import type { WebhookPlatform } from "@/utils/platforms";

interface PlatformsTableProps {
  endpoints: WebhookEndpointAPI[];
  isLoading: boolean;
  onDelete: (endpoint: WebhookEndpointAPI) => void;
  onEditSecret: (endpoint: WebhookEndpointAPI) => void;
}

const SIGNATURE = {
  waiting: { text: "Aguardando entrega", className: "text-muted-foreground" },
  ok: { text: "Conferida", className: "text-[var(--color-success)]" },
  mismatch: { text: "Não confere", className: "text-destructive" },
};

function TableSkeleton() {
  return (
    <Card className="premium-table">
      <CardContent className="p-0">
        <div className="p-4 space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function buildWebhookUrl(endpoint: WebhookEndpointAPI): string {
  return `/api/webhook/${endpoint.platform}/${endpoint.slug}`;
}

export function PlatformsTable({ endpoints, isLoading, onDelete, onEditSecret }: PlatformsTableProps) {
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [rotated, setRotated] = useState<Record<number, string>>({});

  const handleCopy = async (endpoint: WebhookEndpointAPI) => {
    const token = rotated[endpoint.id] ?? endpoint.delivery_token;
    try {
      if (!token) {
        const renewed = await rotateWebhook(endpoint.id);
        if (!renewed.delivery_token) throw new Error("Credencial indisponível");
        setRotated((previous) => ({ ...previous, [endpoint.id]: renewed.delivery_token! }));
        toast.success("Nova URL criada. Atualize o endereço no seu provedor.");
        return;
      }
      await navigator.clipboard.writeText(`${window.location.origin}${buildWebhookUrl(endpoint)}/${token}`);
      setCopiedId(endpoint.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.error("Não foi possível preparar a URL do webhook.");
    }
  };

  if (isLoading) return <TableSkeleton />;

  if (endpoints.length === 0) {
    return (
      <Panel title="Nenhum checkout conectado">
        <ol className="list-decimal space-y-2 border-t py-4 pl-9 pr-4 text-sm marker:text-muted-foreground">
          <li>Clique em Novo endpoint e escolha o checkout</li>
          <li>Copie a URL que aparece aqui</li>
          <li>Cole nos webhooks do checkout. O botão de ajuda mostra o caminho em cada um</li>
          <li>Copie a chave secreta que o checkout gerar e adicione aqui</li>
        </ol>
      </Panel>
    );
  }

  const platformBadge = (platform: string) => {
    return (
      <PlatformLogo platform={platform as WebhookPlatform} size="sm" />
    );
  };

  return (
    <Card className="premium-table">
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Plataforma</TableHead>
                <TableHead>URL do webhook</TableHead>
                <TableHead>Chave secreta</TableHead>
                <TableHead>Última entrega</TableHead>
                <TableHead className="text-center">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {endpoints.map((ep) => {
                const webhookUrl = buildWebhookUrl(ep);
                return (
                  <TableRow key={ep.id}>
                    <TableCell>
                      <p className="font-medium">{ep.name}</p>
                      {ep.created_at && (
                        <p className="text-xs tabular-nums text-muted-foreground">
                          Criado em {new Date(ep.created_at).toLocaleDateString("pt-BR")}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>{platformBadge(ep.platform)}</TableCell>
                    <TableCell>
                      <code className="block max-w-[300px] truncate font-mono text-muted-foreground bg-muted/50 px-2 py-1 rounded text-xs">
                        {window.location.origin}{webhookUrl}
                      </code>
                    </TableCell>
                    <TableCell className="text-xs">
                      {!ep.signature ? <span className="text-muted-foreground">Não usa</span> : ep.signature === "none" ? (
                        <Button variant="outline" size="sm" onClick={() => onEditSecret(ep)}>Adicionar</Button>
                      ) : (
                        <div>
                          <p className={SIGNATURE[ep.signature].className}>{SIGNATURE[ep.signature].text}</p>
                          <button
                            type="button"
                            onClick={() => onEditSecret(ep)}
                            className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                          >
                            Trocar
                          </button>
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">
                      {ep.last_event_at ? <>
                        <p>{ep.last_event_result}</p>
                        <p className="tabular-nums text-muted-foreground">
                          {new Date(ep.last_event_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </> : <span className="text-muted-foreground">Nada recebido ainda</span>}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => handleCopy(ep)}
                          aria-label="Copiar URL completa"
                          title="Copiar URL completa"
                        >
                          <RiFileCopyLine className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => onDelete(ep)}
                          aria-label="Excluir endpoint"
                          title="Excluir endpoint"
                        >
                          <RiDeleteBinLine className="size-4" />
                        </Button>
                      </div>
                      {copiedId === ep.id && (
                        <p className="text-xs text-[var(--color-success)] text-center mt-0.5">
                          Copiado!
                        </p>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
