// services/apiServices.ts

import AsyncStorage from "@react-native-async-storage/async-storage";

import { resolveConfig } from "@/services/config";

export type ApiBaseUrl = "auth" | "pvp" | "pvp-auth" | "pvp-webhook";

export type SessionUser = {
  id?: string | number | null;
  sub?: string | number | null;
  email?: string;
  name?: string;
  isVerified?: boolean;
  verified?: boolean;
  emailVerified?: boolean;
  [key: string]: unknown;
};

export type AuthSession = {
  accessToken?: string;
  refreshToken?: string;
  c1AccessToken?: string;
  c1RefreshToken?: string;
  c2AccessToken?: string;
  c2RefreshToken?: string;
  user?: SessionUser | null;
  [key: string]: unknown;
};

export type AuthTokensResponse = {
  accessToken?: string;
  refreshToken?: string;
  user?: SessionUser;
  [key: string]: unknown;
};

export type VerifyTokenResponse = {
  user?: SessionUser;
  [key: string]: unknown;
};

export type ApiError = Error & {
  status?: number;
  payload?: unknown;
};

export type RequestFn = typeof request;

export type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  baseUrl?: ApiBaseUrl;
  token?: string | null;
  signal?: AbortSignal;
  keepalive?: boolean;
  headers?: HeadersInit;
  skipAuthRefresh?: boolean;
};

function buildUrl(baseUrl: ApiBaseUrl, path: string) {
  const config = resolveConfig();
  const normalizedPath = String(path || "").replace(/^\/+/, "");

  const resolvedBaseUrl =
    baseUrl === "pvp"
      ? config.PVP_API_BASE_URL
      : baseUrl === "pvp-auth"
        ? config.PVP_AUTH_API_BASE_URL
        : baseUrl === "pvp-webhook"
          ? config.PVP_WEBHOOK_API_BASE_URL
          : config.AUTH_API_BASE_URL;

  return normalizedPath
    ? `${resolvedBaseUrl}/${normalizedPath}`
    : resolvedBaseUrl;
}

function parseResponse(text: string) {
  if (!text) return null;

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function getPayloadErrorMessage(payload: unknown, status: number) {
  function getFriendlyStatusMessage() {
    if (status === 401) {
      return "Tu sesion no es valida o expiro. Inicia sesion nuevamente.";
    }

    if (status === 403) {
      return "La solicitud fue rechazada por el servicio (403). Si estabas iniciando sesion, revisa tu red, VPN o filtros de seguridad.";
    }

    if (status === 502 || status === 503 || status === 504) {
      return "No se pudo comunicar correctamente con el servicio externo. Intenta de nuevo.";
    }

    return `Request failed with status ${status}`;
  }

  if (typeof payload !== "object" || payload === null) {
    return getFriendlyStatusMessage();
  }

  const rawMessage = Reflect.get(payload, "message");

  if (Array.isArray(rawMessage)) {
    const normalized = rawMessage
      .map((item) => String(item).trim())
      .filter(Boolean);

    if (normalized.length) return normalized.join(". ");
  }

  if (rawMessage !== undefined && rawMessage !== null) {
    const message = String(rawMessage).trim();
    if (message) {
      if (/^Request failed with status code \d+$/i.test(message)) {
        return getFriendlyStatusMessage();
      }

      return message;
    }
  }

  return getFriendlyStatusMessage();
}

async function getStoredAccessTokenForBase(baseUrl: ApiBaseUrl) {
  const session = await authStorage.getSession();
  if (!session) return null;

  if (baseUrl === "auth") {
    return session.c1AccessToken || session.accessToken || null;
  }

  if (
    baseUrl === "pvp" ||
    baseUrl === "pvp-auth" ||
    baseUrl === "pvp-webhook"
  ) {
    return session.c2AccessToken || null;
  }

  return null;
}

async function resolveRequestToken(
  baseUrl: ApiBaseUrl,
  explicitToken?: string | null,
) {
  if (!explicitToken) return null;
  return (await getStoredAccessTokenForBase(baseUrl)) || explicitToken;
}

async function performRequest<T>(
  path: string,
  options: RequestOptions = {},
  tokenOverride: string | null = null,
) {
  const method = options.method || "GET";
  const body = options.body;
  const baseUrl = options.baseUrl || "auth";
  const token =
    tokenOverride ?? (await resolveRequestToken(baseUrl, options.token));
  const signal = options.signal;
  const keepalive = Boolean(options.keepalive);
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");

  if (body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(buildUrl(baseUrl, path), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
    keepalive,
  });

  const raw = await response.text();
  const payload = parseResponse(raw);

  if (!response.ok) {
    const error = new Error(
      getPayloadErrorMessage(payload, response.status),
    ) as ApiError;
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return payload as T;
}

async function refreshSessionForBase(baseUrl: ApiBaseUrl) {
  const session = await authStorage.getSession();
  if (!session) return null;

  if (baseUrl === "auth") {
    const refreshToken = session.c1RefreshToken || session.refreshToken;
    if (!refreshToken) return null;

    const refreshed = await performRequest<AuthTokensResponse>("auth/refresh", {
      method: "POST",
      baseUrl: "auth",
      body: { refreshToken },
    });

    const nextSession: AuthSession = {
      ...session,
      accessToken: refreshed.accessToken,
      refreshToken: refreshed.refreshToken || refreshToken,
      c1AccessToken: refreshed.accessToken,
      c1RefreshToken: refreshed.refreshToken || refreshToken,
      user: refreshed.user || session.user,
    };

    await authStorage.setSession(nextSession);
    return nextSession.c1AccessToken || null;
  }

  if (
    baseUrl === "pvp" ||
    baseUrl === "pvp-auth" ||
    baseUrl === "pvp-webhook"
  ) {
    const refreshToken = session.c2RefreshToken;
    if (!refreshToken) return null;

    const refreshed = await performRequest<AuthTokensResponse>("refresh", {
      method: "POST",
      baseUrl: "pvp-auth",
      body: { refreshToken },
    });

    const nextSession: AuthSession = {
      ...session,
      c2AccessToken: refreshed.accessToken,
      c2RefreshToken: refreshed.refreshToken || refreshToken,
      user: refreshed.user || session.user,
    };

    await authStorage.setSession(nextSession);
    return nextSession.c2AccessToken || null;
  }

  return null;
}

export async function request<T = unknown>(
  path: string,
  options: RequestOptions = {},
) {
  const baseUrl = options.baseUrl || "auth";

  try {
    return await performRequest<T>(path, options);
  } catch (error) {
    const requestError = error as ApiError;
    const shouldTryRefresh =
      !options.skipAuthRefresh &&
      requestError.status === 401 &&
      Boolean(options.token);

    if (!shouldTryRefresh) {
      throw error;
    }

    const refreshedToken = await refreshSessionForBase(baseUrl).catch(
      () => null,
    );
    if (!refreshedToken) {
      throw error;
    }

    return performRequest<T>(path, options, refreshedToken);
  }
}

export const authStorage = {
  async getSession() {
    const config = resolveConfig();
    const raw = await AsyncStorage.getItem(config.AUTH_STORAGE_KEY);
    if (!raw) return null;

    try {
      return JSON.parse(raw) as AuthSession;
    } catch {
      return null;
    }
  },

  async setSession(session: AuthSession) {
    const config = resolveConfig();
    await AsyncStorage.setItem(
      config.AUTH_STORAGE_KEY,
      JSON.stringify(session),
    );
  },

  async clearSession() {
    const config = resolveConfig();
    await AsyncStorage.removeItem(config.AUTH_STORAGE_KEY);
  },
};

export const apiClient = {};
