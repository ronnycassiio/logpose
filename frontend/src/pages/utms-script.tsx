import { useState, type ReactNode } from "react";
import { RiArrowDownSLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { apiRequest } from "@/services/api";
import type { JourneySummary } from "@/types/journey";
import { utmScriptTag } from "@/utils/utm";

const when = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Script próprio de UTMs e o que ele registrou nas páginas de vendas. */
export function UtmScriptSection({ copy, left, right }: { copy: (text: string) => void; left: ReactNode; right: ReactNode }) {
  const [openVisitor, setOpenVisitor] = useState<string>();
  const { data, error, isLoading, reload } = useCachedQuery<JourneySummary>({
    cachePrefix: "journeys",
    queryFn: () => apiRequest<JourneySummary>("/jornada"),
    autoRefreshMs: 60_000,
  });
  const tag = utmScriptTag(window.location.origin);

  return <div className="grid items-start gap-3 xl:grid-cols-2">
    <div className="flex min-w-0 flex-col gap-3">
    <Card>
      <CardHeader>
        <CardTitle>Script de UTMs</CardTitle>
        {data && <CardAction>
          <span className="text-xs text-muted-foreground">{data.last_event_at ? "Último registro: " + when(data.last_event_at) : "Aguardando primeiro acesso"}</span>
        </CardAction>}
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">Cole este código antes de <code>&lt;/head&gt;</code> em todas as páginas de vendas. Ele lê as UTMs do link do anúncio, guarda por 7 dias e leva até o checkout, para o pedido chegar com a campanha certa. Quem chega sem UTM vai como orgânico.</p>
        <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-md bg-muted px-3 py-3 font-mono text-[13px] leading-5">{tag}</pre>
        <Button type="button" onClick={() => copy(tag)}>Copiar script</Button>
        <p className="text-xs leading-relaxed text-muted-foreground">
          O checkout é reconhecido pelo endereço do link. Se o seu não for, adicione <code>data-gptracking="checkout"</code> ao link do botão.
          O script não registra nome, e-mail, telefone nem IP.
        </p>
      </CardContent>
    </Card>
    {left}
    </div>
    <div className="flex min-w-0 flex-col gap-3">
    <Card>
      <CardHeader>
        <CardTitle>Jornada dos visitantes</CardTitle>
        {data && <p className="text-xs text-muted-foreground">
          Últimos {data.days} dias: {data.visitors.toLocaleString("pt-BR")} {data.visitors === 1 ? "visitante" : "visitantes"}, {data.checkouts.toLocaleString("pt-BR")} {data.checkouts === 1 ? "foi" : "foram"} ao checkout
        </p>}
      </CardHeader>
      <CardContent>
        {error ? <div role="alert" className="flex items-center gap-3 text-sm">
          Não foi possível carregar a jornada. <Button size="sm" variant="outline" onClick={() => void reload()}>Tentar novamente</Button>
        </div> : isLoading && !data ? <p role="status" className="text-sm text-muted-foreground">Carregando jornada…</p>
          : !data?.journeys.length ? <p className="text-sm text-muted-foreground">Os acessos aparecem aqui depois que o script estiver na página de vendas.</p>
          : <ul className="-mx-4 -mb-4 max-h-[30rem] divide-y divide-border/60 overflow-y-auto overscroll-contain border-t">
            {data.journeys.map(journey => {
              const open = openVisitor === journey.visitor;
              return <li key={journey.visitor}>
                <button type="button" aria-expanded={open} onClick={() => setOpenVisitor(open ? undefined : journey.visitor)}
                  className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left">
                  <span className="min-w-0 space-y-0.5">
                    <span className="block break-words text-sm font-medium">{journey.campaign ?? "Sem campanha"}</span>
                    <span className="block text-xs text-muted-foreground">Origem: {journey.source ?? "Direto"}, {when(journey.last_at)}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {journey.reached_checkout && <span className="text-xs text-[var(--color-success)]">Foi ao checkout</span>}
                    <RiArrowDownSLine className={"size-4 text-muted-foreground transition-transform " + (open ? "rotate-180" : "")} />
                  </span>
                </button>
                {open && <div className="space-y-2 px-4 pb-3 text-[13px]">
                  {journey.adset && <p className="break-words">Conjunto: {journey.adset}</p>}
                  {journey.ad && <p className="break-words">Anúncio: {journey.ad}</p>}
                  <ol className="space-y-1.5">
                    {journey.steps.map((step, index) => <li key={index} className="flex gap-3">
                      <span className="shrink-0 tabular-nums text-muted-foreground">{when(step.at)}</span>
                      <span className="min-w-0 break-all">{step.step === "checkout" ? "Foi ao checkout: " : "Abriu a página: "}{step.page}</span>
                    </li>)}
                  </ol>
                </div>}
              </li>;
            })}
          </ul>}
      </CardContent>
    </Card>
    {right}
    </div>
  </div>;
}
