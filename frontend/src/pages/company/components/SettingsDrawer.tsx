import { useState } from "react";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RiAddLine, RiDeleteBinLine, RiLoader4Line } from "@remixicon/react";
import type { CompanySettings, OperationalCost } from "@/types/company";

interface SettingsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: CompanySettings;
  onSettingsChange: (settings: CompanySettings) => void;
  saving: boolean;
}

function fmt(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0 });
}

export function SettingsDrawer({
  open, onOpenChange, settings, onSettingsChange, saving,
}: SettingsDrawerProps) {
  const [draft, setDraft] = useState<CompanySettings>(settings);
  const [newName, setNewName] = useState("");
  const [newAmount, setNewAmount] = useState("");

  // Sync draft when drawer opens
  const handleOpenChange = (v: boolean) => {
    if (v) setDraft(settings);
    onOpenChange(v);
  };

  const total = draft.operational_costs.reduce((s, c) => s + c.amount, 0);

  const handleAddCost = () => {
    if (!newName.trim() || !newAmount.trim()) return;
    const amount = parseFloat(newAmount);
    if (isNaN(amount) || amount <= 0) return;
    const newCost: OperationalCost = {
      id: Date.now().toString(),
      name: newName.trim(),
      amount,
    };
    setDraft({ ...draft, operational_costs: [...draft.operational_costs, newCost] });
    setNewName("");
    setNewAmount("");
  };

  const handleRemoveCost = (id: string) => {
    setDraft({
      ...draft,
      operational_costs: draft.operational_costs.filter((c) => c.id !== id),
    });
  };

  const handleUpdateAmount = (id: string, value: string) => {
    const amount = parseFloat(value);
    if (isNaN(amount)) return;
    setDraft({
      ...draft,
      operational_costs: draft.operational_costs.map((c) =>
        c.id === id ? { ...c, amount } : c
      ),
    });
  };

  const handleSave = () => {
    onSettingsChange(draft);
  };

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="right" className="data-[side=right]:w-full data-[side=right]:sm:max-w-[28rem] overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Custos operacionais</SheetTitle>
          <SheetDescription>
            Edite os custos mensais usados no relatório da empresa.
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-4 px-4 pb-4 sm:px-5">
          {/* Operational Costs */}
          <section className="space-y-4 rounded-lg border bg-card p-4">
            <h3 className="text-base font-semibold">Custos operacionais</h3>
            <p className="text-xs text-muted-foreground">
              Gastos fixos mensais descontados do lucro e considerados no ROI.
            </p>

            <div className="space-y-2">
              {draft.operational_costs.map((cost) => (
                <div key={cost.id} className="flex items-center gap-2">
                  <span className="flex-1 text-sm truncate">{cost.name}</span>
                  <div className="relative w-28">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-muted-foreground">R$</span>
                    <Input
                      type="number" aria-label={`Valor mensal de ${cost.name}`} value={cost.amount}
                      onChange={(e) => handleUpdateAmount(cost.id, e.target.value)}
                      className="pl-7 h-9 text-sm tabular-nums"
                    />
                  </div>
                  <Button
                    variant="ghost" size="icon"
                    className="size-9 text-muted-foreground hover:text-destructive shrink-0"
                    aria-label={`Remover ${cost.name}`}
                    onClick={() => handleRemoveCost(cost.id)}
                  >
                    <RiDeleteBinLine className="size-4" />
                  </Button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)_minmax(5.5rem,0.7fr)] gap-2 border-t pt-4">
              <Label htmlFor="cost-name">Descrição</Label>
              <Label htmlFor="cost-amount">Valor mensal</Label>
              <Input
                id="cost-name" placeholder="Ex. Hospedagem" value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="h-9 text-sm flex-1"
              />
              <div className="relative min-w-0">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-muted-foreground">R$</span>
                <Input
                  id="cost-amount" type="number" placeholder="0" value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                  className="pl-7 h-9 text-sm tabular-nums"
                  onKeyDown={(e) => e.key === "Enter" && handleAddCost()}
                />
              </div>
              <Button variant="outline" className="col-span-2 mt-1 w-fit" onClick={handleAddCost}>
                <RiAddLine className="size-4" /> Adicionar custo
              </Button>
            </div>

            <div className="flex items-center justify-between border-t border-border/30 pt-3">
              <span className="text-sm font-medium text-muted-foreground">Total mensal</span>
              <span className="text-base font-bold tabular-nums">{fmt(total)}</span>
            </div>
          </section>

          {/* Save button */}
          <Button onClick={handleSave} disabled={saving} className="w-full gap-2">
            {saving && <RiLoader4Line className="size-4 animate-spin" />}
            {saving ? "Salvando..." : "Salvar configurações"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
