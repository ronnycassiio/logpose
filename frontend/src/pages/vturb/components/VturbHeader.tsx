import { PageHeader } from "@/components/PageHeader";
import { RiAddCircleLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";

interface VturbHeaderProps {
  onAddAccount: () => void;
}

export function VturbHeader({ onAddAccount }: VturbHeaderProps) {
  return (
    <PageHeader title="VTurb" description="Conecte suas contas do VTurb Analytics para visualizar dados de vídeo">
      <Button onClick={onAddAccount} className="gap-1.5 h-9">
        <RiAddCircleLine className="size-4" />
        Adicionar Conta
      </Button>
    </PageHeader>
  );
}
