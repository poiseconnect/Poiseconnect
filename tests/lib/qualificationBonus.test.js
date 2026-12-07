import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  calculateThemeScore,
  calculateFinalCoachScore,
} from "../../app/lib/qualificationBonus.js";

describe("thematic orientation", () => {
  it("orders only by summed selected theme weights", () => {
    expect(calculateThemeScore(["stress"], { stress: 5 })).toBe(5);
    expect(calculateThemeScore(["stress"], { stress: 2 })).toBe(2);
  });

  it("keeps coaches without a selected theme match selectable", () => {
    const result = calculateFinalCoachScore({
      selectedThemes: ["stress"],
      themeScores: { angst: 0 },
    });
    expect(result.isVisible).toBe(true);
    expect(result.finalScore).toBe(0);
  });

  it("ignores Leidensdruck, Diagnose and qualification data", () => {
    const result = calculateFinalCoachScore({
      selectedThemes: ["stress"],
      themeScores: { stress: 5 },
      leidensdruck: "sehr hoch",
      diagnose: "ja",
      qualificationLevel: 1,
    });
    expect(result.finalScore).toBe(5);
    expect(result.qualificationBonus).toBe(0);
  });

  it("contains no ranking bonuses in the active page path", () => {
    const source = readFileSync(
      new URL("../../app/page-client.jsx", import.meta.url),
      "utf8"
    );
    expect(source).not.toMatch(/getWeightedQualificationBonus/);
    expect(source).not.toMatch(/AUSBILDUNGS_BONUS/);
    expect(source).not.toMatch(/_qualificationBonus/);
    expect(source).not.toMatch(/_roleBonus/);
  });
});
