import crypto from "node:crypto";

// Käufer-E-Mails werden ausschließlich als HMAC-SHA256-Hash mit serverseitigem
// Pepper verarbeitet. Klartext-E-Mails dürfen weder gespeichert noch geloggt
// werden.
export function hashEmail(email, pepper) {
  if (!pepper) throw new Error("AFFILIATE_EMAIL_PEPPER_MISSING");
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized) return null;
  return crypto.createHmac("sha256", pepper).update(normalized).digest("hex");
}
