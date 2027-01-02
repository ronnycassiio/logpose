import { PageHeader } from "@/components/PageHeader";
import { ProfileForm } from "./components/ProfileForm";
import { ChangePasswordForm } from "./components/ChangePasswordForm";

export default function ProfilePage() {
  return (
    <div className="flex flex-col gap-6 p-6">
      <PageHeader title="Perfil" description="Suas informações e senha" />

      <div className="grid gap-6 lg:grid-cols-2">
        <ProfileForm />
        <ChangePasswordForm />
      </div>
    </div>
  );
}
