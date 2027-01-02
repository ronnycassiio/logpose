import { PageHeader } from "@/components/PageHeader";
import { ProfileForm } from "./components/ProfileForm";
import { ChangePasswordForm } from "./components/ChangePasswordForm";

export default function ProfilePage() {
  return (
    <div className="flex min-w-0 flex-col gap-3 px-4 py-5 sm:px-5 xl:px-6">
      <PageHeader title="Perfil" description="Suas informações e senha" />

      <div className="grid gap-3 lg:grid-cols-2">
        <ProfileForm />
        <ChangePasswordForm />
      </div>
    </div>
  );
}
