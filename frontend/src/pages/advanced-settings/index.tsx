import { PageHeader } from "@/components/PageHeader";
import { StripeFeatureCard } from "./components/StripeFeatureCard";
import { ResetSalesCard } from "./components/ResetSalesCard";
import { MockModeCard } from "./components/MockModeCard";

export default function AdvancedSettingsPage() {
  return (
    <div className="flex min-w-0 flex-col gap-3 px-4 py-5 sm:px-5 xl:px-6">
      <PageHeader title="Opções avançadas" />

      <section className="divide-y divide-border/60 rounded-lg border bg-card">
        <StripeFeatureCard />
        <MockModeCard />
        <ResetSalesCard />
      </section>
    </div>
  );
}
