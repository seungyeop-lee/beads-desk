import { expect, test } from "vitest";
import { pendingSchemaMigration } from "./schemaMigration";

// 아래 원문은 bd 1.4.0이 schema v66 DB를 열며 남긴 실패 이유입니다.
const READ_ONLY_REFUSAL =
  "Error: failed to open database: schema version mismatch: database is at v66, binary expects v74; bd does not migrate a database without explicit consent — run `bd migrate schema` in that workspace to migrate, keep using a bd release that matches schema v66, or set BD_IGNORE_SCHEMA_SKEW=1 to open it anyway (queries that need what the pending migrations add still fail)\n";
// --json 명령은 stderr에 JSON으로 거절하고, 이 해석에는 그 error 필드만 넘어옵니다(src/fixtures/migrate-consent-error.json).
const CONSENT_JSON_ERROR =
  "database schema is at v66; this bd requires v74 (8 pending migration(s)), and bd no longer migrates a database without explicit consent";
const CONSENT_REFUSAL = `This database is at schema v66; this bd release uses schema v74.
bd no longer upgrades a database automatically (see the release notes).

  To upgrade this database (one-way; older bd releases cannot read it):
      bd migrate schema

  To keep the current schema, keep using the bd release that created it.

  Scripted/CI consent: BD_ALLOW_MIGRATE=1 bd <command>
`;

test("server mode에서 이전 schema DB를 읽기 전용으로 열다 거절한 원문에서 DB와 bd의 schema 버전을 꺼낸다", () => {
  expect(pendingSchemaMigration(READ_ONLY_REFUSAL)).toEqual({ databaseVersion: 66, bdVersion: 74 });
});

test("--json 명령이 migration 동의를 요구하며 거절한 JSON의 error 필드에서 두 schema 버전을 꺼낸다", () => {
  expect(pendingSchemaMigration(CONSENT_JSON_ERROR)).toEqual({
    databaseVersion: 66,
    bdVersion: 74,
  });
});

test("--json 없는 명령이 migration 동의를 요구하며 거절한 원문에서 두 schema 버전을 꺼낸다", () => {
  expect(pendingSchemaMigration(CONSENT_REFUSAL)).toEqual({ databaseVersion: 66, bdVersion: 74 });
});

test.each([
  ["schema와 관계없는 오류", "Error: issue not found: bd-1"],
  [
    "DB가 bd보다 새로운 경우",
    "schema version mismatch: database is at v80, binary knows up to v74 (6 migrations ahead)\n\n  Your bd binary is stale.",
  ],
  [
    "Dolt remote와 동기화하는 DB라서 bd가 다른 migration 절차를 안내하는 경우",
    "schema version mismatch: database is at v66, binary expects v74; bd does not migrate a database without explicit consent — this proxied-server workspace's database syncs with a Dolt remote, so the bare `bd migrate schema` refuses here: run `bd migrate schema --force` on ONE clone of that remote only",
  ],
  [
    "gateway 서버가 schema를 관리하는 경우",
    "schema version mismatch: database is at v66, binary expects v74; the gateway server owns this database's schema and bd never migrates it — ask the server administrator to upgrade the database",
  ],
])("%s에는 bd migrate schema로 풀리는 거절이 아니므로 null을 돌려준다", (_case, message) => {
  expect(pendingSchemaMigration(message)).toBeNull();
});
