const KEY = "return_to";
const ALLOWED = "/claude/autorizar";

/** Guarda a tela de permissão do Claude para voltar a ela depois do login. */
export function rememberReturn(path: string) {
  if (!path.startsWith(ALLOWED)) return;
  try { sessionStorage.setItem(KEY, path); } catch { /* sem armazenamento, o login leva ao dashboard */ }
}

export function takeReturn(): string {
  try {
    const path = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    if (path?.startsWith(ALLOWED)) return path;
  } catch { /* segue para o dashboard */ }
  return "/dashboard";
}
