import { Button } from "@/components/ui/button";
import { RefreshButton } from "@/components/RefreshButton";

interface CompanyHeaderProps {
  onOpenSettings: () => void;
  onRefresh: () => Promise<void>;
}

export function CompanyHeader({ onOpenSettings, onRefresh }: CompanyHeaderProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <h1 className="text-xl font-semibold tracking-tight">Empresa</h1>
      <div className="flex items-center gap-2">
        <RefreshButton onRefresh={onRefresh} label="Atualizar" showLabel />
        <Button
          variant="outline"
          className="gap-2 h-9"
          aria-label="Custos operacionais"
          onClick={onOpenSettings}
        >
          Custos operacionais
        </Button>
      </div>
    </div>
  );
}
