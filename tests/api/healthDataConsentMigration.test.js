import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

describe("health-data consent migration", () => {
  it("is additive and does not default, backfill, or delete existing request data", () => {
    const sql = readFileSync(
      "supabase/migrations/20261017000000_anfrage_health_data_consent.sql",
      "utf8"
    );

    expect(sql).toContain("create table public.anfrage_health_data_consents");
    expect(sql).toContain("request_id uuid");
    expect(sql).toContain("token_hash text not null unique");
    expect(sql).toContain("text_version text not null");
    expect(sql).toContain("granted_at timestamptz not null default now()");
    expect(sql).toContain("revoked_at timestamptz");
    expect(sql).toContain("enable row level security");
    expect(sql).toContain("to service_role");
    expect(sql).not.toMatch(/alter table public\.anfragen/i);
    expect(sql).not.toMatch(/\b(update|delete|insert)\s+into\s+public\.anfragen\b/i);
    expect(sql).not.toMatch(/\btruncate\b/i);
    const scopedSql = readFileSync(
      "supabase/migrations/20261207000000_scoped_intake_consents.sql",
      "utf8"
    );

    expect(scopedSql).toContain("default 'legacy_combined'");
    expect(scopedSql).toContain("add column themen text[] not null default array[]::text[]");
    expect(scopedSql).toContain("themes_udt_name <> '_text'");
    expect(scopedSql).not.toContain("themen jsonb");
    expect(scopedSql).toContain("consent_scope = 'topics'");
    expect(scopedSql).toContain("2026-12-07-topics-v1");
    expect(scopedSql).toContain("consent_scope = 'situation'");
    expect(scopedSql).toContain("2026-12-07-situation-v1");
    expect(scopedSql).toContain("privacy_topic_consent_allows");
    expect(scopedSql).toContain("__topicsAllowed");
    expect(scopedSql).toContain("anfrage_document_acceptances");
    expect(scopedSql).toContain("2026-12-07-v1");
    expect(scopedSql).toContain("revoke all on function public.privacy_grant_intake_consent");
    expect(scopedSql).not.toMatch(/\bupdate\s+public\.anfrage_health_data_consents\s+set\s+consent_scope\s*=/i);
    expect(scopedSql).not.toMatch(/\bupdate\s+public\.anfragen\s+set\s+themen\s*=/i);
    expect(scopedSql).not.toMatch(/\btruncate\b/i);
  });
});
