import { getCookie, removeCookie } from "@/lib/cookies";
import { rememberReturn } from "@/lib/return-to";
import { getMockData } from "./mockInterceptor";

const API_BASE_URL = import.meta.env.VITE_API_URL || "/api";

/** Evita múltiplos redirects simultâneos de 401 */
let isRedirecting = false;

interface RequestOptions {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
}

export class ApiRequestError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const urlParams = new URLSearchParams(window.location.search);
  const isMockUrl = urlParams.get("mock") === "true";
  
  if (isMockUrl) {
    sessionStorage.setItem("mock_mode", "true");
  } else if (urlParams.get("mock") === "false") {
    sessionStorage.removeItem("mock_mode");
  }
  
  const isMock = sessionStorage.getItem("mock_mode") === "true";

  const isAuth = ["/login", "/setup", "/setup/status"].includes(endpoint) || endpoint.startsWith("/setup/invite/");
  if (isMock && !isAuth) {
    const mockData = await getMockData(endpoint, options);
    if (mockData !== undefined) return mockData as T;
    throw new Error("Esta operação está indisponível no modo de teste.");
  }

  const { method = "GET", body, headers = {} } = options;

  const config: RequestInit = {
    method,
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
  };

  if (body) {
    config.body = JSON.stringify(body);
  }

  const token = getCookie("access_token");
  if (token) {
    (config.headers as Record<string, string>)["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, config);

  if (!response.ok) {
    if (response.status === 401 && endpoint !== "/login") {
      removeCookie("access_token");
      localStorage.removeItem("user");

      // Evitar loop infinito — só redireciona se não estiver já redirecionando
      // e se não estiver em /login ou /setup
      const currentPath = window.location.pathname;
      if (!isRedirecting && currentPath !== "/login" && currentPath !== "/setup") {
        isRedirecting = true;
        rememberReturn(currentPath + window.location.search);
        window.location.replace("/login");
      }

      throw new Error("Sessão expirada");
    }

    const error = await response.json().catch(() => ({ detail: "Request failed" }));
    const errorMsg = error.detail || "Request failed";

    if (
      typeof errorMsg === "string" &&
      (errorMsg.includes("API access blocked") || errorMsg.includes("OAuthException"))
    ) {
      // Importação dinâmica para não quebrar ciclo ou dependemos de toast importado em cima
      import("sonner").then(({ toast }) => {
        toast.error("Acesso à API Bloqueado", {
          description: "Você precisa acessar o Business Manager (BM), ir em Apps e abrir o dashboard do app para resolver o erro, ou verificar se há restrições na sua conta de anúncios.",
          duration: 10000,
        });
      });
    }

    throw new ApiRequestError(errorMsg, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

