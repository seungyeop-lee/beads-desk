import { expect, test, vi } from "vitest";
import { fakeBdWorkspace, type FakeResponse } from "./fakeBd.testkit";
import { runBdChecked } from "./runBd";

const fakeBd = fakeBdWorkspace("beads-desk-read-refusal-");

const ASK_KIND = "sql --json SELECT 1";
const UPGRADE_DOCS_URL =
  "https://github.com/gastownhall/beads/blob/main/docs/getting-started/upgrading.md";

test("읽기가 문장으로 거절됐는데 bd sql이 migration 동의를 요구하며 거절하면 일반 DB의 거절로 읽는다", async () => {
  await fakeBd.useFakeBd({
    "list --json": refused(74),
    [ASK_KIND]: await refusedAs("migrate-consent-error.json"),
  });

  expect(await readList()).toStrictEqual(
    failure(sentence(74), { kind: "plain", databaseVersion: 66, bdVersion: 74 }),
  );
});

test("읽기가 문장으로 거절됐는데 bd sql이 shared-no-remote로 거절하면 shared server의 거절로 읽는다", async () => {
  await fakeBd.useFakeBd({
    "list --json": refused(74),
    [ASK_KIND]: await refusedAs("shared-migrate-gate-error.json"),
  });

  expect(await readList()).toStrictEqual(
    failure(sentence(74), { kind: "sharedServer", databaseVersion: 74, bdVersion: 75 }),
  );
});

test("읽기가 문장으로 거절됐는데 bd sql이 remote 때문에 거절하면 그 밖의 거절로 읽고, bd migrate schema를 권하는 문장 대신 bd sql의 error 문장을 담는다", async () => {
  await fakeBd.useFakeBd({
    "list --json": refused(74),
    [ASK_KIND]: await refusedAs("remote-migrate-gate-error.json"),
  });

  expect(await readList()).toStrictEqual(
    failure(
      "refusing to auto-apply 1 pending schema migration to a remote-backed database (v74 -> v75): migrating clones independently forks the schema (#4259)",
      {
        kind: "other",
        databaseVersion: 74,
        bdVersion: 75,
        docsUrl:
          "https://github.com/gastownhall/beads/blob/main/docs/getting-started/upgrading.md#remote-backed-databases-and-multiple-clones",
      },
    ),
  );
});

test("읽기가 문장으로 거절됐는데 bd sql이 proxied server에서 받아 주는 명령만 알려 주면 그 밖의 거절로 읽고, bd migrate schema를 권하는 문장 대신 bd sql의 error 문장을 담는다", async () => {
  await fakeBd.useFakeBd({
    "list --json": refused(74),
    [ASK_KIND]: await refusedAs("proxied-migrate-gate-error.json"),
  });

  expect(await readList()).toStrictEqual(
    failure(
      "refusing to auto-apply 1 pending schema migration to a shared server database (v74 -> v75): migrating would lock out every co-resident bd client still on the old schema (#5920)",
      {
        kind: "other",
        databaseVersion: 74,
        bdVersion: 75,
        docsUrl:
          "https://github.com/gastownhall/beads/blob/main/docs/getting-started/upgrading.md#shared-servers",
      },
    ),
  );
});

test("읽기가 문장으로 거절됐는데 bd sql의 거절 JSON에 권할 명령도 문서 주소도 없으면 종류 없이 bd sql의 error 문장만 담는다", async () => {
  const error = "this database needs an operator decision";
  const report = { error, migrate_consent: { current_version: 74, required_version: 75 } };
  await fakeBd.useFakeBd({
    "list --json": refused(74),
    [ASK_KIND]: { stderr: JSON.stringify(report), code: 1 },
  });

  expect(await readList()).toStrictEqual({ ok: false, error: { message: error, exitCode: 1 } });
});

test.each<[string, FakeResponse]>([
  ["BD_READONLY=1이라서 bd sql도 읽기 전용으로 거절됨", refused(74)],
  [
    "MIGRATION-FREEZE 파일이 있어서 bd가 bd sql을 막음",
    { stderr: "⛔ ERROR: workspace is frozen for migration.", code: 14 },
  ],
  ["bd sql이 다른 이유로 실패함", { stderr: "Error: loading config", code: 1 }],
])(
  "읽기가 문장으로 거절됐는데 bd sql의 거절 JSON을 받지 못하면 그 밖의 거절로 읽고 bd의 업그레이드 문서 주소를 담는다(%s)",
  async (_case, answer) => {
    await fakeBd.useFakeBd({ "list --json": refused(74), [ASK_KIND]: answer });

    expect(await readList()).toStrictEqual(
      failure(sentence(74), {
        kind: "other",
        databaseVersion: 74,
        bdVersion: 75,
        docsUrl: UPGRADE_DOCS_URL,
      }),
    );
  },
);

test("거절 종류를 알아내는 bd sql은 사용자가 migration에 동의해 두었어도 DB를 migration하지 않게 실행한다", async () => {
  const refusal = await fakeBd.fixture("shared-migrate-gate-error.json");
  for (const name of ["BD_ALLOW_MIGRATE", "BD_ALLOW_REMOTE_MIGRATE", "BD_SMART_GATE"]) {
    vi.stubEnv(name, "1");
  }
  // 실제 bd처럼, 세 변수 중 하나라도 꺼져 있지 않으면 DB를 migration하고 성공합니다.
  await fakeBd.useFakeBdScript(`case "$*" in
  "--sandbox list --json") echo '${sentence(74).trimEnd()}' >&2; exit 1;;
  "--sandbox ${ASK_KIND}")
    [ "$BD_ALLOW_MIGRATE$BD_ALLOW_REMOTE_MIGRATE$BD_SMART_GATE" = 000 ] || { echo "[]"; exit 0; }
    cat >&2 <<'REFUSAL'
${refusal}REFUSAL
    exit 1;;
esac`);

  expect(await readList()).toMatchObject({ error: { schemaMigration: { kind: "sharedServer" } } });
});

test("schema가 없는 빈 DB이면 bd sql이 schema를 만들게 되므로 실행하지 않고, 그 밖의 거절로 읽어 bd의 업그레이드 문서 주소를 담는다", async () => {
  await fakeBd.useFakeBd({ "list --json": refused(0) });

  expect(await readList()).toStrictEqual(
    failure(sentence(0), {
      kind: "other",
      databaseVersion: 0,
      bdVersion: 75,
      docsUrl: UPGRADE_DOCS_URL,
    }),
  );
  expect(await fakeBd.callsLog()).not.toContain(" sql ");
});

function readList() {
  return runBdChecked(fakeBd.workDir, ["list", "--json"]);
}

function failure(message: string, schemaMigration: object) {
  return { ok: false, error: { message, exitCode: 1, schemaMigration } };
}

function sentence(databaseVersion: number): string {
  return `Error: failed to open database: schema version mismatch: database is at v${databaseVersion}, binary expects v75; bd does not migrate a database without explicit consent — run \`bd migrate schema\` in that workspace to migrate, keep using a bd release that matches schema v${databaseVersion}, or set BD_IGNORE_SCHEMA_SKEW=1 to open it anyway (queries that need what the pending migrations add still fail)\n`;
}

function refused(databaseVersion: number): FakeResponse {
  return { stderr: sentence(databaseVersion).trimEnd(), code: 1 };
}

async function refusedAs(fixtureName: string): Promise<FakeResponse> {
  return { stderr: await fakeBd.fixture(fixtureName), code: 1 };
}
