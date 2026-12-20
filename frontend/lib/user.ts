export type User = { name: string; email: string };
const KEY = 'clipsyncai_user';

export function getUser(): User | null {
  try { const u = JSON.parse(localStorage.getItem(KEY) || 'null'); return u && u.name ? u : null; } catch { return null; }
}
export function setUser(u: User) { try { localStorage.setItem(KEY, JSON.stringify(u)); } catch { /* bỏ qua */ } }
export function clearUser() { try { localStorage.removeItem(KEY); } catch { /* bỏ qua */ } }
export const initials = (name: string) => {
  const w = name.trim().split(/\s+/).filter(Boolean);
  return ((w.length > 1 ? w[0][0] + w[w.length - 1][0] : (w[0] || '?').slice(0, 2))).toUpperCase();
};
