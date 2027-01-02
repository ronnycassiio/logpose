import { SettingRow } from "./SettingRow";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { resetSales } from "@/services/advancedSettings";
import { toast } from "sonner";

const CONFIRM_WORD = "CONFIRMAR";

export function ResetSalesCard() {
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [loading, setLoading] = useState(false);

  const isConfirmValid = confirmText === CONFIRM_WORD;

  const handleOpen = () => {
    setConfirmText("");
    setOpen(true);
  };

  const handleClose = () => {
    if (loading) return;
    setOpen(false);
    setConfirmText("");
  };

  const handleReset = async () => {
    if (!isConfirmValid) return;
    setLoading(true);
    try {
      await resetSales();
      setOpen(false);
      setConfirmText("");
      toast.success("Todos os dados foram apagados");
    } catch {
      toast.error("Não foi possível apagar os dados. Tente de novo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <SettingRow title="Apagar todos os dados" text="Remove vendas, clientes, recuperações e produtos. Não pode ser desfeito.">
        <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={handleOpen}>Apagar dados</Button>
      </SettingRow>

      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Apagar todos os dados</DialogTitle>
            <DialogDescription className="text-sm leading-relaxed">
              Esta ação é{" "}
              <span className="font-semibold text-foreground">
                permanente e irreversível
              </span>
              . Todos os dados serão apagados:
            </DialogDescription>
            <ul className="text-sm text-muted-foreground list-disc list-inside mt-2 space-y-1">
              <li>Todas as transações (vendas, reembolsos, chargebacks)</li>
              <li>Todos os registros de recuperação</li>
              <li>Todos os clientes cadastrados</li>
              <li>Todos os produtos, checkouts, order bumps e upsells</li>
            </ul>
          </DialogHeader>

          <div className="space-y-2 py-2">
            <Label htmlFor="reset-confirm" className="text-sm font-medium">
              Digite{" "}
              <span className="font-mono font-semibold">
                {CONFIRM_WORD}
              </span>{" "}
              para continuar:
            </Label>
            <Input
              id="reset-confirm"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={CONFIRM_WORD}
              className="font-mono border-destructive/40 focus-visible:ring-destructive/30"
              disabled={loading}
              autoComplete="off"
            />
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={handleClose} disabled={loading}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={handleReset}
              disabled={!isConfirmValid || loading}
            >
              {loading ? "Apagando..." : "Apagar tudo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
