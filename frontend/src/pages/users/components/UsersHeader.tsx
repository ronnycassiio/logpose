import { PageHeader } from "@/components/PageHeader";
import { RiUserAddLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";

interface UsersHeaderProps {
  onInvite: () => void;
  canInvite: boolean;
}

export function UsersHeader({ onInvite, canInvite }: UsersHeaderProps) {
  return (
    <PageHeader title="Usuários">
      {canInvite && (
        <Button onClick={onInvite} className="gap-1.5 h-8">
          <RiUserAddLine className="size-4" />
          Convidar usuário
        </Button>
      )}
    </PageHeader>
  );
}
