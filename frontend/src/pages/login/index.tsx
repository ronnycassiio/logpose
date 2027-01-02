import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ApiRequestError } from "@/services/api";
import { loginUser } from "@/services/auth";
import { LoginForm } from "./form";
import { takeReturn } from "@/lib/return-to";
import { AuthLayout } from "@/components/auth/AuthLayout";

export default function LoginPage() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (data: { email: string; password: string }) => {
    setError("");
    setLoading(true);

    try {
      await loginUser(data);
      navigate(takeReturn(), { replace: true });
    } catch (err) {
      const wrong = err instanceof ApiRequestError && err.status === 401;
      setError(wrong ? "E-mail ou senha incorretos" : err instanceof Error ? err.message : "Não foi possível entrar. Tente de novo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Acesse sua conta" description="Suas campanhas e vendas estão aqui dentro" busy={loading}>
      <LoginForm onSubmit={handleSubmit} error={error} loading={loading} />
    </AuthLayout>
  );
}
