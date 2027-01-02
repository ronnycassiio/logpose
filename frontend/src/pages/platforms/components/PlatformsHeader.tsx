import { PageHeader } from "@/components/PageHeader";
import { RiAddCircleLine, RiUploadCloud2Line } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { IntegrationGuide } from "./IntegrationGuide";

interface PlatformsHeaderProps {
  onCreateNew: () => void;
  onImport: () => void;
}

export function PlatformsHeader({ onCreateNew, onImport }: PlatformsHeaderProps) {
  return (
    <PageHeader title="Plataformas" description="Conecte o checkout para receber os pedidos">
      <IntegrationGuide />
      <Button variant="outline" onClick={onImport} className="gap-1.5 h-9">
        <RiUploadCloud2Line className="size-4" />
        Importar dados
      </Button>
      <Button onClick={onCreateNew} className="gap-1.5 h-9">
        <RiAddCircleLine className="size-4" />
        Novo endpoint
      </Button>
    </PageHeader>
  );
}
