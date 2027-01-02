import { PageHeader } from "@/components/PageHeader";
import { RiAddCircleLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";

interface StripeHeaderProps {
  onAddAccount: () => void;
}

export function StripeHeader({ onAddAccount }: StripeHeaderProps) {
  return (
    <PageHeader title="Stripe">
      <Button onClick={onAddAccount} className="gap-1.5 h-8">
        <RiAddCircleLine className="size-4" />
        Adicionar conta
      </Button>
    </PageHeader>
  );
}
