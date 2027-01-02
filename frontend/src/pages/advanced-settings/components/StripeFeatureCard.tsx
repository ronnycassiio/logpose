import { SettingRow } from "./SettingRow";
import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { useAdvancedFeatures } from "@/contexts/AdvancedFeaturesContext";
import { toast } from "sonner";

export function StripeFeatureCard() {
  const { features, toggleStripe } = useAdvancedFeatures();
  const [saving, setSaving] = useState(false);

  const handleToggle = async (checked: boolean) => {
    setSaving(true);
    try {
      await toggleStripe(checked);
      toast.success(
        checked
          ? "Stripe habilitado com sucesso"
          : "Stripe desabilitado com sucesso"
      );
    } catch {
      toast.error("Erro ao atualizar configuração");
    } finally {
      setSaving(false);
    }
  };

  return <SettingRow id="stripe-toggle" title="Assinaturas pela Stripe" text="Mostra as páginas Stripe e Assinaturas no menu"><Switch id="stripe-toggle" checked={features.stripe_enabled} onCheckedChange={handleToggle} disabled={saving} /></SettingRow>;
}
