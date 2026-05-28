// domain/auth/types.ts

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
