import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { RefreshButton } from "@/components/RefreshButton";

interface CompanyHeaderProps {
  onOpenSettings: () => void;
  onRefresh: () => Promise<void>;
}

export function CompanyHeader({ onOpenSettings, onRefresh }: CompanyHeaderProps) {
  return (
    <PageHeader title="Empresa">
        <RefreshButton onRefresh={onRefresh} label="Atualizar" showLabel />
        <Button
          variant="outline"
          className="gap-2 h-8"
          aria-label="Custos operacionais"
          onClick={onOpenSettings}
        >
          Custos operacionais
        </Button>
    </PageHeader>
  );
}
