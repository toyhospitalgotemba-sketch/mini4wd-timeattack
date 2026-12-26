import { backend } from "../data/index.js";

const ADMIN_PIN = "5108";
const KEY = "m4wd-admin";

export function hasAdminSession() {
  try { return sessionStorage.getItem(KEY) === "1"; } catch { return false; }
}

export async function unlockAdmin(pin) {
  let ok = false;
  try {
    ok = await backend.verifyAdminPin(pin);
  } catch {
    // SQLを実行する前だけ、今までの番号で開けるようにする。
    ok = pin === ADMIN_PIN;
  }
  if (!ok) return false;
  try { sessionStorage.setItem(KEY, "1"); } catch { /* そのまま続ける */ }
  return true;
}

export async function changeAdminPin(currentPin, newPin) {
  return backend.changeAdminPin(currentPin, newPin);
}

export function lockAdmin() {
  try { sessionStorage.removeItem(KEY); } catch { /* そのまま続ける */ }
}
