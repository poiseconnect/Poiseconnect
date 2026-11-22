import { describe, expect, it } from "vitest";
import {
  computeEarnedEntry,
  computeReversalEntry,
  orderDateInVienna,
  resolveRatePercent,
} from "../../app/lib/affiliate/ledger.js";

describe("orderDateInVienna", () => {
  it("löst UTC-Zeitpunkte als Europe/Vienna-Kalendertag auf", () => {
    // 30.09. 22:30 UTC ist bereits der 1.10. in Wien (CEST).
    expect(orderDateInVienna("2026-09-30T22:30:00Z")).toBe("2026-10-01");
    expect(orderDateInVienna("2026-09-30T21:59:00Z")).toBe("2026-09-30");
    expect(orderDateInVienna("kein-datum")).toBe(null);
  });
});

describe("resolveRatePercent", () => {
  const periods = [
    { rate_percent: "10.00", valid_from: "2026-01-01" },
    { rate_percent: "12.50", valid_from: "2026-10-01" },
  ];

  it("wählt den jüngsten Satz mit valid_from <= Bestelldatum", () => {
    expect(resolveRatePercent(periods, "2026-09-30")).toBe(10);
    expect(resolveRatePercent(periods, "2026-10-01")).toBe(12.5);
    expect(resolveRatePercent(periods, "2027-03-15")).toBe(12.5);
  });

  it("liefert null statt stillem Default, wenn kein Satz gilt", () => {
    expect(resolveRatePercent(periods, "2025-12-31")).toBe(null);
    expect(resolveRatePercent([], "2026-10-01")).toBe(null);
    expect(resolveRatePercent(periods, null)).toBe(null);
  });
});

describe("computeEarnedEntry", () => {
  it("berechnet die Provision centgenau", () => {
    expect(
      computeEarnedEntry({ orderTotal: "99.99", ratePercent: 12.5, currency: "EUR" })
    ).toEqual({
      entry_type: "earned",
      rate_percent_snapshot: 12.5,
      base_amount: 99.99,
      amount: 12.5,
      currency: "EUR",
    });
  });

  it("blockiert ohne gültigen Satz sichtbar", () => {
    expect(computeEarnedEntry({ orderTotal: 100, ratePercent: null })).toEqual({
      error: "COMMISSION_RATE_UNAVAILABLE",
    });
    expect(computeEarnedEntry({ orderTotal: -1, ratePercent: 10 })).toEqual({
      error: "INVALID_BASE_AMOUNT",
    });
  });
});

describe("computeReversalEntry", () => {
  const earned = {
    entry_type: "earned",
    rate_percent_snapshot: 10,
    base_amount: 100,
    amount: 10,
    currency: "EUR",
  };

  it("bucht Teil-Rückerstattungen anteilig zurück", () => {
    expect(
      computeReversalEntry({ earnedEntry: earned, refundAmount: 25, orderTotal: 100 })
    ).toMatchObject({ entry_type: "reversal", amount: -2.5, base_amount: 25 });
  });

  it("kappt mehrfache Rückbuchungen auf den verbleibenden Provisionsbetrag", () => {
    const second = computeReversalEntry({
      earnedEntry: earned,
      refundAmount: 90,
      orderTotal: 100,
      alreadyReversed: -2.5,
    });
    expect(second.amount).toBe(-7.5);

    const exhausted = computeReversalEntry({
      earnedEntry: earned,
      refundAmount: 10,
      orderTotal: 100,
      alreadyReversed: -10,
    });
    expect(exhausted).toBe(null);
  });

  it("weist ungültige Eingaben ab", () => {
    expect(
      computeReversalEntry({ earnedEntry: earned, refundAmount: 0, orderTotal: 100 })
    ).toEqual({ error: "INVALID_REFUND_AMOUNT" });
    expect(
      computeReversalEntry({ earnedEntry: earned, refundAmount: 10, orderTotal: 0 })
    ).toEqual({ error: "INVALID_BASE_AMOUNT" });
  });
});
