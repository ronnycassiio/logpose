import { PageHeader } from "@/components/PageHeader";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { RiMore2Fill } from "@remixicon/react";
import { toast } from "sonner";
import { ConfirmDeleteModal } from "@/components/ConfirmDeleteModal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ApiRequestError, apiRequest } from "@/services/api";
import type { FinancialSettings, MetaTax, ProductCostProfile, SaleFee } from "@/types/financialSettings";
import { fmtFull } from "@/utils/format";

const endpoint = "/financial-settings";
const scopes = { all: "Todas as contas", currency: "Por moeda", accounts: "Contas específicas" };
const methods = { all: "Todas", card: "Cartão de Crédito", pix: "Pix", boleto: "Boleto" };
const bases = { gross: "Valor de Faturamento", commission: "Valor da Comissão" };
const types = { percentage: "Porcentagem", fixed: "Valor fixo" };
const taxBases = { invoice: "Sobre a fatura da Meta (padrão no Brasil)", spend: "Direto sobre o gasto" };
/** 12,15% da fatura equivalem a 13,83% do gasto que a Meta mostra. */
const effectiveRate = (tax: MetaTax) => {
  const rate = Number(String(tax.rate).replace(",", ".")) / 100;
  return (tax.base === "invoice" ? rate / (1 - rate) : rate) * 100;
};
const recurrence = { none: "Não recorrente", monthly: "Mensal", yearly: "Anual" };
const periods = { next: "Editar somente os próximos pedidos", all: "Editar todos os pedidos" };
const initialTax: MetaTax = { scope: "all", currency: null, account_ids: [], rate: "12,15", base: "invoice" };
const initialFee: SaleFee = { name: "", basis: "gross", method: "all", type: "percentage", value: "", included_in_commission: false };
const percentage = (value: string | number) => Number(value).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 }) + "%";
const editable = (value: string | number) => String(value).replace(".", ",");

type Editor =
  | { kind: "taxes"; data: MetaTax }
  | { kind: "fees"; data: SaleFee }
  | { kind: "products"; data: ProductCostProfile; amount: string; apply: keyof typeof periods };

function Field({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return <div className="grid gap-1.5"><Label htmlFor={id}>{label}</Label>{children}</div>;
}

/** Campo numérico com a unidade (R$ ou %) sempre visível ao lado do valor. */
function UnitInput({ id, unit, value, onChange }: { id: string; unit: "R$" | "%"; value: string; onChange: (value: string) => void }) {
  const money = unit === "R$";
  return <div className="relative">
    <Input id={id} inputMode="decimal" required placeholder="0,00" value={value} aria-describedby={id + "-unit"}
      className={"tabular-nums " + (money ? "pl-10" : "pr-9")} onChange={event => onChange(event.target.value)} />
    <span id={id + "-unit"} className={"pointer-events-none absolute inset-y-0 flex items-center text-sm font-medium text-muted-foreground " + (money ? "left-3" : "right-3")}>{unit}</span>
  </div>;
}

function Choice<T extends string>({ id, label, value, options, onChange }: {
  id: string; label: string; value: T; options: Record<T, string>; onChange: (value: T) => void;
}) {
  return <Field id={id} label={label}>
    <Select value={value} onValueChange={key => onChange(key as T)}>
      <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
      <SelectContent>{Object.entries<string>(options).map(([key, text]) => <SelectItem key={key} value={key}>{text}</SelectItem>)}</SelectContent>
    </Select>
  </Field>;
}

function Panel({ title, action, onAdd, children }: { title: string; action?: string; onAdd?: () => void; children: ReactNode }) {
  return <Card className="gap-4 rounded-lg border-0 py-4 shadow-none ring-0">
    <CardHeader className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
      <CardTitle className="text-sm font-semibold">{title}</CardTitle>
      {action && <Button variant="outline" size="sm" onClick={onAdd}>{action}</Button>}
    </CardHeader>
    <CardContent className="space-y-3">{children}</CardContent>
  </Card>;
}

function Row({ name, details, edit, remove }: {
  name: string; details: readonly (readonly [string, string])[]; edit: () => void; remove: () => void;
}) {
  return <li className="flex items-start justify-between gap-3 rounded-md border px-4 py-3.5">
    <div className="min-w-0 space-y-1 text-sm">
      <p className="mb-1.5 break-words font-semibold">{name}</p>
      {details.map(([label, value]) => <p key={label} className="break-words text-card-foreground/80">{label}: {value}</p>)}
    </div>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon-sm" variant="ghost" className="-mr-2 shrink-0 text-muted-foreground" aria-label={"Opções de " + name}>
          <RiMore2Fill className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={edit}>Editar</DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={remove}>Excluir</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  </li>;
}

function decimal(input: string) {
  const typed = input.replace(/R\$|%|\s/g, "");
  const value = typed.includes(",") ? typed.replace(/\./g, "").replace(",", ".") : typed;
  if (!/^\d+(?:\.\d+)?$/.test(value)) throw new Error("Informe um valor numérico, como 5 ou 5,25.");
  return value;
}

export default function FeesPage() {
  const [settings, setSettings] = useState<FinancialSettings>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [editor, setEditor] = useState<Editor>();
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState<{ kind: "taxes" | "fees"; id: number; name: string }>();

  async function reload() {
    try {
      setSettings(await apiRequest<FinancialSettings>(endpoint));
      setLoadFailed(false);
    } catch (error) {
      setForbidden(error instanceof ApiRequestError && error.status === 403);
      setLoadFailed(true);
    }
  }
  useEffect(() => { void reload(); }, []);

  function open(next: Editor) {
    setError("");
    setConfirmDelete(false);
    setEditor(next);
  }

  const editableRule = editor?.kind === "taxes" || editor?.kind === "fees" ? editor : undefined;
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!editor || busy) return;
    setError("");
    setBusy(true);
    try {
      if (editor.kind === "products") {
        const { source_name, display_name, recurrence } = editor.data;
        if (!display_name.trim()) throw new Error("Informe o nome do produto.");
        await apiRequest(endpoint + "/products", { method: "PUT", body: {
          source_name, display_name, recurrence, amount: decimal(editor.amount), apply: editor.apply,
        } });
      } else {
        const rule = editor.data;
        const body = editor.kind === "taxes" ? { ...editor.data, rate: decimal(editor.data.rate) } :
          { ...editor.data, value: decimal(editor.data.value) };
        await apiRequest(endpoint + "/" + editor.kind + (rule.id ? "/" + rule.id : ""), {
          method: rule.id ? "PUT" : "POST", body,
        });
      }
      setEditor(undefined);
      await reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!editor || busy || (editor.kind === "products" ? editor.data.amount <= 0 : !editor.data.id)) return;
    if (!confirmDelete) { setConfirmDelete(true); return; }
    setBusy(true);
    setError("");
    try {
      if (editor.kind === "products") {
        const { source_name, display_name, recurrence } = editor.data;
        await apiRequest(endpoint + "/products", { method: "PUT", body: {
          source_name, display_name, recurrence, amount: "0", apply: editor.apply,
        } });
      } else {
        await apiRequest(endpoint + "/" + editor.kind + "/" + editor.data.id, { method: "DELETE" });
      }
      setEditor(undefined);
      await reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível excluir.");
    } finally {
      setBusy(false);
    }
  }

  async function removeFromList() {
    if (!deleting || busy) return;
    setBusy(true);
    try {
      await apiRequest(endpoint + "/" + deleting.kind + "/" + deleting.id, { method: "DELETE" });
      await reload();
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Não foi possível excluir.");
    } finally {
      setBusy(false);
      setDeleting(undefined);
    }
  }

  if (forbidden) return <p className="p-5 text-sm">Acesso restrito ao proprietário e a administradores.</p>;
  const products = (settings?.products ?? []).filter(product =>
    [product.display_name, product.source_name].some(name => name.toLocaleLowerCase("pt-BR").includes(search.trim().toLocaleLowerCase("pt-BR"))));
  const title = editor?.kind === "products" ? "Editar custo do produto" :
    editor?.kind === "taxes" ? "Imposto sobre anúncios da Meta" : editableRule?.data.id ? "Editar taxa" : "Adicionar taxa";
  const removingCost = confirmDelete && editor?.kind === "products";
  const canRemove = editor?.kind === "products" ? editor.data.amount > 0 : Boolean(editableRule?.data.id);

  return <div className="flex min-w-0 flex-col gap-3 px-4 py-5 sm:px-5 xl:px-6">
    <PageHeader title="Taxas" />
    {loadFailed ? <div role="alert" className="flex items-center gap-3 text-sm">
      Não foi possível carregar as configurações. <Button size="sm" variant="outline" onClick={reload}>Tentar novamente</Button>
    </div> : !settings ? <p role="status" className="text-sm text-muted-foreground">Carregando configurações…</p> : null}
    {settings && <div className="grid items-start gap-3 xl:grid-cols-2">
      <div className="grid gap-4">
        <Panel title="Imposto sobre anúncios" action="Adicionar imposto Meta" onAdd={() => open({ kind: "taxes", data: initialTax })}>
          {settings.taxes.length === 0 && <p className="text-sm text-muted-foreground">Nenhum imposto Meta cadastrado.</p>}
          <ul className="space-y-2">
            {settings.taxes.map(tax => {
              const accountNames = tax.account_ids.map(id => settings.accounts.find(a => a.id === id)?.label ?? "Conta #" + id);
              return <Row key={tax.id} name="Imposto Meta" details={[
                ["Taxa", percentage(tax.rate)],
                tax.scope === "currency" ? ["Moeda", "Real brasileiro (BRL)"] :
                  ["Contas", tax.scope === "accounts" ? accountNames.join(", ") : "Todas"],
                ["Regra", tax.base === "invoice" ? "Valor da fatura da Meta" : "Valor gasto em anúncios"],
                ...(tax.base === "invoice" ? [["Custo sobre o gasto", effectiveRate(tax).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + "%"] as const] : []),
              ]} edit={() => open({ kind: "taxes", data: { ...tax, rate: editable(tax.rate) } })}
                remove={() => setDeleting({ kind: "taxes", id: tax.id!, name: "Imposto Meta" })} />;
            })}
          </ul>
        </Panel>
        <Panel title="Taxas por venda" action="Adicionar taxa" onAdd={() => open({ kind: "fees", data: initialFee })}>
          {settings.fees.length ? <ul className="space-y-2">{settings.fees.map(fee => <Row key={fee.id} name={fee.name}
            details={[
              ["Taxa", fee.type === "fixed" ? fmtFull(Number(fee.value)) : percentage(fee.value)],
              ["Forma de Pagamento", methods[fee.method]],
              ...(fee.type === "percentage" ? [["Regra", bases[fee.basis]] as const] : []),
              ...(fee.included_in_commission ? [["Já cobrada pelo checkout", "Sim"] as const] : []),
            ]}
            edit={() => open({ kind: "fees", data: { ...fee, value: editable(fee.value) } })}
            remove={() => setDeleting({ kind: "fees", id: fee.id!, name: fee.name })} />)}</ul> :
            <p className="text-sm text-muted-foreground">Nenhuma taxa por venda cadastrada.</p>}
        </Panel>
      </div>
      <Card className="gap-0 overflow-hidden rounded-lg border-0 py-0 shadow-none ring-0">
        <CardHeader className="gap-3 px-4 py-4 sm:px-5">
          <CardTitle className="text-sm font-semibold">Custos de produto</CardTitle>
          <Input type="search" value={search} onChange={e => setSearch(e.target.value)}
            aria-label="Buscar produto" placeholder="Buscar produto" />
        </CardHeader>
        <div className="flex justify-between gap-2 border-y bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground sm:px-5">
          <span>Produto</span><span className="pr-14">Custo por unidade</span>
        </div>
        {products.length ? <ul className="max-h-[34rem] divide-y divide-border overflow-y-auto overscroll-contain">
          {products.map(product => <li key={product.source_name} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 px-4 py-3 hover:bg-muted/30 sm:gap-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="min-w-0">
                <p className="break-words text-sm font-medium">{product.display_name}</p>
                <p className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                  <span>{product.sales.toLocaleString("pt-BR")} {product.sales === 1 ? "pedido" : "pedidos"}</span>
                  {product.recurrence !== "none" && <span>{recurrence[product.recurrence]}</span>}
                </p>
              </div>
            </div>
            <span className={"whitespace-nowrap text-sm font-medium tabular-nums " + (product.amount === 0 ? "text-muted-foreground" : "text-card-foreground")}>
              {fmtFull(product.amount)}
            </span>
            <Button variant="ghost" size="sm" className="shrink-0 text-primary" aria-label={"Editar " + product.display_name}
              onClick={() => open({ kind: "products", data: product, amount: product.amount ? editable(product.amount.toFixed(2)) : "", apply: product.amount ? "next" : "all" })}>Editar</Button>
          </li>)}
        </ul> : <p className="px-4 py-6 text-sm text-muted-foreground sm:px-5">{search ? "Nenhum produto encontrado." : "Os produtos aparecem após a primeira venda aprovada."}</p>}
      </Card>
    </div>}
    <ConfirmDeleteModal open={Boolean(deleting)} onOpenChange={next => { if (!next && !busy) setDeleting(undefined); }}
      onConfirm={() => void removeFromList()} isLoading={busy} title={"Excluir " + (deleting?.name ?? "taxa") + "?"}
      description="Ela deixa de ser descontada no cálculo do lucro. Esta ação não pode ser desfeita." />
    <Sheet open={Boolean(editor)} onOpenChange={next => { if (!next && !busy) setEditor(undefined); }}>
      <SheetContent side="right" overlayClassName="bg-black/20 supports-backdrop-filter:backdrop-blur-none"
        className="gap-0 bg-card text-card-foreground data-[side=right]:w-full data-[side=right]:sm:max-w-[29rem] data-[side=right]:data-open:slide-in-from-right-full data-[side=right]:data-closed:slide-out-to-right-full">
        <SheetHeader className="shrink-0 gap-2 border-b px-5 py-5 pr-12">
          <SheetTitle className="text-base font-semibold">{title}</SheetTitle>
          <SheetDescription>{editor?.kind === "products" ? editor.data.source_name :
            editor?.kind === "taxes" ? "A Meta mostra o gasto sem imposto e cobra o imposto na fatura. A regra de uma conta específica tem prioridade." :
            "A taxa é aplicada às vendas aprovadas."}</SheetDescription>
        </SheetHeader>
        {editor && <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}>
          <div className="grid content-start gap-4 overflow-y-auto px-5 py-5">
          {editor.kind === "taxes" && <>
            <Choice id="tax-scope" label="Filtro de contas" value={editor.data.scope} options={scopes}
              onChange={scope => setEditor({ ...editor, data: { ...editor.data, scope, currency: scope === "currency" ? "BRL" : null } })} />
            {editor.data.scope === "currency" && <Field id="tax-currency" label="Moeda"><Input id="tax-currency" value="Real brasileiro (BRL)" readOnly /></Field>}
            {editor.data.scope === "accounts" && <fieldset className="max-h-40 space-y-2 overflow-auto rounded-md border p-2">
              <legend className="px-1 text-xs">Contas de anúncios</legend>
              {settings?.accounts.length ? settings.accounts.map(account => <label key={account.id} className="flex gap-2 text-sm">
                <input type="checkbox" checked={editor.data.account_ids.includes(account.id)} onChange={e => {
                  const account_ids = e.target.checked ? [...editor.data.account_ids, account.id] : editor.data.account_ids.filter(id => id !== account.id);
                  setEditor({ ...editor, data: { ...editor.data, account_ids } });
                }} />{account.label}
              </label>) : <p className="text-sm text-muted-foreground">Nenhuma conta cadastrada.</p>}
            </fieldset>}
            <Field id="tax-rate" label="Alíquota"><UnitInput id="tax-rate" unit="%" value={editor.data.rate}
              onChange={rate => setEditor({ ...editor, data: { ...editor.data, rate } })} /></Field>
            <Choice id="tax-base" label="Regra de cálculo" value={editor.data.base} options={taxBases}
              onChange={base => setEditor({ ...editor, data: { ...editor.data, base } })} />
            {effectiveRate(editor.data) > 0 && effectiveRate(editor.data) < 1000 && <p className="text-sm text-muted-foreground">
              A cada R$ 1.000,00 em anúncios, são descontados {fmtFull(effectiveRate(editor.data) * 10)} de imposto.
            </p>}
          </>}
          {editor.kind === "fees" && <>
            <Field id="fee-name" label="Nome"><Input id="fee-name" maxLength={120} required value={editor.data.name}
              onChange={e => setEditor({ ...editor, data: { ...editor.data, name: e.target.value } })} /></Field>
            {editor.data.type === "percentage" && <Choice id="fee-basis" label="Regra de cálculo" value={editor.data.basis} options={bases}
              onChange={basis => setEditor({ ...editor, data: { ...editor.data, basis } })} />}
            <Choice id="fee-method" label="Forma de pagamento" value={editor.data.method} options={methods}
              onChange={method => setEditor({ ...editor, data: { ...editor.data, method } })} />
            <Choice id="fee-type" label="Tipo de taxa" value={editor.data.type} options={types}
              onChange={type => setEditor({ ...editor, data: { ...editor.data, type } })} />
            <Field id="fee-value" label="Taxa por venda">
              <UnitInput id="fee-value" unit={editor.data.type === "fixed" ? "R$" : "%"} value={editor.data.value}
                onChange={value => setEditor({ ...editor, data: { ...editor.data, value } })} />
            </Field>
            <div className="flex items-start justify-between gap-3 rounded-md border p-3">
              <div className="space-y-1">
                <Label htmlFor="already-discounted">O checkout já cobrou esta taxa?</Label>
                <p id="fee-repasse-hint" className="text-xs leading-relaxed text-muted-foreground">Ative se essa taxa já saiu do valor que você recebeu. Assim, o GPTracking evita descontá-la duas vezes.</p>
              </div>
              <Switch id="already-discounted" aria-describedby="fee-repasse-hint" checked={editor.data.included_in_commission}
                onCheckedChange={included_in_commission => setEditor({ ...editor, data: { ...editor.data, included_in_commission } })} />
            </div>
          </>}
          {editor.kind === "products" && <>
            <p className="text-sm text-muted-foreground">O custo é multiplicado pela quantidade comprada em cada pedido.</p>
            <Field id="product-name" label="Nome"><Input id="product-name" maxLength={255} required value={editor.data.display_name}
              onChange={e => setEditor({ ...editor, data: { ...editor.data, display_name: e.target.value } })} /></Field>
            <Choice id="product-recurrence" label="Recorrência" value={editor.data.recurrence} options={recurrence}
              onChange={value => setEditor({ ...editor, data: { ...editor.data, recurrence: value } })} />
            <Field id="product-cost" label="Custo por unidade"><UnitInput id="product-cost" unit="R$" value={editor.amount}
              onChange={amount => setEditor({ ...editor, amount })} /></Field>
            <Choice id="product-apply" label="Alteração de custo" value={editor.apply} options={periods}
              onChange={apply => { setConfirmDelete(false); setEditor({ ...editor, apply }); }} />
            {editor.apply === "all" && <p className="text-xs text-muted-foreground">O novo custo também será aplicado aos pedidos já registrados deste produto.</p>}
          </>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {removingCost && <p role="status" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
            {editor.apply === "all" ? "O custo ficará em R$ 0,00 também nos pedidos anteriores." :
              "O custo ficará em R$ 0,00 nos próximos pedidos. O custo histórico será preservado."}
          </p>}
          </div>
          <SheetFooter className="shrink-0 flex-row flex-wrap items-center justify-end gap-2 border-t px-5 py-4">
            {canRemove && <Button type="button" className="mr-auto" variant={confirmDelete ? "destructive" : "outline"} disabled={busy} onClick={remove}>
              {editor.kind === "products" ? confirmDelete ? "Confirmar remoção" : "Remover custo" : confirmDelete ? "Confirmar exclusão" : "Excluir"}
            </Button>}
            <Button type="submit" disabled={busy || removingCost}>{busy ? "Salvando…" : "Salvar"}</Button>
          </SheetFooter>
        </form>}
      </SheetContent>
    </Sheet>
  </div>;
}
