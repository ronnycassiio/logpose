import { Page, PageHeader } from "@/components/PageHeader";
import { Panel, PanelSearch } from "@/components/Panel";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { RiAddLine, RiMore2Fill } from "@remixicon/react";
import { toast } from "sonner";
import { ConfirmDeleteModal } from "@/components/ConfirmDeleteModal";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ApiRequestError, apiRequest } from "@/services/api";
import { cn } from "@/lib/utils";
import type { FinancialSettings, MetaTax, ProductCostProfile, SaleFee } from "@/types/financialSettings";
import { fmtFull } from "@/utils/format";

const endpoint = "/financial-settings";
const scopes = { all: "Todas as contas", currency: "Só em reais", accounts: "Escolher contas" };
const methods = { all: "Todas", card: "Cartão", pix: "Pix", boleto: "Boleto" };
const bases = { gross: "Faturamento", commission: "Comissão" };
const types = { percentage: "%", fixed: "R$" };
const taxBases = { invoice: "Fatura da Meta", spend: "Gasto em anúncios" };
/** 12,15% da fatura equivalem a 13,83% do gasto que a Meta mostra. */
const effectiveRate = (tax: MetaTax) => {
  const rate = Number(String(tax.rate).replace(",", ".")) / 100;
  return (tax.base === "invoice" ? rate / (1 - rate) : rate) * 100;
};
const recurrence = { none: "Não recorrente", monthly: "Mensal", yearly: "Anual" };
const periods = { next: "Próximos pedidos", all: "Todos os pedidos" };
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
    <span id={id + "-unit"} className={"pointer-events-none absolute inset-y-0 flex items-center text-sm text-muted-foreground " + (money ? "left-3" : "right-3")}>{unit}</span>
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

/** Escolha curta com todas as opções à vista. */
function Segmented<T extends string>({ label, value, options, onChange, hideLabel }: {
  label: string; value: T; options: Record<T, string>; onChange: (value: T) => void; hideLabel?: boolean;
}) {
  const control = <div role="group" aria-label={label} className="flex h-8 rounded-lg bg-secondary p-0.5">
    {(Object.entries(options) as [T, string][]).map(([key, text]) => (
      <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}
        className="min-w-9 flex-1 whitespace-nowrap rounded-md px-2.5 text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-card aria-pressed:font-medium aria-pressed:text-foreground aria-pressed:shadow-xs dark:aria-pressed:bg-accent">
        {text}
      </button>
    ))}
  </div>;
  return hideLabel ? control : <div className="grid gap-1.5"><span className="text-xs font-medium leading-none">{label}</span>{control}</div>;
}

const AddButton = ({ label, onClick }: { label: string; onClick: () => void }) =>
  <Button variant="outline" size="sm" onClick={onClick}><RiAddLine />{label}</Button>;

const Empty = ({ children }: { children: ReactNode }) => <p className="border-t px-4 py-6 text-center text-xs text-muted-foreground">{children}</p>;

/** Uma regra por linha: o que é, sobre o que incide e quanto. */
function Rule({ name, detail, value, edit, remove }: { name: string; detail: string; value: string; edit: () => void; remove: () => void }) {
  return <li className="flex items-center gap-3 py-2 pl-4 pr-2">
    <div className="min-w-0 flex-1">
      <p className="truncate text-sm font-medium">{name}</p>
      <p className="truncate text-xs text-muted-foreground">{detail}</p>
    </div>
    <span className="shrink-0 text-sm font-medium tabular-nums">{value}</span>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon-sm" variant="ghost" className="shrink-0 text-muted-foreground" aria-label={"Opções de " + name}>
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
  const title = editor?.kind === "products" ? "Custo do produto" :
    editor?.kind === "taxes" ? "Imposto sobre anúncios" : editableRule?.data.id ? "Editar taxa" : "Nova taxa";
  const removingCost = confirmDelete && editor?.kind === "products";
  const canRemove = editor?.kind === "products" ? editor.data.amount > 0 : Boolean(editableRule?.data.id);

  return <Page>
    <PageHeader title="Taxas" />
    {loadFailed ? <div role="alert" className="flex items-center gap-3 text-sm">
      Não foi possível carregar as configurações. <Button size="sm" variant="outline" onClick={reload}>Tentar novamente</Button>
    </div> : !settings ? <p role="status" className="text-sm text-muted-foreground">Carregando</p> : null}
    {settings && <div className="grid items-start gap-3 lg:grid-cols-2">
      <div className="grid gap-3">
        <Panel title="Taxas por venda" meta={settings.fees.length ? String(settings.fees.length) : undefined}
          actions={<AddButton label="Taxa" onClick={() => open({ kind: "fees", data: initialFee })} />}>
          {settings.fees.length ? <ul className="divide-y border-t">{settings.fees.map(fee => <Rule key={fee.id} name={fee.name}
            detail={[
              fee.method === "all" ? "Todos os pagamentos" : methods[fee.method],
              fee.included_in_commission ? "já cobrada pelo checkout" : fee.type === "percentage" && fee.basis === "commission" ? "sobre a comissão" : "",
            ].filter(Boolean).join(", ")}
            value={fee.type === "fixed" ? fmtFull(Number(fee.value)) : percentage(fee.value)}
            edit={() => open({ kind: "fees", data: { ...fee, value: editable(fee.value) } })}
            remove={() => setDeleting({ kind: "fees", id: fee.id!, name: fee.name })} />)}</ul> : <Empty>Nenhuma taxa cadastrada</Empty>}
        </Panel>
        <Panel title="Imposto sobre anúncios"
          actions={<AddButton label="Imposto" onClick={() => open({ kind: "taxes", data: initialTax })} />}>
          {settings.taxes.length ? <ul className="divide-y border-t">{settings.taxes.map(tax => {
            const names = tax.account_ids.map(id => settings.accounts.find(a => a.id === id)?.label ?? "Conta #" + id);
            return <Rule key={tax.id} name="Imposto Meta" value={percentage(tax.rate)}
              detail={tax.scope === "accounts" ? names.join(", ") : tax.scope === "currency" ? "Contas em reais" : "Todas as contas"}
              edit={() => open({ kind: "taxes", data: { ...tax, rate: editable(tax.rate) } })}
              remove={() => setDeleting({ kind: "taxes", id: tax.id!, name: "Imposto Meta" })} />;
          })}</ul> : <Empty>Nenhum imposto cadastrado</Empty>}
        </Panel>
      </div>
      <Panel title="Custo dos produtos" meta={settings.products.length ? String(settings.products.length) : undefined}
        actions={settings.products.length > 5 && <PanelSearch value={search} onChange={setSearch} placeholder="Buscar produto" />}>
        {products.length ? <ul className="max-h-[36rem] divide-y overflow-y-auto overscroll-contain border-t">
          {products.map(product => <li key={product.source_name}>
            <button type="button" aria-label={"Editar custo de " + product.display_name}
              onClick={() => open({ kind: "products", data: product, amount: product.amount ? editable(product.amount.toFixed(2)) : "", apply: product.amount ? "next" : "all" })}
              className="group flex min-h-11 w-full items-center gap-3 px-4 py-2 text-left text-sm transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
              <span className="min-w-0 flex-1 truncate font-medium">{product.display_name}</span>
              {product.amount > 0
                ? <span className="shrink-0 tabular-nums">{fmtFull(product.amount)}</span>
                : <span className="shrink-0 text-xs text-primary">Definir custo</span>}
            </button>
          </li>)}
        </ul> : <Empty>{search ? "Nenhum produto encontrado" : "Os produtos aparecem depois da primeira venda"}</Empty>}
      </Panel>
    </div>}
    <ConfirmDeleteModal open={Boolean(deleting)} onOpenChange={next => { if (!next && !busy) setDeleting(undefined); }}
      onConfirm={() => void removeFromList()} isLoading={busy} title={"Excluir " + (deleting?.name ?? "taxa") + "?"}
      description="Ela deixa de ser descontada no cálculo do lucro. Esta ação não pode ser desfeita." />
    <Dialog open={Boolean(editor)} onOpenChange={next => { if (!next && !busy) setEditor(undefined); }}>
      <DialogContent aria-describedby={undefined} className="max-h-[90dvh] overflow-y-auto sm:max-w-[420px]">
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        {editor && <form className="grid gap-4" onSubmit={submit}>
          {editor.kind === "taxes" && <>
            <div className="grid grid-cols-[7rem_1fr] gap-3">
              <Field id="tax-rate" label="Alíquota"><UnitInput id="tax-rate" unit="%" value={editor.data.rate}
                onChange={rate => setEditor({ ...editor, data: { ...editor.data, rate } })} /></Field>
              <Segmented label="Calculada sobre" value={editor.data.base} options={taxBases}
                onChange={base => setEditor({ ...editor, data: { ...editor.data, base } })} />
            </div>
            <Segmented label="Vale para" value={editor.data.scope} options={scopes}
              onChange={scope => setEditor({ ...editor, data: { ...editor.data, scope, currency: scope === "currency" ? "BRL" : null } })} />
            {editor.data.scope === "accounts" && <div className="max-h-40 divide-y overflow-auto rounded-lg border">
              {settings?.accounts.length ? settings.accounts.map(account => <label key={account.id} className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm hover:bg-muted/60">
                <Checkbox checked={editor.data.account_ids.includes(account.id)} onCheckedChange={checked => {
                  const account_ids = checked ? [...editor.data.account_ids, account.id] : editor.data.account_ids.filter(id => id !== account.id);
                  setEditor({ ...editor, data: { ...editor.data, account_ids } });
                }} /><span className="truncate">{account.label}</span>
              </label>) : <p className="px-3 py-3 text-xs text-muted-foreground">Nenhuma conta cadastrada</p>}
            </div>}
            {effectiveRate(editor.data) > 0 && effectiveRate(editor.data) < 1000 && <p className="text-xs text-muted-foreground">
              A cada R$ 1.000,00 em anúncios, o imposto é de <span className="font-medium tabular-nums text-foreground">{fmtFull(effectiveRate(editor.data) * 10)}</span>
            </p>}
          </>}
          {editor.kind === "fees" && <>
            <Field id="fee-name" label="Nome"><Input id="fee-name" maxLength={120} required placeholder="Ex: Gateway" value={editor.data.name}
              onChange={e => setEditor({ ...editor, data: { ...editor.data, name: e.target.value } })} /></Field>
            <Field id="fee-value" label="Valor por venda"><div className="grid grid-cols-[1fr_auto] gap-2">
              <UnitInput id="fee-value" unit={editor.data.type === "fixed" ? "R$" : "%"} value={editor.data.value}
                onChange={value => setEditor({ ...editor, data: { ...editor.data, value } })} />
              <Segmented hideLabel label="Tipo de taxa" value={editor.data.type} options={types}
                onChange={type => setEditor({ ...editor, data: { ...editor.data, type } })} />
            </div></Field>
            <Segmented label="Forma de pagamento" value={editor.data.method} options={methods}
              onChange={method => setEditor({ ...editor, data: { ...editor.data, method } })} />
            {editor.data.type === "percentage" && <Segmented label="Calculada sobre" value={editor.data.basis} options={bases}
              onChange={basis => setEditor({ ...editor, data: { ...editor.data, basis } })} />}
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label htmlFor="already-discounted">O checkout já cobrou esta taxa</Label>
                <p id="fee-repasse-hint" className="mt-1 text-xs text-muted-foreground">Ative para ela não ser descontada duas vezes</p>
              </div>
              <Switch id="already-discounted" aria-describedby="fee-repasse-hint" checked={editor.data.included_in_commission}
                onCheckedChange={included_in_commission => setEditor({ ...editor, data: { ...editor.data, included_in_commission } })} />
            </div>
          </>}
          {editor.kind === "products" && <>
            <Field id="product-name" label="Nome"><Input id="product-name" maxLength={255} required value={editor.data.display_name}
              onChange={e => setEditor({ ...editor, data: { ...editor.data, display_name: e.target.value } })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field id="product-cost" label="Custo por unidade"><UnitInput id="product-cost" unit="R$" value={editor.amount}
                onChange={amount => setEditor({ ...editor, amount })} /></Field>
              <Choice id="product-recurrence" label="Recorrência" value={editor.data.recurrence} options={recurrence}
                onChange={value => setEditor({ ...editor, data: { ...editor.data, recurrence: value } })} />
            </div>
            <Segmented label="Aplicar em" value={editor.apply} options={periods}
              onChange={apply => { setConfirmDelete(false); setEditor({ ...editor, apply }); }} />
          </>}
          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
          {removingCost && <p role="status" className="text-xs text-destructive">
            {editor.apply === "all" ? "O custo fica zerado também nos pedidos anteriores." : "O custo fica zerado só nos próximos pedidos."}
          </p>}
          <DialogFooter>
            {canRemove && <Button type="button" className={cn("sm:mr-auto", !confirmDelete && "text-destructive hover:text-destructive")} variant={confirmDelete ? "destructive" : "ghost"} disabled={busy} onClick={remove}>
              {editor.kind === "products" ? confirmDelete ? "Confirmar remoção" : "Remover custo" : confirmDelete ? "Confirmar exclusão" : "Excluir"}
            </Button>}
            <Button type="button" variant="outline" disabled={busy} onClick={() => setEditor(undefined)}>Cancelar</Button>
            <Button type="submit" disabled={busy || removingCost}>{busy ? "Salvando" : "Salvar"}</Button>
          </DialogFooter>
        </form>}
      </DialogContent>
    </Dialog>
  </Page>;
}
