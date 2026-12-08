import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  filters: [],
  members: [],
  error: null,
}));

vi.mock("../../app/api/_lib/server.js", () => ({
  supabaseAdmin: () => ({
    from(table) {
      expect(table).toBe("team_members");
      const chain = {
        select(value) {
          state.fields = value;
          return chain;
        },
        eq(column, value) {
          state.filters.push([column, value]);
          return chain;
        },
        then(resolve, reject) {
          return Promise.resolve({ data: state.members, error: state.error })
            .then(resolve, reject);
        },
      };
      return chain;
    },
  }),
  json: (body, status = 200) => Response.json(body, { status }),
}));

import { GET } from "../../app/api/form-team-members/route.js";

describe("GET /api/form-team-members", () => {
  beforeEach(() => {
    state.filters = [];
    state.error = null;
    state.members = [{
      id: "coach-1",
      active: true,
      role: "therapist",
      available_for_intake: true,
      profile_name: "Synthetic Coach",
      profile_role: "Coach",
      profile_calendar_mode: "proposal",
      profile_keywords: ["stress"],
    }];
  });

  it("returns only active therapists accepting new clients", async () => {
    const response = await GET();
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(state.filters).toEqual([
      ["active", true],
      ["role", "therapist"],
      ["available_for_intake", true],
    ]);
    expect(result.members).toHaveLength(1);
    expect(result.members[0]).toMatchObject({
      id: "coach-1",
      available_for_intake: true,
    });
    expect(result.members[0]).not.toHaveProperty("email");
  });

  it("fails closed when the directory query fails", async () => {
    state.error = { code: "SYNTHETIC_DB_ERROR" };

    const response = await GET();

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "TEAM_MEMBERS_LOAD_FAILED",
    });
  });
});