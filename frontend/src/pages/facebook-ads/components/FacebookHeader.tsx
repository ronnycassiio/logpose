import { PageHeader } from "@/components/PageHeader";
import { RiAddCircleLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { FacebookAdsGuide } from "./FacebookAdsGuide";

interface FacebookHeaderProps {
  onAddAccount: () => void;
}

export function FacebookHeader({ onAddAccount }: FacebookHeaderProps) {
  return (
    <PageHeader title="Facebook Ads" description="Gerencie suas contas de anúncio do Facebook">
      <FacebookAdsGuide />
      <Button onClick={onAddAccount} className="gap-1.5 h-9">
        <RiAddCircleLine className="size-4" />
        Adicionar conta
      </Button>
    </PageHeader>
  );
}
