import { Card, CardContent } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { UserRowActions } from "./UserRowActions";
import type { User } from "@/services/users";

interface UsersTableProps {
  data: User[];
  loading: boolean;
  currentUserId: number;
  currentUserRole: string;
  onResetPassword: (user: User) => void;
  onChangeRole: (user: User) => void;
  onDelete: (user: User) => void;
}

const roleLabels: Record<string, string> = {
  owner: "Proprietário",
  admin: "Administrador",
  viewer: "Visualizador",
};

const statusLabels: Record<string, string> = {
  active: "Ativo",
  pending: "Pendente",
};

const statusColors: Record<string, string> = {
  active: "text-[var(--color-success)]",
  pending: "text-muted-foreground",
};

export function UsersTable({
  data, loading, currentUserId, currentUserRole,
  onResetPassword, onChangeRole, onDelete,
}: UsersTableProps) {
  return (
    <Card className="premium-table">
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>E-mail</TableHead>
                <TableHead>Nível</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="tabular-nums">Criado em</TableHead>
                <TableHead className="text-center w-[60px]">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 6 }).map((_, j) => (
                      <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : data.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                    Nenhum usuário encontrado
                  </TableCell>
                </TableRow>
              ) : (
                data.map((user) => (
                  <UserRow
                    key={user.id}
                    user={user}
                    currentUserId={currentUserId}
                    currentUserRole={currentUserRole}
                    onResetPassword={onResetPassword}
                    onChangeRole={onChangeRole}
                    onDelete={onDelete}
                  />
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

function UserRow({
  user, currentUserId, currentUserRole, onResetPassword, onChangeRole, onDelete,
}: {
  user: User;
  currentUserId: number;
  currentUserRole: string;
  onResetPassword: (u: User) => void;
  onChangeRole: (u: User) => void;
  onDelete: (u: User) => void;
}) {
  return (
    <TableRow>
      <TableCell className="font-medium">{user.name}</TableCell>
      <TableCell className="text-muted-foreground">
        {user.email || <span className="italic">Aguardando convite</span>}
      </TableCell>
      <TableCell>
        {roleLabels[user.role]}
      </TableCell>
      <TableCell>
        <span className={statusColors[user.status]}>{statusLabels[user.status]}</span>
      </TableCell>
      <TableCell className="tabular-nums text-muted-foreground whitespace-nowrap">
        {user.created_at
          ? new Date(user.created_at).toLocaleDateString("pt-BR", {
              day: "2-digit", month: "2-digit", year: "2-digit",
            })
          : "—"}
      </TableCell>
      <TableCell className="text-center">
        <UserRowActions
          user={user}
          currentUserId={currentUserId}
          currentUserRole={currentUserRole}
          onResetPassword={() => onResetPassword(user)}
          onChangeRole={() => onChangeRole(user)}
          onDelete={() => onDelete(user)}
        />
      </TableCell>
    </TableRow>
  );
}
