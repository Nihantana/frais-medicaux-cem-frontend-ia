import { setApiToken } from '../../../services/api';

const TOKEN_KEY = 'cem.access-token';

export function getAccessToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAccessToken(token: string | null): void {
  if (token === null) localStorage.removeItem(TOKEN_KEY);
  else localStorage.setItem(TOKEN_KEY, token);
  setApiToken(token);
}

export function restoreAccessToken(): string | null {
  const token = getAccessToken();
  setApiToken(token);
  return token;
}

export async function logout(): Promise<void> {
  setAccessToken(null);
}
