// Reine Attributionslogik: ermittelt aus einem konsolidierten Bestellzustand
// den zugehörigen Empfehlungslink. Erzeugt im Shadow-Modus ausschließlich
// Kandidaten – niemals Provisionen oder Belohnungen.

export const ATTRIBUTION_SOURCES = {
  CART_ATTRIBUTE: "cart_attribute",
  DISCOUNT_CODE: "discount_code",
};

// Vorrangregel (Standard, später administrativ konfigurierbar):
// 1. Cart-Attribut (?ref → poise_ref), 2. persönlicher Rabattcode.
export function resolveAttribution({ orderRow, linksByCode }) {
  if (!orderRow) return null;

  const candidates = [];

  if (orderRow.ref_code) {
    const link = linksByCode.get(orderRow.ref_code);
    if (link) {
      candidates.push({
        link,
        source: ATTRIBUTION_SOURCES.CART_ATTRIBUTE,
      });
    }
  }

  for (const code of orderRow.discount_codes || []) {
    const link = linksByCode.get(String(code).trim().toLowerCase());
    if (link) {
      candidates.push({ link, source: ATTRIBUTION_SOURCES.DISCOUNT_CODE });
    }
  }

  const chosen = candidates.find((c) => c.link.active !== false);
  if (!chosen) return null;

  const rejection = checkRejection({ orderRow, link: chosen.link });

  return {
    linkId: chosen.link.id,
    program: chosen.link.program,
    source: chosen.source,
    status: rejection ? "rejected" : "candidate",
    rejectionReason: rejection,
  };
}

// Regeln, die eine Zuordnung sofort ablehnen. Weitere Prüfungen
// (Erstbestellung, Wartefrist) folgen in der Bestätigungsphase.
function checkRejection({ orderRow, link }) {
  if (
    link.program === "referral" &&
    link.referral_customer_email_hash &&
    orderRow.buyer_email_hash &&
    link.referral_customer_email_hash === orderRow.buyer_email_hash
  ) {
    return "SELF_REFERRAL";
  }
  return null;
}

// Sammelt alle Codes, die für den Link-Lookup relevant sind.
export function collectLookupCodes(orderRow) {
  const codes = new Set();
  if (orderRow?.ref_code) codes.add(orderRow.ref_code);
  for (const code of orderRow?.discount_codes || []) {
    const normalized = String(code).trim().toLowerCase();
    if (normalized) codes.add(normalized);
  }
  return Array.from(codes);
}
