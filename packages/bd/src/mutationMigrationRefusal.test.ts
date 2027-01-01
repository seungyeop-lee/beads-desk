import { expect, test } from "vitest";
import { fakeBdWorkspace } from "./fakeBd.testkit";
import {
  claimIssue,
  closeAsReplaced,
  closeIssue,
  createIssue,
  updateIssueFields,
} from "./mutations";

const fakeBd = fakeBdWorkspace("beads-desk-migration-refusal-");

// bd는 명령을 실행하기 전에 DB를 열다가 거절하므로, 어떤 쓰기든 같은 JSON으로 실패합니다.
const REFUSALS = [
  {
    database: "일반 DB",
    refusal: "migrate-consent-error.json",
    error: {
      message:
        "database schema is at v66; this bd requires v74 (8 pending migration(s)), and bd no longer migrates a database without explicit consent",
      exitCode: 1,
      schemaMigration: { kind: "plain", databaseVersion: 66, bdVersion: 74 },
    },
  },
  {
    database: "shared server",
    refusal: "shared-migrate-gate-error.json",
    error: {
      message:
        "refusing to auto-apply 1 pending schema migration to a shared server database (v74 -> v75): migrating would lock out every co-resident bd client still on the old schema (#5920)",
      exitCode: 1,
      schemaMigration: { kind: "sharedServer", databaseVersion: 74, bdVersion: 75 },
    },
  },
  {
    database: "proxied server",
    refusal: "proxied-migrate-gate-error.json",
    error: {
      message:
        "refusing to auto-apply 1 pending schema migration to a shared server database (v74 -> v75): migrating would lock out every co-resident bd client still on the old schema (#5920)",
      exitCode: 1,
      schemaMigration: {
        kind: "other",
        databaseVersion: 74,
        bdVersion: 75,
        docsUrl:
          "https://github.com/gastownhall/beads/blob/main/docs/getting-started/upgrading.md#shared-servers",
      },
    },
  },
];

// bd supersede는 거절 JSON 뒤에도 명령 도움말을 붙입니다.
const USAGE = "Error: exit code 1\nUsage:\n  bd supersede <id> --with <new> [flags]";

const WRITES = [
  {
    write: "만들기",
    run: () => createIssue(fakeBd.workDir, { title: "New" }),
    args: "create --json --title=New",
    after: "",
  },
  {
    write: "닫기",
    run: () => closeIssue(fakeBd.workDir, "demo-1", { reason: "" }),
    args: "close --json --suggest-next -- demo-1",
    after: "",
  },
  {
    write: "수정",
    run: () => updateIssueFields(fakeBd.workDir, "demo-1", { title: "New" }),
    args: "update --title=New --json -- demo-1",
    after: "",
  },
  {
    write: "가져가기",
    run: () => claimIssue(fakeBd.workDir, "demo-1"),
    args: "update --claim --json -- demo-1",
    after: "",
  },
  {
    write: "supersede",
    run: () => closeAsReplaced(fakeBd.workDir, "demo-1", "supersede", "demo-2"),
    args: "supersede --with=demo-2 --json -- demo-1",
    after: USAGE,
  },
];

test.each(
  REFUSALS.flatMap((refused) => WRITES.map((attempted) => Object.assign({}, refused, attempted))),
)(
  "$database, $write: migration 거절로 실패하면 거절 종류와 error 문장만 돌려준다",
  async ({ refusal, error, run, args, after }) => {
    const report = await fakeBd.fixture(refusal);
    await fakeBd.useFakeBd({ [args]: { stderr: `${report}${after}`, code: 1 } });

    expect(await run()).toStrictEqual({ ok: false, error });
  },
);
