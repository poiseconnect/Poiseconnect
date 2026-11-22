// Reine Provisionsberechnung. Diese Funktionen werden im Shadow-Modus NICHT
// vom Webhook-Pfad aufgerufen; sie sind die getestete Grundlage für die
// spätere Live-Phase.

function roundToCents(value) {
  return Math.round(value * 100) / 100;
}

// Bestelldatum als Europe/Vienna-Kalendertag (niemals Server-Zeitzone
// voraussetzen) für die Auflösung historisierter Provisionssätze.
export function orderDateInVienna(occurredAtIso) {
  const parsed = new Date(occurredAtIso);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Vienna",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(parsed);
}

// Wählt den jüngsten Satz mit valid_from <= Bestelldatum. Fehlt ein gültiger
// Satz, wird `null` zurückgegeben: Der Aufrufer muss die Berechnung sichtbar
// blockieren (kein stiller Default – gleiches Prinzip wie
// commission_rate_unavailable in der Coach-Abrechnung).
export function resolveRatePercent(ratePeriods, orderDate) {
  if (!orderDate || !Array.isArray(ratePeriods)) return null;
  const applicable = ratePeriods
    .filter((p) => p && p.valid_from && p.valid_from <= orderDate)
    .sort((a, b) => (a.valid_from < b.valid_from ? 1 : -1));
  const chosen = applicable[0];
  if (!chosen) return null;
  const rate = Number(chosen.rate_percent);
  return Number.isFinite(rate) && rate >= 0 && rate <= 100 ? rate : null;
}

export function computeEarnedEntry({ orderTotal, ratePercent, currency }) {
  const base = Number(orderTotal);
  if (!Number.isFinite(base) || base < 0) {
    return { error: "INVALID_BASE_AMOUNT" };
  }
  // Number(null) wäre 0: fehlende Sätze dürfen nie still als 0 % durchgehen.
  if (ratePercent === null || ratePercent === undefined) {
    return { error: "COMMISSION_RATE_UNAVAILABLE" };
  }
  const rate = Number(ratePercent);
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
    return { error: "COMMISSION_RATE_UNAVAILABLE" };
  }
  return {
    entry_type: "earned",
    rate_percent_snapshot: rate,
    base_amount: roundToCents(base),
    amount: roundToCents((base * rate) / 100),
    currency: currency || null,
  };
}

// Anteilige Rückbuchung bei (Teil-)Rückerstattung; kappt bei vollständiger
// Rückabwicklung auf den verbleibenden Provisionsbetrag.
export function computeReversalEntry({
  earnedEntry,
  refundAmount,
  orderTotal,
  alreadyReversed = 0,
}) {
  const earned = Number(earnedEntry?.amount);
  const refund = Number(refundAmount);
  const total = Number(orderTotal);
  if (!Number.isFinite(earned) || earned < 0) {
    return { error: "INVALID_EARNED_ENTRY" };
  }
  if (!Number.isFinite(refund) || refund <= 0) {
    return { error: "INVALID_REFUND_AMOUNT" };
  }
  if (!Number.isFinite(total) || total <= 0) {
    return { error: "INVALID_BASE_AMOUNT" };
  }

  const proportional = roundToCents((earned * Math.min(refund, total)) / total);
  const remaining = roundToCents(earned - Math.abs(alreadyReversed));
  const reversal = Math.min(proportional, Math.max(remaining, 0));
  if (reversal <= 0) return null;

  return {
    entry_type: "reversal",
    rate_percent_snapshot: earnedEntry.rate_percent_snapshot,
    base_amount: roundToCents(Math.min(refund, total)),
    amount: -reversal,
    currency: earnedEntry.currency || null,
  };
}
