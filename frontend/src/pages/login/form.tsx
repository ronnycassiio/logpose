import { useState, type FormEvent } from "react";
import { AuthField, AuthGroup, AuthSubmit, PasswordField } from "@/components/auth/fields";

interface LoginFormProps {
  onSubmit: (data: { email: string; password: string }) => void;
  error: string;
  loading: boolean;
}

export function LoginForm({ onSubmit, error, loading }: LoginFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit({ email, password });
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <AuthGroup>
        <AuthField label="E-mail" type="email" name="email" autoComplete="username" value={email} onChange={setEmail} />
        <PasswordField label="Senha" name="password" autoComplete="current-password" value={password} onChange={setPassword} />
      </AuthGroup>
      <AuthSubmit loading={loading} error={error} label="Entrar" loadingLabel="Entrando..." />
    </form>
  );
}
