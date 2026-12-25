const ADMIN_PIN = "5108";
const KEY = "m4wd-admin";

export function hasAdminSession() {
  try { return sessionStorage.getItem(KEY) === "1"; } catch { return false; }
}

export function unlockAdmin(pin) {
  if (pin !== ADMIN_PIN) return false;
  try { sessionStorage.setItem(KEY, "1"); } catch { /* そのまま続ける */ }
  return true;
}

export function lockAdmin() {
  try { sessionStorage.removeItem(KEY); } catch { /* そのまま続ける */ }
}
