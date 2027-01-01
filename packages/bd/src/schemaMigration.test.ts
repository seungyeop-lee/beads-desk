import { expect, test } from "vitest";
import { pendingSchemaMigration } from "./schemaMigration";

// 아래 원문은 bd 1.4.0이 schema v66 DB를 열며 남긴 실패 이유입니다.
const CONSENT_REFUSAL = `This database is at schema v66; this bd release uses schema v74.
bd no longer upgrades a database automatically (see the release notes).

  To upgrade this database (one-way; older bd releases cannot read it):
      bd migrate schema

  To keep the current schema, keep using the bd release that created it.

  Scripted/CI consent: BD_ALLOW_MIGRATE=1 bd <command>
`;

/** bd가 그 DB에서 실행할 수 있다고 알린 명령이 commands인 선택지입니다. bd는 DB를 그대로 두는 선택지도 명령 없이 함께 줍니다. */
function offering(...commands: string[]) {
  return [
    { id: "keep", commands: [] },
    { id: "migrate", commands },
  ];
}

test.each([
  ["원래 문장", "database schema is at v66; this bd requires v74 (8 pending migration(s))", 66, 74],
  ["다른 버전과 문장", "this database needs an operator decision", 81, 90],
])(
  "migrate_consent 필드가 있으면 error 문장과 관계없이 일반 DB의 거절로 읽는다(%s)",
  (_case, error, current, required) => {
    const fields = {
      error,
      migrate_consent: {
        current_version: current,
        required_version: required,
        options: offering("bd migrate schema"),
      },
    };

    expect(pendingSchemaMigration(error, fields)).toEqual({
      kind: "plain",
      databaseVersion: current,
      bdVersion: required,
    });
  },
);

test.each([
  ["원래 문장", "refusing to auto-apply 1 pending schema migration to a shared server", 74, 75],
  ["다른 버전과 문장", "other clients still use this database", 81, 90],
])(
  "remote_migrate_gate의 decision이 shared-no-remote이면 error 문장과 관계없이 shared server의 거절로 읽는다(%s)",
  (_case, error, current, latest) => {
    const fields = {
      error,
      remote_migrate_gate: {
        current_version: current,
        latest_version: latest,
        decision: "shared-no-remote",
        docs: "https://example.com/upgrading#shared-servers",
        options: offering("bd migrate schema"),
      },
    };

    expect(pendingSchemaMigration(error, fields)).toEqual({
      kind: "sharedServer",
      databaseVersion: current,
      bdVersion: latest,
    });
  },
);

test.each([
  ["adopt", { decision: "adopt" }, 74, 75],
  ["adopt-ff", { decision: "adopt-ff" }, 74, 75],
  ["fork-skew", { decision: "fork-skew" }, 74, 75],
  ["값이 없음", {}, 74, 75],
  ["처음 보는 값", { decision: "quorum-lost" }, 74, 75],
  ["버전이 다름", { decision: "adopt" }, 81, 90],
])(
  "remote_migrate_gate가 그 밖의 거절이면 두 schema 버전과 bd 문서 주소를 읽는다(decision: %s)",
  (_case, decision, current, latest) => {
    const error = "1 pending schema migration(s) and a configured remote";
    const docs = "https://example.com/upgrading#remote-backed";
    const fields = {
      error,
      remote_migrate_gate: {
        ...decision,
        current_version: current,
        latest_version: latest,
        docs,
      },
    };

    expect(pendingSchemaMigration(error, fields)).toEqual({
      kind: "other",
      databaseVersion: current,
      bdVersion: latest,
      docsUrl: docs,
    });
  },
);

test.each([
  ["proxied server처럼 --force를 붙인 명령만 있음", offering("bd migrate schema --force")],
  ["선택지가 없음", undefined],
])(
  "decision이 shared-no-remote라도 선택지에 bd migrate schema가 그대로 있지 않으면 그 밖의 거절로 읽는다(%s)",
  (_case, options) => {
    const docs = "https://example.com/upgrading#shared-servers";
    const fields = {
      error: "refusing to auto-apply 1 pending schema migration to a shared server",
      remote_migrate_gate: {
        current_version: 74,
        latest_version: 75,
        decision: "shared-no-remote",
        docs,
        options,
      },
    };

    expect(pendingSchemaMigration(fields.error, fields)).toEqual({
      kind: "other",
      databaseVersion: 74,
      bdVersion: 75,
      docsUrl: docs,
    });
  },
);

test("migrate_consent의 선택지에 bd migrate schema가 없고 문서 주소도 없으면, error 문장이 일반 DB의 거절과 같아도 null을 돌려준다", () => {
  const error =
    "database schema is at v66; this bd requires v74 (8 pending migration(s)), and bd no longer migrates a database without explicit consent";
  const fields = {
    error,
    migrate_consent: {
      current_version: 66,
      required_version: 74,
      options: offering("bd migrate schema --force"),
    },
  };

  expect(pendingSchemaMigration(error, fields)).toBeNull();
});

test("--json 없는 명령이 migration 동의를 요구하며 거절한 원문에서 두 schema 버전을 꺼낸다", () => {
  expect(pendingSchemaMigration(CONSENT_REFUSAL, null)).toEqual({
    kind: "plain",
    databaseVersion: 66,
    bdVersion: 74,
  });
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
  expect(pendingSchemaMigration(message, null)).toBeNull();
});
