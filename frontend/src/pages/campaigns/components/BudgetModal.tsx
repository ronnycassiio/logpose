import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fmtFull } from "@/utils/format";

interface BudgetModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaignName: string;
  currentBudget: number;
  onSave: (newBudget: number) => Promise<void>;
}

export function BudgetModal({
  open,
  onOpenChange,
  campaignName,
  currentBudget,
  onSave,
}: BudgetModalProps) {
  const [value, setValue] = useState(String(currentBudget));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (open) {
      setValue(String(currentBudget));
      setError(undefined);
    }
  }, [open, currentBudget]);

  const handleSave = async () => {
    const normalized = value.trim().replace(",", ".");
    if (!/^\d+(?:\.\d{1,2})?$/.test(normalized) || Number(normalized) <= 0) {
      setError("Informe um valor positivo com até duas casas decimais.");
      return;
    }
    if (saving) return;
    setSaving(true);
    setError(undefined);
    try {
      await onSave(Number(normalized));
      onOpenChange(false);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Não foi possível salvar o orçamento.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!saving) onOpenChange(next); }}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Alterar Orçamento</DialogTitle>
          <DialogDescription
            className="line-clamp-2 break-words"
            title={campaignName}
          >
            {campaignName}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-3">
          <div className="grid gap-2">
            <Label htmlFor="budget-value">Novo orçamento diário</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                R$
              </span>
              <Input
                id="budget-value"
                type="text"
                inputMode="decimal"
                disabled={saving}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="pl-10 tabular-nums"
                onKeyDown={(e) => e.key === "Enter" && handleSave()}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Orçamento atual: {fmtFull(currentBudget)}
            </p>
            {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={saving} onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={saving} onClick={handleSave}>{saving ? "Salvando…" : "Salvar na Meta"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
