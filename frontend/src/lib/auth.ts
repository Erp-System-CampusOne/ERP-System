export const AUTH_TOKEN_KEY = 'campusone_jwt_token';
export const AUTH_USER_KEY = 'campusone_user';

export function getStoredAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(AUTH_TOKEN_KEY);
}
