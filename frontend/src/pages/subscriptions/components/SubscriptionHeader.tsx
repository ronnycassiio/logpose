import { PageHeader } from "@/components/PageHeader";
import { RiRefreshLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";

interface SubscriptionHeaderProps {
  onRefresh: () => void;
}

export function SubscriptionHeader({ onRefresh }: SubscriptionHeaderProps) {
  return (
    <PageHeader title="Assinaturas" description="Métricas de receita recorrente e retenção de assinantes">
      <Button variant="outline" onClick={onRefresh} className="gap-1.5 h-9">
        <RiRefreshLine className="size-4" />
        Atualizar
      </Button>
    </PageHeader>
  );
}
