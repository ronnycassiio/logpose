import { useState, type FormEvent } from "react";
import { AuthField, AuthGroup, AuthSubmit, PasswordField } from "@/components/auth/fields";

interface InviteSetupFormProps {
  onSubmit: (data: { email: string; password: string; confirmPassword: string }) => void;
  error: string;
  loading: boolean;
}

export function InviteSetupForm({ onSubmit, error, loading }: InviteSetupFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit({ email, password, confirmPassword });
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <AuthGroup>
        <AuthField label="E-mail" type="email" autoComplete="username" value={email} onChange={setEmail} />
        <PasswordField label="Senha, no mínimo 6 caracteres" autoComplete="new-password" minLength={6} value={password} onChange={setPassword} />
        <PasswordField label="Confirmar senha" autoComplete="new-password" minLength={6} value={confirmPassword} onChange={setConfirmPassword} />
      </AuthGroup>
      <AuthSubmit loading={loading} error={error} label="Criar conta" loadingLabel="Criando..." />
    </form>
  );
}
