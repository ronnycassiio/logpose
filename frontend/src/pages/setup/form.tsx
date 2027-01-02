import { useState, type FormEvent } from "react";
import { AuthField, AuthGroup, AuthSubmit, PasswordField } from "@/components/auth/fields";

interface SetupFormProps {
  onSubmit: (data: { name: string; email: string; password: string; confirmPassword: string; setupToken: string }) => void;
  error: string;
  loading: boolean;
}

export function SetupForm({ onSubmit, error, loading }: SetupFormProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [setupToken, setSetupToken] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit({ name, email, password, confirmPassword, setupToken });
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <AuthGroup>
        <AuthField label="Nome" autoComplete="name" value={name} onChange={setName} />
        <AuthField label="E-mail" type="email" autoComplete="username" value={email} onChange={setEmail} />
        <PasswordField label="Senha, no mínimo 12 caracteres" autoComplete="new-password" minLength={12} value={password} onChange={setPassword} />
        <PasswordField label="Confirmar senha" autoComplete="new-password" minLength={12} value={confirmPassword} onChange={setConfirmPassword} />
        <AuthField label="Código de configuração" type="password" autoComplete="off" value={setupToken} onChange={setSetupToken} />
      </AuthGroup>
      <AuthSubmit loading={loading} error={error} label="Criar conta" loadingLabel="Criando..." />
    </form>
  );
}
