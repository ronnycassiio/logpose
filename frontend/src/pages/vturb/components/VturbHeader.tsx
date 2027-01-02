import { PageHeader } from "@/components/PageHeader";
import { RiAddCircleLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";

interface VturbHeaderProps {
  onAddAccount: () => void;
}

export function VturbHeader({ onAddAccount }: VturbHeaderProps) {
  return (
    <PageHeader title="VTurb">
      <Button onClick={onAddAccount} className="gap-1.5 h-8">
        <RiAddCircleLine className="size-4" />
        Adicionar conta
      </Button>
    </PageHeader>
  );
}
