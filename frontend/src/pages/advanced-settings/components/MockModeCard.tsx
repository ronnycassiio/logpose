import { SettingRow } from "./SettingRow";
import { Switch } from "@/components/ui/switch";
import { useMockMode } from "@/hooks/useMockMode";
import { toast } from "sonner";

export function MockModeCard() {
  const { isMock, deactivateMock } = useMockMode();

  const handleToggle = (checked: boolean) => {
    if (checked) {
      sessionStorage.setItem("mock_mode", "true");
      toast.success("Dados de exemplo ativados");
      // Adiciona ?mock=true na URL e recarrega para inicializar o interceptor
      const url = new URL(window.location.href);
      url.searchParams.set("mock", "true");
      window.location.replace(url.toString());
    } else {
      deactivateMock();
      toast.success("Dados de exemplo desativados");
    }
  };

  return <SettingRow id="mock-toggle" title="Dados de exemplo" text="Troca os números reais por fictícios nesta aba do navegador. Seus dados não mudam."><Switch id="mock-toggle" checked={isMock} onCheckedChange={handleToggle} /></SettingRow>;
}
