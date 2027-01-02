import { PageHeader } from "@/components/PageHeader";
import { StripeFeatureCard } from "./components/StripeFeatureCard";
import { ResetSalesCard } from "./components/ResetSalesCard";
import { MockModeCard } from "./components/MockModeCard";

export default function AdvancedSettingsPage() {
  return (
    <div className="flex flex-col gap-6 p-6">
      <PageHeader title="Opções avançadas" description="Ative ou desative módulos do sistema" />

      <div className="grid gap-6 lg:grid-cols-2">
        <StripeFeatureCard />
        <ResetSalesCard />
        <MockModeCard />
      </div>
    </div>
  );
}
