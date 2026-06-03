// domain/auth/authRepository.ts

import { type AuthSession, type SessionUser } from "@/domain/auth/types";
import { type AuthApi } from "@/services/api/authApi";
import { type AuthStorage } from "@/services/storage/authStorage";

const TEMPORARY_PROFILE_NAME_KEY = "temporaryProfileName";

function getStringField(source: SessionUser = {}, keys: string[]) {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return "";
}

function getResolvedUserName(
  sessionUser: SessionUser = {},
  verifiedUser: SessionUser = {},
) {
  const sessionName =
    getStringField(sessionUser, [
      "name",
      "nombre",
      "displayName",
      "fullName",
    ]) ||
    `${getStringField(sessionUser, ["firstName", "nombre"])} ${getStringField(sessionUser, ["lastName", "apellido"])}`.trim();

  if (sessionName) return sessionName;

  const verifiedName =
    getStringField(verifiedUser, [
      "name",
      "nombre",
      "displayName",
      "fullName",
    ]) ||
    `${getStringField(verifiedUser, ["firstName", "nombre"])} ${getStringField(verifiedUser, ["lastName", "apellido"])}`.trim();

  if (verifiedName) return verifiedName;

  const fallbackEmail =
    getStringField(verifiedUser, ["email"]) ||
    getStringField(sessionUser, ["email"]);

  return fallbackEmail ? fallbackEmail.split("@")[0] : "";
}

function normalizeSessionUser(
  sessionUser: SessionUser = {},
  verifiedUser: SessionUser = {},
): SessionUser {
  const fallbackEmail =
    getStringField(verifiedUser, ["email"]) ||
    getStringField(sessionUser, ["email"]);

  const verificationFlags = [
    verifiedUser.isVerified,
    verifiedUser.verified,
    verifiedUser.emailVerified,
    sessionUser.isVerified,
    sessionUser.verified,
    sessionUser.emailVerified,
  ];
  const resolvedVerification = verificationFlags.find(
    (value) => typeof value === "boolean",
  );

  return {
    ...sessionUser,
    id: sessionUser.id || verifiedUser.sub || null,
    sub: verifiedUser.sub || sessionUser.sub || sessionUser.id || null,
    email: fallbackEmail,
    name: getResolvedUserName(sessionUser, verifiedUser),
    isVerified: resolvedVerification,
    [TEMPORARY_PROFILE_NAME_KEY]: getStringField(sessionUser, [
      TEMPORARY_PROFILE_NAME_KEY,
    ]),
  };
}

function buildUnifiedSession(
  sessionLike: AuthSession,
  verifiedUser: SessionUser = {},
): AuthSession {
  const accessToken =
    sessionLike.c1AccessToken || sessionLike.accessToken || "";
  const refreshToken =
    sessionLike.c1RefreshToken ||
    sessionLike.refreshToken ||
    sessionLike.c2RefreshToken ||
    "";

  return {
    ...sessionLike,
    accessToken,
    refreshToken,
    c1AccessToken: accessToken,
    c1RefreshToken: refreshToken,
    c2AccessToken: accessToken,
    c2RefreshToken: refreshToken,
    user: normalizeSessionUser(
      (sessionLike.user ?? {}) as SessionUser,
      verifiedUser,
    ),
  };
}

async function hydrateSession(
  api: AuthApi,
  session: AuthSession,
): Promise<AuthSession> {
  const accessToken = session.c1AccessToken || session.accessToken;

  if (!accessToken) {
    throw new Error("Session without access token");
  }

  const verification = await api.verifyToken(accessToken);
  return buildUnifiedSession(session, verification?.user ?? {});
}

export type AuthRepository = ReturnType<typeof createAuthRepository>;

export function createAuthRepository(api: AuthApi, storage: AuthStorage) {
  async function restoreSession(): Promise<AuthSession | null> {
    const stored = await storage.getSession();
    const storedAccessToken = stored?.c1AccessToken || stored?.accessToken;

    console.log(
      "🔐 restoreSession — hasStored:",
      Boolean(stored),
      "hasToken:",
      Boolean(storedAccessToken),
    );

    if (!stored || !storedAccessToken) return null;

    try {
      const hydrated = await hydrateSession(api, stored);
      await storage.setSession(hydrated);
      console.log("🔐 restoreSession — hydrated from accessToken ✅");
      return hydrated;
    } catch {
      const refreshToken =
        stored.c1RefreshToken || stored.refreshToken || stored.c2RefreshToken;

      if (!refreshToken) {
        await storage.clearSession();
        console.log("🔐 restoreSession — no refresh token, cleared ❌");
        return null;
      }

      try {
        const refreshed = await api.refresh(refreshToken);
        console.log("🔐 restoreSession — refreshed ✅", {
          hasNewToken: Boolean(refreshed.accessToken),
        });
        const hydrated = await hydrateSession(
          api,
          buildUnifiedSession({
            ...stored,
            c1AccessToken: refreshed.accessToken,
            c1RefreshToken: refreshed.refreshToken || refreshToken,
            accessToken: refreshed.accessToken,
            refreshToken: refreshed.refreshToken || refreshToken,
            user: refreshed.user || stored.user,
          }),
        );
        await storage.setSession(hydrated);
        return hydrated;
      } catch {
        console.log("🔐 restoreSession — refresh also failed:");
        await storage.clearSession();
        return null;
      }
    }
  }

  async function login(
    credentials: Record<string, unknown>,
  ): Promise<AuthSession> {
    const response = await api.login(credentials);

    if (!response?.accessToken) {
      throw new Error("Respuesta de login sin accessToken.");
    }

    const hydrated = await hydrateSession(
      api,
      buildUnifiedSession({
        accessToken: response.accessToken,
        refreshToken: response.refreshToken || "",
        c1AccessToken: response.accessToken,
        c1RefreshToken: response.refreshToken || "",
        user: response.user || { email: credentials.email as string },
      }),
    );

    await storage.setSession(hydrated);
    return hydrated;
  }

  async function signup(payload: Record<string, unknown>): Promise<{
    response: Awaited<ReturnType<AuthApi["signup"]>>;
    session: AuthSession | null;
  }> {
    const response = await api.signup(payload);

    if (!response?.accessToken) {
      return { response, session: null };
    }

    const hydrated = await hydrateSession(
      api,
      buildUnifiedSession({
        accessToken: response.accessToken,
        refreshToken: response.refreshToken || "",
        c1AccessToken: response.accessToken,
        c1RefreshToken: response.refreshToken || "",
        user: {
          ...(response.user || {}),
          name:
            getStringField((response.user ?? {}) as SessionUser, [
              "name",
              "nombre",
            ]) || (payload.name as string),
          email:
            getStringField((response.user ?? {}) as SessionUser, ["email"]) ||
            (payload.email as string),
          [TEMPORARY_PROFILE_NAME_KEY]: String(payload.name || "").trim(),
        },
      }),
    );

    await storage.setSession(hydrated);
    return { response, session: hydrated };
  }

  async function refreshSession(current: AuthSession): Promise<AuthSession> {
    const hydrated = await hydrateSession(api, current);
    await storage.setSession(hydrated);
    return hydrated;
  }

  async function logout(accessToken: string): Promise<void> {
    try {
      await api.logout(accessToken);
    } catch {
      // Si el backend falla, igual limpiamos la sesión local.
    } finally {
      await storage.clearSession();
    }
  }

  return {
    restoreSession,
    login,
    signup,
    refreshSession,
    logout,
  };
}
