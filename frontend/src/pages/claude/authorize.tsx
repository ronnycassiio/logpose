import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import { getStoredUser } from "@/services/auth";
import { approveAuthorization, checkAuthorization, readAuthorizationRequest } from "@/services/claude";

const options = [
  { write: false, title: "Só consultar", text: "Ver vendas, campanhas, lucro, taxas e rastreamento." },
  { write: true, title: "Consultar e alterar", text: "Também pausar e ativar anúncios, mudar orçamento, taxas e custos." },
];

export default function ClaudeAuthorizePage() {
  const { search } = useLocation();
  const navigate = useNavigate();
  const request = useMemo(() => readAuthorizationRequest(search), [search]);
  const [client, setClient] = useState<{ client_name: string; host: string } | null>(null);
  const [canWrite, setCanWrite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    checkAuthorization(request).then(setClient)
      .catch((err) => setError(typeof err?.message === "string" ? err.message : "Pedido de conexão inválido."));
  }, [request]);

  const approve = async () => {
    setBusy(true);
    setError("");
    try {
      const { redirect_to } = await approveAuthorization(request, canWrite);
      window.location.assign(redirect_to);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível conectar.");
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-4">
      <div className="w-full max-w-md">
        <BrandLogo className="w-44" />
        <h1 className="mt-8 text-2xl font-semibold tracking-tight">Conectar o Claude à GPTracking</h1>
        {client && <>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {client.client_name} pede acesso com a conta de {getStoredUser()?.name ?? "administrador"}. Depois de permitir, você volta para <strong className="font-medium text-foreground">{client.host}</strong>.
          </p>
          <fieldset className="mt-6 space-y-2">
            <legend className="mb-2 text-sm font-medium">O que o Claude pode fazer</legend>
            {options.map((option) => (
              <label key={option.title} className="flex cursor-pointer gap-3 rounded-lg border bg-card p-4 has-[:checked]:border-primary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
                <input type="radio" name="access" checked={canWrite === option.write} onChange={() => setCanWrite(option.write)} className="mt-1 accent-[var(--color-primary)]" />
                <span>
                  <span className="block text-sm font-medium">{option.title}</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">{option.text}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <p className="mt-4 text-sm text-muted-foreground">Dados pessoais dos clientes não são enviados. Você pode desconectar quando quiser em Integrações, Claude.</p>
        </>}
        {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
        <div className="mt-6 flex gap-2">
          {client && <Button onClick={approve} disabled={busy} className="h-10">{busy ? "Conectando..." : "Permitir acesso"}</Button>}
          <Button variant="outline" className="h-10" onClick={() => navigate("/claude", { replace: true })}>{client ? "Cancelar" : "Voltar"}</Button>
        </div>
      </div>
    </main>
  );
}
