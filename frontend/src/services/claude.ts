import { apiRequest } from "./api";

export interface ClaudeConnection {
  id: number;
  client_name: string;
  user: string;
  can_write: boolean;
  created_at: string;
  last_used_at: string | null;
}

export const fetchClaudeConnections = () => apiRequest<{ url: string; connections: ClaudeConnection[] }>("/mcp/connections");
export const disconnectClaude = (id: number) => apiRequest<void>(`/mcp/connections/${id}`, { method: "DELETE" });

/** Parâmetros que o Claude manda na abertura da tela de permissão. */
export function readAuthorizationRequest(search: string) {
  const params = new URLSearchParams(search);
  const get = (name: string) => params.get(name) ?? "";
  return {
    client_id: get("client_id"), redirect_uri: get("redirect_uri"), response_type: get("response_type"),
    code_challenge: get("code_challenge"), code_challenge_method: get("code_challenge_method"),
    state: params.get("state"), resource: params.get("resource"),
  };
}

export type AuthorizationRequest = ReturnType<typeof readAuthorizationRequest>;

export const checkAuthorization = (body: AuthorizationRequest) =>
  apiRequest<{ client_name: string; host: string }>("/mcp/authorize", { method: "POST", body });
export const approveAuthorization = (body: AuthorizationRequest, canWrite: boolean) =>
  apiRequest<{ redirect_to: string }>("/mcp/authorize", { method: "POST", body: { ...body, can_write: canWrite, approve: true } });
