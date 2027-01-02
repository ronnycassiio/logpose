import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { loginUser } from "@/services/auth";
import { LoginForm } from "./form";
import { takeReturn } from "@/lib/return-to";
import { BrandLogo } from "@/components/BrandLogo";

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
      setError(err instanceof Error ? err.message : "Credenciais inválidas");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dark flex min-h-dvh items-center justify-center bg-[#11192a] p-4">
      <div className="w-full max-w-md space-y-8">
        {/* Logo */}
        <div className="flex flex-col items-center gap-3">
          <BrandLogo className="w-52 max-w-full" />
          <p className="text-sm text-white/70">
            Faça login para acessar o dashboard
          </p>
        </div>

        <LoginForm onSubmit={handleSubmit} error={error} loading={loading} />

        <div className="flex justify-center">
          <a
            href="https://ilumin.app"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-white/50 hover:text-white/80 transition-colors"
          >
            Powered by Ilumin
          </a>
        </div>
      </div>
    </div>
  );
}
