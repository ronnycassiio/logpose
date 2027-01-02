import { RiFileCopyLine, RiCheckLine } from "@remixicon/react";
import { useState } from "react";
import { PlatformLogo } from "@/components/PlatformLogo";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { WEBHOOK_PLATFORMS, platformNames, type WebhookPlatform } from "@/utils/platforms";

/** Um passo simples, ou um passo com os eventos exatamente como aparecem no painel do checkout. */
type Step = string | { text: string; events: string[] };

const YAMPI_STEPS: Step[] = [
  'Crie o webhook da Yampi aqui e clique em "Copiar URL"',
  'No painel da Yampi, abra "Configurações" e, no fim da página, "Webhooks"',
  'Clique em "Novo webhook" e cole a URL',
  {
    text: "Marque estes 5 eventos e deixe os outros desmarcados",
    events: [
      "Pedido criado",
      "Pedido aprovado",
      "O status de um pedido foi atualizado",
      "O pagamento de uma transação foi negado",
      "Notificação de carrinho abandonado",
    ],
  },
  "Salve e copie a chave secreta do webhook",
  'Volte aqui e clique em "Adicionar chave" para colar',
  "Na primeira entrega, a chave aparece como Conferida",
];

const ZEDY_STEPS: Step[] = [
  'Crie o webhook da Zedy aqui e clique em "Copiar URL"',
  'No painel da loja na Zedy, abra "Configurações" e "Webhook" e cole a URL',
  {
    text: 'Clique em "Selecionar todos". Os 6 eventos são usados',
    events: [
      "Pedido criado", "Pedido pago", "Pedido recusado", "Pix gerado", "Boleto gerado", "Carrinho abandonado",
    ],
  },
  'Salve e copie o token dessa mesma tela de Webhook. O de "API Tokens" é outro e não entra aqui',
  'Volte aqui e clique em "Adicionar token" para colar',
  "Na primeira entrega, o token aparece como Conferido",
];

const KIWIFY_STEPS = [
  'Acesse o painel da Kiwify e clique em "Apps"',
  'Clique em "Webhooks"',
  'Clique em "Criar Webhook"',
  "Coloque um nome para o webhook",
  "Cole a URL criada aqui no campo de URL",
  'Deixe marcado "Todos que sou produtor" (já vem marcado)',
  'Em evento, clique em "Selecionar todos" para selecionar todos os eventos',
  "Salve o webhook",
];

const PAYT_STEPS = [
  'Acesse o painel da PayT e clique em "Ferramentas"',
  'Clique em "Postbacks"',
  'Clique em "Cadastrar" e coloque um nome',
  'Clique em "Selecionar produto" e marque "Todos os produtos"',
  'Em tipo, selecione "PayT V1"',
  "Cole a URL criada aqui no campo de URL",
  "Em eventos, selecione todos",
  'Clique em "Testar URL"',
  'Clique em "Salvar e Voltar"',
];

const STEPS: Record<Exclude<WebhookPlatform, "api">, Step[]> = {
  yampi: YAMPI_STEPS, zedy: ZEDY_STEPS, kiwify: KIWIFY_STEPS, payt: PAYT_STEPS,
};

const API_FIELDS = [
  { field: "external_id", type: "string", required: true,  desc: "ID único da transação no seu sistema" },
  { field: "status",      type: "string", required: true,  desc: '"approved" | "pending" | "refunded" | "chargeback" | "trial"' },
  { field: "amount",      type: "float",  required: true,  desc: "Valor em reais. Ex: 197.00" },
  { field: "product_external_id", type: "string", required: true, desc: "ID do produto no seu sistema" },
  { field: "product_name",        type: "string", required: true, desc: "Nome do produto (deve coincidir com o cadastrado)" },
  { field: "customer_email",      type: "string", required: true, desc: "E-mail do comprador" },
  { field: "customer_name",       type: "string", required: false, desc: "Nome completo do comprador" },
  { field: "customer_cpf",        type: "string", required: false, desc: "CPF apenas números" },
  { field: "customer_phone",      type: "string", required: false, desc: "Telefone com DDD" },
  { field: "utm_source",          type: "string", required: false, desc: 'Ex: "facebook"' },
  { field: "utm_medium",          type: "string", required: false, desc: 'Ex: "cpc"' },
  { field: "utm_campaign",        type: "string", required: false, desc: "Nome da campanha" },
  { field: "utm_content",         type: "string", required: false, desc: "Criativo / anúncio" },
  { field: "utm_term",            type: "string", required: false, desc: "Termo de busca" },
  { field: "src",                 type: "string", required: false, desc: "SRC personalizado" },
  { field: "checkout_url",        type: "string", required: false, desc: "URL do checkout da venda" },
  { field: "items",               type: "array",  required: false, desc: 'Produtos e quantidades: [{ "name": "...", "quantity": 2, "unit_price": 97.00 }]' },
  { field: "order_bumps",         type: "array",  required: false, desc: '[{ "name": "...", "amount": 27.00 }]' },
];

const EXAMPLE_PAYLOAD = `POST /api/webhook/api/{slug}/{token}
Content-Type: application/json

{
  "external_id": "ORD-001",
  "status": "approved",
  "amount": 197.00,
  "product_external_id": "PROD-001",
  "product_name": "Curso de Marketing",
  "customer_email": "joao@exemplo.com",
  "customer_name": "João da Silva",
  "utm_source": "facebook",
  "utm_campaign": "camp-principal"
}`;

function StepsList({ steps }: { steps: Step[] }) {
  return (
    <ol className="space-y-3">
      {steps.map((step, i) => (
        <li key={i} className="flex items-start gap-2 text-sm leading-relaxed">
          <span className="w-4 shrink-0 text-right tabular-nums text-muted-foreground">
            {i + 1}
          </span>
          {typeof step === "string" ? <span className="text-foreground/80">{step}</span> : (
            <div className="text-foreground/80">
              {step.text}
              <ul className="my-1 space-y-0.5">
                {step.events.map((event) => (
                  <li key={event} className="flex items-start gap-1.5 text-foreground">
                    <RiCheckLine className="mt-1 size-3.5 shrink-0 text-[var(--color-success)]" />
                    {event}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      onClick={copy}
      className="absolute top-2 right-2 flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium bg-muted hover:bg-muted/80 text-muted-foreground transition-colors"
    >
      {copied ? <RiCheckLine className="size-3 text-success" /> : <RiFileCopyLine className="size-3" />}
      {copied ? "Copiado" : "Copiar"}
    </button>
  );
}

function ApiSection() {
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <p className="text-xs font-semibold text-muted-foreground">Endereço</p>
        <code className="block text-xs bg-muted rounded px-2 py-1.5 font-mono text-foreground/80 break-all">
          POST /api/webhook/api/<span className="text-primary">{"{slug}/{token}"}</span>
        </code>
        <p className="text-xs text-muted-foreground">
          O <span className="font-semibold text-foreground/70">{"{slug}"}</span> é gerado automaticamente ao criar o webhook. Copie a URL completa no cartão dele.
        </p>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-muted-foreground">Campos do payload</p>
        <div className="rounded-md border border-border/60 overflow-hidden">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-muted/50 border-b border-border/60">
                <th className="text-left px-2 py-1.5 font-semibold text-muted-foreground">Campo</th>
                <th className="text-left px-2 py-1.5 font-semibold text-muted-foreground">Tipo</th>
                <th className="text-left px-2 py-1.5 font-semibold text-muted-foreground">Descrição</th>
              </tr>
            </thead>
            <tbody>
              {API_FIELDS.map((f, i) => (
                <tr key={f.field} className={i % 2 === 0 ? "bg-background" : "bg-muted/20"}>
                  <td className="px-2 py-1.5 font-mono text-foreground/80 whitespace-nowrap">
                    {f.field}
                    {f.required && <span className="ml-1 text-destructive">*</span>}
                  </td>
                  <td className="px-2 py-1.5 text-muted-foreground whitespace-nowrap">{f.type}</td>
                  <td className="px-2 py-1.5 text-muted-foreground leading-relaxed">{f.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground"><span className="text-destructive">*</span> Obrigatório</p>
      </div>

      <div className="space-y-1">
        <p className="text-xs font-semibold text-muted-foreground">Exemplo</p>
        <div className="relative">
          <pre className="text-xs bg-muted rounded px-2.5 py-2 font-mono text-foreground/80 overflow-x-auto leading-relaxed whitespace-pre-wrap pr-16">
            {EXAMPLE_PAYLOAD}
          </pre>
          <CopyButton text={EXAMPLE_PAYLOAD} />
        </div>
      </div>
    </div>
  );
}

export function IntegrationGuide({ initial, onClose }: { initial: WebhookPlatform; onClose: () => void }) {
  const [platform, setPlatform] = useState(initial);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-[560px]">
        <DialogHeader className="px-5 pb-4 pt-5">
          <DialogTitle>Passo a passo</DialogTitle>
          <DialogDescription>Escolha de onde vêm os pedidos</DialogDescription>
        </DialogHeader>
        <div role="group" aria-label="Plataforma" className="flex flex-wrap gap-1 border-b px-4 pb-3">
          {WEBHOOK_PLATFORMS.map((item) => (
            <button key={item} type="button" aria-pressed={platform === item} onClick={() => setPlatform(item)}
              className="flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-accent aria-pressed:text-accent-foreground">
              <PlatformLogo platform={item} size="sm" showLabel={false} />
              {platformNames[item]}
            </button>
          ))}
        </div>
        <div className="min-h-0 overflow-y-auto px-5 py-5">
          {platform === "api" ? <ApiSection /> : <StepsList steps={STEPS[platform]} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
