import { AuthLayout } from "@/components/auth/AuthLayout";
import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { createAdmin } from "@/services/auth";
import { getInviteInfo, completeInvite } from "@/services/users";
import { SetupForm } from "./form";
import { InviteSetupForm } from "./invite-form";

export default function SetupPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const inviteToken = searchParams.get("invite");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [inviteInfo, setInviteInfo] = useState<{ name: string; role: string } | null>(null);
  const [inviteLoading, setInviteLoading] = useState(!!inviteToken);
  const [inviteError, setInviteError] = useState("");
  const [redirectCountdown, setRedirectCountdown] = useState(5);

  // Auto-redirect to login after 5s when invite is invalid
  useEffect(() => {
    if (!inviteError) return;
    const interval = setInterval(() => {
      setRedirectCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          navigate("/login", { replace: true });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [inviteError, navigate]);

  // Load invite info if token present
  useEffect(() => {
    if (!inviteToken) return;
    setInviteLoading(true);
    getInviteInfo(inviteToken)
      .then(setInviteInfo)
      .catch((err) => setInviteError(err instanceof Error ? err.message : "Convite inválido"))
      .finally(() => setInviteLoading(false));
  }, [inviteToken]);

  // Regular setup (owner)
  const handleSetup = async (data: {
    name: string; email: string; password: string; confirmPassword: string; setupToken: string;
  }) => {
    setError("");
    setLoading(true);
    try {
      await createAdmin({
        name: data.name, email: data.email, setup_token: data.setupToken,
        password: data.password, confirm_password: data.confirmPassword,
      });
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar conta");
    } finally {
      setLoading(false);
    }
  };

  // Invite setup
  const handleInvite = async (data: {
    email: string; password: string; confirmPassword: string;
  }) => {
    setError("");
    setLoading(true);
    try {
      await completeInvite(inviteToken!, {
        email: data.email,
        password: data.password,
        confirm_password: data.confirmPassword,
      });
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar conta");
    } finally {
      setLoading(false);
    }
  };

  const roles: Record<string, string> = { admin: "administrador", viewer: "visualizador" };
  const heading = !inviteToken
    ? { title: "Criar conta de administrador", description: "Esta será a conta principal da GPTracking" }
    : inviteError ? { title: "Convite indisponível", description: inviteError }
    : { title: "Criar sua conta", description: inviteInfo ? `Convite para ${inviteInfo.name}, com acesso de ${roles[inviteInfo.role] ?? inviteInfo.role}` : "Conferindo o convite" };

  return (
    <AuthLayout {...heading} busy={loading}>
      {!inviteToken ? <SetupForm onSubmit={handleSetup} error={error} loading={loading} />
        : inviteError ? <p role="status" className="text-[15px] text-muted-foreground">Você vai para o login em <span className="tabular-nums text-foreground">{redirectCountdown} s</span></p>
        : !inviteLoading && <InviteSetupForm onSubmit={handleInvite} error={error} loading={loading} />}
    </AuthLayout>
  );
}
