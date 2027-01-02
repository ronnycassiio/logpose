import { useEffect, useState, type ReactNode } from "react";
import { RiCheckLine, RiFileCopyLine } from "@remixicon/react";
import { toast } from "sonner";
import { ConfirmDeleteModal } from "@/components/ConfirmDeleteModal";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { disconnectClaude, fetchClaudeConnections, type ClaudeConnection } from "@/services/claude";

const steps: ReactNode[] = [
  "Copie o endereço acima.",
  <>No Claude, abra <a href="https://claude.ai/customize/connectors" target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4">Conectores</a>.</>,
  "Clique em Adicionar conector personalizado, dê o nome GPTracking e cole o endereço.",
  "Clique em Conectar. O Claude abre uma tela da GPTracking para você escolher o que ele pode fazer.",
];

const examples = [
  "Quais campanhas deram prejuízo nos últimos 7 dias?",
  "Quanto sobrou de lucro ontem depois de taxas e imposto?",
  "Por que as vendas da CA1 não estão aparecendo?",
  "Pause as campanhas com ROAS abaixo de 1 hoje.",
  "Cadastre o custo de R$ 24,90 para o produto X.",
];

const when = (value: string) => new Date(value).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export default function ClaudePage() {
  const [url, setUrl] = useState("");
  const [connections, setConnections] = useState<ClaudeConnection[] | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [removing, setRemoving] = useState<ClaudeConnection | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchClaudeConnections()
      .then((data) => { setUrl(data.url); setConnections(data.connections); })
      .catch((err) => setError(err instanceof Error ? err.message : "Não foi possível carregar as conexões."));
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Não foi possível copiar. Selecione o endereço e copie.");
    }
  };

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await disconnectClaude(removing.id);
      setConnections((rows) => rows?.filter((row) => row.id !== removing.id) ?? null);
      setRemoving(null);
      toast.success("Claude desconectado");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível desconectar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-3 px-4 py-5 sm:px-5 xl:px-6">
      <PageHeader title="Claude" description="Converse com o Claude sobre seus números e, se você permitir, altere campanhas, taxas e custos por lá." />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      <div className="grid items-start gap-3 lg:grid-cols-[3fr_2fr]">
        <section className="rounded-lg bg-card p-4">
          <h2 className="text-sm font-semibold">Conectar</h2>
          <label htmlFor="mcp-url" className="mt-4 block text-sm text-muted-foreground">Endereço do conector</label>
          <div className="mt-1.5 flex gap-2">
            <Input id="mcp-url" readOnly value={url} onFocus={(event) => event.target.select()} className="h-10" />
            <Button onClick={copy} disabled={!url} className="h-10 shrink-0">
              {copied ? <RiCheckLine aria-hidden className="size-4" /> : <RiFileCopyLine aria-hidden className="size-4" />}
              {copied ? "Copiado" : "Copiar"}
            </Button>
          </div>
          <ol className="mt-5 list-decimal space-y-2 pl-5 text-sm leading-relaxed marker:text-muted-foreground">
            {steps.map((step, index) => <li key={index} className="pl-1">{step}</li>)}
          </ol>
          <p className="mt-5 text-sm text-muted-foreground">O Claude nunca recebe sua senha, as chaves da Meta nem nome, e-mail, CPF ou telefone dos clientes.</p>
        </section>

        <section className="self-stretch rounded-lg bg-card p-4">
          <h2 className="text-sm font-semibold">O que dá para pedir</h2>
          <ul className="mt-3 divide-y text-sm">
            {examples.map((example) => <li key={example} className="py-2.5">{example}</li>)}
          </ul>
        </section>
      </div>

      <section className="rounded-lg bg-card p-4">
        <h2 className="text-sm font-semibold">Conexões ativas</h2>
        {!connections && !error && <Skeleton className="mt-3 h-16 w-full" />}
        {connections?.length === 0 && <p className="mt-2 text-sm text-muted-foreground">Nenhum Claude conectado ainda.</p>}
        {!!connections?.length && (
          <ul className="mt-1 divide-y">
            {connections.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3 last:pb-0">
                <div>
                  <p className="text-sm font-medium">{row.client_name}, autorizado por {row.user}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {row.can_write ? "Consulta e altera" : "Só consulta"}. {row.last_used_at ? `Último uso em ${when(row.last_used_at)}` : `Conectado em ${when(row.created_at)}, ainda sem uso`}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => setRemoving(row)}>Desconectar</Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDeleteModal open={!!removing} isLoading={busy} onOpenChange={(open) => !open && setRemoving(null)} confirmLabel="Desconectar" onConfirm={remove}
        title="Desconectar o Claude?" description="Ele perde o acesso na hora. Para usar de novo, conecte outra vez." />
    </div>
  );
}
