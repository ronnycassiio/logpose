import { apiRequest } from "./api";

// ─── VTurb ───────────────────────────────────────────────────────────

export interface VturbAccountAPI {
  id: number;
  name: string;
  key_suffix: string;
  created_at: string | null;
}

export async function fetchVturbAccounts(): Promise<VturbAccountAPI[]> {
  return apiRequest<VturbAccountAPI[]>("/vturb/accounts");
}

export async function createVturbAccount(name: string, apiKey: string): Promise<VturbAccountAPI> {
  return apiRequest<VturbAccountAPI>("/vturb/accounts", {
    method: "POST",
    body: { name, api_key: apiKey },
  });
}

export async function deleteVturbAccount(id: number): Promise<void> {
  await apiRequest(`/vturb/accounts/${id}`, { method: "DELETE" });
}

// ─── Facebook Ads ────────────────────────────────────────────────────

export interface FacebookAccountAPI {
  id: number;
  label: string;
  account_id: string;
  business_id: string | null;
  token_valid: boolean;
  created_at: string | null;
}

export async function fetchFacebookAccounts(): Promise<FacebookAccountAPI[]> {
  return apiRequest<FacebookAccountAPI[]>("/facebook/accounts");
}

export async function createFacebookAccount(
  label: string,
  accountId: string,
  accessToken: string,
  businessId?: string,
  sourceAccountId?: number,
): Promise<FacebookAccountAPI> {
  return apiRequest<FacebookAccountAPI>("/facebook/accounts", {
    method: "POST",
    body: { label, account_id: accountId, access_token: accessToken, source_account_id: sourceAccountId, business_id: businessId || null },
  });
}

export async function deleteFacebookAccount(id: number): Promise<void> {
  await apiRequest(`/facebook/accounts/${id}`, { method: "DELETE" });
}

export async function updateFacebookAccountToken(
  id: number,
  accessToken: string
): Promise<FacebookAccountAPI> {
  return apiRequest<FacebookAccountAPI>(`/facebook/accounts/${id}/token`, {
    method: "PATCH",
    body: { access_token: accessToken },
  });
}

export async function bulkCreateFacebookAccounts(
  accounts: { label: string; account_id: string }[],
  accessToken: string,
  businessId?: string,
  sourceAccountId?: number,
): Promise<FacebookAccountAPI[]> {
  return apiRequest<FacebookAccountAPI[]>("/facebook/accounts/bulk", {
    method: "POST",
    body: { accounts, access_token: accessToken, source_account_id: sourceAccountId, business_id: businessId || null },
  });
}

export interface DiscoveredAccount {
  account_id: string;
  name: string;
}

export interface DiscoverResponse {
  accounts: DiscoveredAccount[];
  total: number;
}

export async function discoverFacebookAccounts(
  accessToken: string,
  businessId: string,
  sourceAccountId?: number,
): Promise<DiscoverResponse> {
  return apiRequest<DiscoverResponse>("/facebook/accounts/discover", {
    method: "POST",
    body: { access_token: accessToken, source_account_id: sourceAccountId, business_id: businessId },
  });
}

export interface SyncResult {
  added: number;
  skipped: number;
  total_found: number;
}

export async function syncFacebookAccounts(
  accessToken: string,
  businessId: string,
  sourceAccountId?: number,
): Promise<SyncResult> {
  return apiRequest<SyncResult>("/facebook/accounts/sync", {
    method: "POST",
    body: { access_token: accessToken, source_account_id: sourceAccountId, business_id: businessId },
  });
}

// ─── Platforms (Webhooks) ────────────────────────────────────────────

export interface WebhookEndpointAPI {
  id: number;
  slug: string;
  delivery_token: string | null;
  platform: string;
  name: string;
  created_at: string | null;
  last_event_at?: string | null;
  last_event_result?: string | null;
  /** Situação da chave secreta. Nulo quando a plataforma não usa. */
  signature?: "none" | "waiting" | "ok" | "mismatch" | null;
}

export async function fetchWebhooks(): Promise<WebhookEndpointAPI[]> {
  return apiRequest<WebhookEndpointAPI[]>("/platforms/webhooks");
}

export async function createWebhook(
  platform: string,
  name: string
): Promise<WebhookEndpointAPI> {
  return apiRequest<WebhookEndpointAPI>("/platforms/webhooks", {
    method: "POST",
    body: { platform, name },
  });
}

export async function rotateWebhook(id: number): Promise<WebhookEndpointAPI> {
  return apiRequest(`/platforms/webhooks/${id}/rotate`, { method: "POST" });
}

export async function saveWebhookSecret(id: number, secret: string | null): Promise<WebhookEndpointAPI> {
  return apiRequest(`/platforms/webhooks/${id}/secret`, { method: "PUT", body: { secret } });
}

export async function deleteWebhook(id: number): Promise<void> {
  await apiRequest(`/platforms/webhooks/${id}`, { method: "DELETE" });
}

// ─── Gemini AI ───────────────────────────────────────────────────────

export interface GeminiAccountAPI {
  id: number;
  name: string;
  key_suffix: string;
  model: string;
  created_at: string | null;
}

export interface GeminiModelAPI {
  id: string;
  name: string;
  description: string;
}

export async function fetchGeminiAccounts(): Promise<GeminiAccountAPI[]> {
  return apiRequest<GeminiAccountAPI[]>("/gemini/accounts");
}

export async function createGeminiAccount(
  name: string, apiKey: string, model: string
): Promise<GeminiAccountAPI> {
  return apiRequest<GeminiAccountAPI>("/gemini/accounts", {
    method: "POST",
    body: { name, api_key: apiKey, model },
  });
}

export async function updateGeminiAccountModel(
  id: number, model: string
): Promise<GeminiAccountAPI> {
  return apiRequest<GeminiAccountAPI>(`/gemini/accounts/${id}`, {
    method: "PATCH",
    body: { model },
  });
}

export async function deleteGeminiAccount(id: number): Promise<void> {
  await apiRequest(`/gemini/accounts/${id}`, { method: "DELETE" });
}

export async function fetchGeminiModels(apiKey: string): Promise<GeminiModelAPI[]> {
  return apiRequest<GeminiModelAPI[]>("/gemini/models", { method: "POST", body: { api_key: apiKey } });
}

export async function geminiChatStatus(): Promise<{ configured: boolean; count: number }> {
  return apiRequest("/gemini/status");
}

export async function geminiChat(
  message: string,
  history: { role: string; content: string }[],
  accountId?: number,
  pageContext?: string,
): Promise<{ response: string }> {
  return apiRequest<{ response: string }>("/gemini/chat", {
    method: "POST",
    body: { message, history, account_id: accountId, page_context: pageContext },
  });
}

export async function geminiDailyReport(): Promise<{ response: string; spend_today: number }> {
  return apiRequest<{ response: string; spend_today: number }>("/gemini/daily-report", {
    method: "POST",
  });
}

export interface AiAction {
  action: string;
  entity_id: string;
  entity_type: string;
  entity_name: string;
  value?: number;
  current_budget?: number;
  metrics?: Record<string, number>;
}

export async function executeAiAction(data: AiAction): Promise<{ status: string; message: string }> {
  return apiRequest<{ status: string; message: string }>("/campaigns/ai-action", {
    method: "POST",
    body: data,
  });
}

// ─── AI Training ──────────────────────────────────────────────────────

export interface AiTrainingLevel {
  count: number;
  percentage: number;
  level: string;
  max_records: number;
}

export async function fetchAiTrainingLevel(): Promise<AiTrainingLevel> {
  return apiRequest<AiTrainingLevel>("/ai/training-level");
}
