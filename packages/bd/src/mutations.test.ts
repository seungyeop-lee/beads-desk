import { describe, expect, test } from "vitest";
import { fakeBdWorkspace } from "./fakeBd.testkit";
import {
  addComment,
  addDependency,
  addLabel,
  claimIssue,
  closeAsReplaced,
  closeIssue,
  createIssue,
  deferIssue,
  deleteIssue,
  dismissHuman,
  removeDependency,
  removeLabel,
  respondToHuman,
  setIssueStatus,
  updateIssueFields,
} from "./mutations";

const fakeBd = fakeBdWorkspace("beads-desk-mutations-");
const { useFakeBd } = fakeBd;

const succeeded = { ok: true, value: null };
// bd 1.4.0은 .beads에 0077 비트가 있으면 명령마다 stderr 앞에 권한 경고를 씁니다.
const PERMISSION_WARNING =
  "Warning: /repo/.beads has permissions 0755 (recommended: 0700). Run: chmod 700 /repo/.beads";

describe("createIssue", () => {
  test("입력한 값으로 이슈를 만들고 새 id를 돌려준다", async () => {
    await useFakeBd({
      "create --json --title=-Dash title --type=bug --priority=1 --description=Body --labels=ui,api --parent=demo-epic":
        { stdout: '{"id":"demo-new","title":"-Dash title"}' },
    });

    const result = await createIssue(fakeBd.workDir, {
      title: " -Dash title ",
      issueType: "bug",
      priority: 1,
      description: "Body",
      labels: ["ui", "api"],
      parent: "demo-epic",
    });

    expect(result).toEqual({ ok: true, value: "demo-new" });
  });

  test("고르지 않은 값은 bd 기본값을 쓰도록 넘기지 않는다", async () => {
    await useFakeBd({ "create --json --title=Plain": { stdout: '{"id":"demo-new"}' } });

    const result = await createIssue(fakeBd.workDir, {
      title: "Plain",
      description: "",
      labels: [],
    });

    expect(result).toEqual({ ok: true, value: "demo-new" });
  });

  test("제목이 비어 있으면 bd를 실행하지 않는다", async () => {
    await useFakeBd({});

    const result = await createIssue(fakeBd.workDir, { title: "  " });

    expect(result).toEqual({
      ok: false,
      error: { kind: "emptyTitle", exitCode: null },
    });
  });
});

describe("updateIssueFields", () => {
  test("바꾼 필드만 플래그로 넘기고 id는 플래그 뒤에 둔다", async () => {
    await useFakeBd({
      "update --title=New --acceptance=-Done when --notes= --priority=0 --assignee= --json -- demo-1":
        {},
    });

    const result = await updateIssueFields(fakeBd.workDir, "demo-1", {
      title: "New",
      acceptanceCriteria: "-Done when",
      notes: "",
      priority: 0,
      assignee: "",
    });

    expect(result).toEqual(succeeded);
  });

  test("본문 필드는 각각의 플래그로 넘긴다", async () => {
    await useFakeBd({ "update --description=D --design=E --json -- demo-1": {} });

    const result = await updateIssueFields(fakeBd.workDir, "demo-1", {
      description: "D",
      design: "E",
    });

    expect(result).toEqual(succeeded);
  });

  test("제목을 비우거나 바꿀 필드가 없으면 bd를 실행하지 않는다", async () => {
    await useFakeBd({});

    expect(await updateIssueFields(fakeBd.workDir, "demo-1", { title: " " })).toEqual({
      ok: false,
      error: { kind: "emptyTitle", exitCode: null },
    });
    expect(await updateIssueFields(fakeBd.workDir, "demo-1", {})).toEqual({
      ok: false,
      error: { kind: "noChanges", exitCode: null },
    });
  });

  test("마감 시각은 UTC 시각 형식 그대로 --due로 넘기고, 빈 값은 마감일을 지우도록 그대로 넘긴다", async () => {
    await useFakeBd({
      "update --due=2026-11-05T15:30:00.000Z --json -- demo-1": {},
      "update --due= --json -- demo-2": {},
    });

    expect(
      await updateIssueFields(fakeBd.workDir, "demo-1", { dueAt: "2026-11-05T15:30:00.000Z" }),
    ).toEqual(succeeded);
    expect(await updateIssueFields(fakeBd.workDir, "demo-2", { dueAt: "" })).toEqual(succeeded);
  });

  test.each([
    "2026-11-05 15:30",
    "2026/11/05",
    "2026-11-05",
    "2026-11-05T15:30:00Z",
    "2026-11-05T15:30:00.000+09:00",
    "+1d",
    "2026-02-30T00:00:00.000Z",
    "2026-13-01T00:00:00.000Z",
  ])(
    "bd가 다른 시각으로 저장하거나 UTC 시각 형식이 아닌 마감 시각 %s는 bd를 실행하지 않는다",
    async (dueAt) => {
      await useFakeBd({});

      expect(await updateIssueFields(fakeBd.workDir, "demo-1", { dueAt })).toEqual({
        ok: false,
        error: { kind: "invalidDueAt", exitCode: null },
      });
    },
  );

  test("bd가 실패하면 stderr를 오류로 돌려준다", async () => {
    await useFakeBd({
      "update --title=New --json -- demo-zzz": { stderr: "no issue found", code: 1 },
    });

    const result = await updateIssueFields(fakeBd.workDir, "demo-zzz", { title: "New" });

    expect(result).toEqual({ ok: false, error: { message: "no issue found\n", exitCode: 1 } });
  });
});

describe("setIssueStatus", () => {
  test("보류가 아닌 상태로 바꾸면 보류 기한을 함께 지운다", async () => {
    await useFakeBd({ "update --status=in_progress --defer= --json -- demo-1": {} });

    expect(await setIssueStatus(fakeBd.workDir, "demo-1", "in_progress")).toEqual(succeeded);
  });

  test("보류로 바꾸면 보류 기한을 그대로 둔다", async () => {
    await useFakeBd({ "update --status=deferred --json -- demo-1": {} });

    expect(await setIssueStatus(fakeBd.workDir, "demo-1", "deferred")).toEqual(succeeded);
  });
});

describe("deferIssue", () => {
  test("정해 둔 기한을 bd 기간 표기로 넘기고 사유를 메모에 덧붙인다", async () => {
    await useFakeBd({
      "update --status=deferred --defer=+1d --append-notes=API 열림 대기 --json -- demo-1": {},
      "update --status=deferred --defer=+7d --json -- demo-2": {},
    });

    expect(
      await deferIssue(fakeBd.workDir, "demo-1", { until: "tomorrow", reason: " API 열림 대기 " }),
    ).toEqual(succeeded);
    expect(await deferIssue(fakeBd.workDir, "demo-2", { until: "week", reason: " " })).toEqual(
      succeeded,
    );
  });

  test("무기한이면 이미 정해 둔 기한도 지운다", async () => {
    await useFakeBd({ "update --status=deferred --defer= --json -- demo-1": {} });

    expect(await deferIssue(fakeBd.workDir, "demo-1", { until: "indefinite", reason: "" })).toEqual(
      succeeded,
    );
  });

  test("지정한 날짜는 그대로 넘긴다", async () => {
    await useFakeBd({ "update --status=deferred --defer=2026-12-01 --json -- demo-1": {} });

    expect(
      await deferIssue(fakeBd.workDir, "demo-1", { until: { date: "2026-12-01" }, reason: "" }),
    ).toEqual(succeeded);
  });

  test("날짜 자리에 YYYY-MM-DD가 아닌 표기가 오면 bd를 실행하지 않고 거부한다", async () => {
    await useFakeBd({});

    const result = await deferIssue(fakeBd.workDir, "demo-1", {
      until: { date: "+1m" },
      reason: "",
    });

    expect(result).toEqual({ ok: false, error: { kind: "invalidDeferDate", exitCode: null } });
  });
});

describe("claimIssue", () => {
  test("담당자 지정과 진행 중 전환을 claim 한 번으로 한다", async () => {
    await useFakeBd({ "update --claim --json -- demo-1": {} });

    expect(await claimIssue(fakeBd.workDir, "demo-1")).toEqual(succeeded);
  });

  test("이미 다른 사람에게 지정된 이슈라 bd가 거부하면 뒤의 실패 요약을 빼고 거부 사유만 돌려준다", async () => {
    await useFakeBd({
      "update --claim --json -- demo-1": {
        stderr:
          'Error updating demo-1: issue already claimed by other\n{"error":"1 of 1 issues failed to update","failed":[{"id":"demo-1","error":"updating issue: issue already claimed by other"}],"schema_version":1}',
        code: 1,
      },
    });

    expect(await claimIssue(fakeBd.workDir, "demo-1")).toEqual({
      ok: false,
      error: { message: "Error updating demo-1: issue already claimed by other", exitCode: 1 },
    });
  });

  test("권한 경고 뒤에 거부 사유를 쓰면 경고를 빼고 사유를 돌려준다", async () => {
    await useFakeBd({
      "update --claim --json -- demo-1": {
        stderr: `${PERMISSION_WARNING}\n${PERMISSION_WARNING}\nError updating demo-1: issue already claimed by other\n{"error":"1 of 1 issues failed to update","failed":[{"id":"demo-1","error":"updating issue: issue already claimed by other"}],"schema_version":1}`,
        code: 1,
      },
    });

    expect(await claimIssue(fakeBd.workDir, "demo-1")).toEqual({
      ok: false,
      error: { message: "Error updating demo-1: issue already claimed by other", exitCode: 1 },
    });
  });

  test("닫히지 않은 선행 이슈 때문에 거부하면 force로 가져갈 수 있는 막힘 거절로 돌려주고, 사유에서 앞의 경고와 뒤의 실패 요약을 뺀다", async () => {
    // bd 1.5.1은 workspace에 다른 프로젝트의 이슈를 기다리는 이슈가 있으면 명령마다 stderr 앞에 이 경고를 씁니다.
    const warning =
      'Warning: external project "other" is unavailable; its capability dependencies remain blocking';
    const reason =
      "cannot claim blocked issue: demo-1 is blocked by [demo-2] (use --force to override)";
    await useFakeBd({
      "update --claim --json -- demo-1": {
        stderr: `${warning}\n${reason}\n{"error":"1 of 1 issues failed to update","failed":[{"id":"demo-1","error":"${reason}"}],"schema_version":1}`,
        code: 1,
      },
    });

    expect(await claimIssue(fakeBd.workDir, "demo-1")).toEqual({
      ok: false,
      claimBlocked: true,
      error: { message: reason, exitCode: 1 },
    });
  });

  test("다른 프로젝트의 이슈 때문에 거부하면 force로도 가져갈 수 없으므로 막힘 거절로 돌려주지 않는다", async () => {
    const reason = "cannot close blocked issue: demo-1 is blocked by [external:other:api]";
    await useFakeBd({
      "update --claim --json -- demo-1": {
        stderr: `Error updating demo-1: ${reason}\n{"error":"1 of 1 issues failed to update","failed":[{"id":"demo-1","error":"updating issue: ${reason}"}],"schema_version":1}`,
        code: 1,
      },
    });

    expect(await claimIssue(fakeBd.workDir, "demo-1")).toEqual({
      ok: false,
      error: { message: `Error updating demo-1: ${reason}`, exitCode: 1 },
    });
  });

  test("force를 주면 막는 이슈가 있어도 가져간다", async () => {
    await useFakeBd({ "update --claim --force --json -- demo-1": {} });

    expect(await claimIssue(fakeBd.workDir, "demo-1", { force: true })).toEqual(succeeded);
  });

  test("bd가 여러 줄로 schema migration을 요구하며 거부하면 원문 전체를 migration 거절로 돌려준다", async () => {
    // bd 1.4.0이 schema v66 DB에서 bd update --claim을 거절하며 남긴 원문입니다.
    const refusal = `This database is at schema v66; this bd release uses schema v74.
bd no longer upgrades a database automatically (see the release notes).

  To upgrade this database (one-way; older bd releases cannot read it):
      bd migrate schema

  To keep the current schema, keep using the bd release that created it.

  Scripted/CI consent: BD_ALLOW_MIGRATE=1 bd <command>`;
    await useFakeBd({ "update --claim --json -- demo-1": { stderr: refusal, code: 1 } });

    expect(await claimIssue(fakeBd.workDir, "demo-1")).toEqual({
      ok: false,
      error: {
        message: `${refusal}\n`,
        exitCode: 1,
        schemaMigration: { kind: "plain", databaseVersion: 66, bdVersion: 74 },
      },
    });
  });
});

describe("closeIssue", () => {
  test("사유와 함께 닫고, 그 때문에 막힘이 풀린 이슈를 돌려준다", async () => {
    await useFakeBd({
      "close --json --suggest-next --reason=-끝냄 -- demo-1": {
        stdout: JSON.stringify({
          closed: [{ id: "demo-1", title: "선행", status: "closed" }],
          unblocked: [{ id: "demo-2", title: "후행", status: "open" }],
        }),
      },
    });

    const result = await closeIssue(fakeBd.workDir, "demo-1", { reason: "-끝냄" });

    expect(result.ok && result.value.map(({ id, title }) => ({ id, title }))).toEqual([
      { id: "demo-2", title: "후행" },
    ]);
  });

  test("막힘이 풀린 이슈가 없으면 bd가 닫은 이슈 배열만 출력하므로 빈 목록을 돌려준다", async () => {
    await useFakeBd({
      "close --json --suggest-next -- demo-1": { stdout: '[{"id":"demo-1","status":"closed"}]' },
    });

    expect(await closeIssue(fakeBd.workDir, "demo-1", { reason: "  " })).toEqual({
      ok: true,
      value: [],
    });
  });

  test("열린 하위 이슈나 선행 이슈 때문에 닫지 못하면 그 사실을 알린다", async () => {
    await useFakeBd({
      "close --json --suggest-next -- demo-1": {
        stderr: "cannot close demo-1: 1 open child issue(s)",
        code: 1,
      },
    });

    const result = await closeIssue(fakeBd.workDir, "demo-1", { reason: "" });

    expect(result).toEqual({
      ok: false,
      closeBlocked: "openChildrenOrBlockers",
      error: { message: "cannot close demo-1: 1 open child issue(s)", exitCode: 1 },
    });
  });

  test("권한 경고 뒤에 거부 사유를 쓰면 경고와 실패 요약을 빼고 사유를 돌려준다", async () => {
    await useFakeBd({
      "close --json --suggest-next -- demo-1": {
        stderr: `${PERMISSION_WARNING}\n${PERMISSION_WARNING}\ncannot close blocked issue: demo-1 is blocked by [demo-2] (use --force to override)\n{"error":"1 of 1 issues failed to close","failed":[{"id":"demo-1","error":"cannot close blocked issue: demo-1 is blocked by [demo-2]"}],"schema_version":1}`,
        code: 1,
      },
    });

    const result = await closeIssue(fakeBd.workDir, "demo-1", { reason: "" });

    expect(result).toEqual({
      ok: false,
      closeBlocked: "openChildrenOrBlockers",
      error: {
        message:
          "cannot close blocked issue: demo-1 is blocked by [demo-2] (use --force to override)",
        exitCode: 1,
      },
    });
  });

  test("pinned 이슈라 bd가 거부하면 pinned 거절로 force를 다시 요청할 수 있게 알리고, 앞의 경고와 뒤의 실패 요약을 빼고 사유를 돌려준다", async () => {
    // bd 1.4.0은 .beads 권한이 0755이면 거부 사유보다 먼저 권한 경고를 stderr에 씁니다.
    const warning =
      "Warning: /ws/.beads has permissions 0755 (recommended: 0700). Run: chmod 700 /ws/.beads";
    const reason = "cannot modify pinned issue demo-1 (use --force to override)";
    await useFakeBd({
      "close --json --suggest-next -- demo-1": {
        stderr: `${warning}\n${reason}\n{"error":"1 of 1 issues failed to close","failed":[{"id":"demo-1","error":"${reason}"}],"schema_version":1}`,
        code: 1,
      },
    });

    expect(await closeIssue(fakeBd.workDir, "demo-1", { reason: "" })).toEqual({
      ok: false,
      closeBlocked: "pinned",
      error: { message: reason, exitCode: 1 },
    });
  });

  test("bd가 여러 줄로 schema migration을 요구하며 거부하면 원문 전체를 migration 거절로 돌려준다", async () => {
    const refusal = `This database is at schema v66; this bd release uses schema v74.
bd no longer upgrades a database automatically (see the release notes).

  To upgrade this database (one-way; older bd releases cannot read it):
      bd migrate schema`;
    await useFakeBd({
      "close --json --suggest-next -- demo-1": { stderr: refusal, code: 1 },
    });

    expect(await closeIssue(fakeBd.workDir, "demo-1", { reason: "" })).toEqual({
      ok: false,
      error: {
        message: `${refusal}\n`,
        exitCode: 1,
        schemaMigration: { kind: "plain", databaseVersion: 66, bdVersion: 74 },
      },
    });
  });

  test("force를 주면 막는 이슈가 있어도 닫는다", async () => {
    await useFakeBd({
      "close --json --suggest-next --force --reason=강제 -- demo-1": { stdout: "[]" },
    });

    expect(await closeIssue(fakeBd.workDir, "demo-1", { reason: "강제", force: true })).toEqual({
      ok: true,
      value: [],
    });
  });
});

describe("closeAsReplaced", () => {
  test("대상 이슈로 대체하거나 대상 이슈의 중복으로 표시해 닫는다", async () => {
    await useFakeBd({
      "supersede --with=demo-2 --json -- demo-1": {},
      "duplicate --of=demo-3 --json -- demo-1": {},
    });

    expect(await closeAsReplaced(fakeBd.workDir, "demo-1", "supersede", " demo-2 ")).toEqual(
      succeeded,
    );
    expect(await closeAsReplaced(fakeBd.workDir, "demo-1", "duplicate", "demo-3")).toEqual(
      succeeded,
    );
  });

  test("bd가 거부하면 오류 뒤에 붙는 명령 도움말을 빼고 오류만 돌려준다", async () => {
    await useFakeBd({
      "supersede --with=demo-1 --json -- demo-1": {
        stderr:
          "Error: cannot mark an issue as superseded by itself\nUsage:\n  bd supersede <id> --with <new> [flags]",
        code: 1,
      },
    });

    expect(await closeAsReplaced(fakeBd.workDir, "demo-1", "supersede", "demo-1")).toEqual({
      ok: false,
      error: { message: "Error: cannot mark an issue as superseded by itself", exitCode: 1 },
    });
  });

  test("대상 이슈 id가 비어 있으면 bd를 실행하지 않는다", async () => {
    await useFakeBd({});

    expect(await closeAsReplaced(fakeBd.workDir, "demo-1", "duplicate", " ")).toEqual({
      ok: false,
      error: { kind: "emptyTargetId", exitCode: null },
    });
  });
});

describe("댓글, 라벨, 의존 관계, 삭제", () => {
  test("값이 -로 시작해도 플래그로 해석되지 않게 -- 뒤에 넘긴다", async () => {
    await useFakeBd({
      "comments add --json -- demo-1 - bullet": {},
      "label add --json -- demo-1 -ui": {},
      "label remove --json -- demo-1 ui": {},
      "dep add --type=parent-child --json -- demo-1 demo-2": {},
      "dep remove --json -- demo-1 demo-2": {},
      "delete --force --json -- demo-1": {},
    });

    expect(await addComment(fakeBd.workDir, "demo-1", "- bullet")).toEqual(succeeded);
    expect(await addLabel(fakeBd.workDir, "demo-1", " -ui ")).toEqual(succeeded);
    expect(await removeLabel(fakeBd.workDir, "demo-1", "ui")).toEqual(succeeded);
    expect(await addDependency(fakeBd.workDir, "demo-1", "demo-2", "parent-child")).toEqual(
      succeeded,
    );
    expect(await removeDependency(fakeBd.workDir, "demo-1", "demo-2")).toEqual(succeeded);
    expect(await deleteIssue(fakeBd.workDir, "demo-1")).toEqual(succeeded);
  });

  test("빈 댓글, 빈 라벨, 빈 id는 bd를 실행하지 않는다", async () => {
    await useFakeBd({});

    expect(await addComment(fakeBd.workDir, "demo-1", " \n")).toEqual({
      ok: false,
      error: { kind: "emptyComment", exitCode: null },
    });
    expect(await addLabel(fakeBd.workDir, "demo-1", " ")).toEqual({
      ok: false,
      error: { kind: "emptyLabel", exitCode: null },
    });
    expect(await addDependency(fakeBd.workDir, "demo-1", "", "blocks")).toEqual({
      ok: false,
      error: { kind: "emptyIssueId", exitCode: null },
    });
    expect(await deleteIssue(fakeBd.workDir, "")).toEqual({
      ok: false,
      error: { kind: "emptyIssueId", exitCode: null },
    });
  });
});

describe("respondToHuman, dismissHuman", () => {
  const showArgs = (id: string) => `show --json -- ${id}`;
  const shown = (id: string, fields: Record<string, unknown>) => ({
    stdout: JSON.stringify([{ id, status: "open", labels: [], ...fields }]),
  });

  test("판단을 기다리는 이슈면 bd human respond와 dismiss를 실행한다", async () => {
    await useFakeBd({
      [showArgs("demo-1")]: shown("demo-1", { labels: ["human"] }),
      "human respond --json -- demo-1 Use OAuth2": {},
      "human dismiss --json -- demo-1 No longer applicable": {},
      "human dismiss --json -- demo-1": {},
    });

    expect(await respondToHuman(fakeBd.workDir, "demo-1", "Use OAuth2")).toEqual(succeeded);
    expect(await dismissHuman(fakeBd.workDir, "demo-1", " No longer applicable ")).toEqual(
      succeeded,
    );
    expect(await dismissHuman(fakeBd.workDir, "demo-1", " ")).toEqual(succeeded);
  });

  test("열린 human gate는 human 라벨이 없어도 bd human 명령으로 닫는다", async () => {
    await useFakeBd({
      [showArgs("g-1")]: shown("g-1", { issue_type: "gate", await_type: "human" }),
      "human respond --json -- g-1 done": {},
      "human dismiss --json -- g-1": {},
    });

    expect(await respondToHuman(fakeBd.workDir, "g-1", "done")).toEqual(succeeded);
    expect(await dismissHuman(fakeBd.workDir, "g-1", "")).toEqual(succeeded);
  });

  test("human 라벨이 없거나 닫힌 이슈, 사람이 닫지 않는 gate에는 bd human 명령을 실행하지 않는다", async () => {
    await useFakeBd({
      [showArgs("demo-2")]: shown("demo-2", {}),
      [showArgs("demo-3")]: shown("demo-3", { status: "closed", labels: ["human"] }),
      [showArgs("g-2")]: shown("g-2", { issue_type: "gate", await_type: "timer" }),
      [showArgs("g-3")]: shown("g-3", {
        issue_type: "gate",
        await_type: "human",
        status: "closed",
      }),
    });
    const rejected = {
      ok: false,
      error: { kind: "notAwaitingHumanDecision", exitCode: null },
    };

    expect(await respondToHuman(fakeBd.workDir, "demo-2", "Use OAuth2")).toEqual(rejected);
    expect(await dismissHuman(fakeBd.workDir, "demo-3", "")).toEqual(rejected);
    expect(await respondToHuman(fakeBd.workDir, "g-2", "done")).toEqual(rejected);
    expect(await dismissHuman(fakeBd.workDir, "g-3", "")).toEqual(rejected);
  });

  test("빈 응답과 빈 id는 bd를 실행하지 않는다", async () => {
    await useFakeBd({});

    expect(await respondToHuman(fakeBd.workDir, "demo-1", " \n")).toEqual({
      ok: false,
      error: { kind: "emptyResponse", exitCode: null },
    });
    expect(await dismissHuman(fakeBd.workDir, " ", "")).toEqual({
      ok: false,
      error: { kind: "emptyIssueId", exitCode: null },
    });
  });
});
