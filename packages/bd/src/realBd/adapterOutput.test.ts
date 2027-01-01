import { execFile } from "node:child_process";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import {
  addComment,
  addDependency,
  bdVersion,
  claimIssue,
  closeAsReplaced,
  closeIssue,
  createIssue,
  deferIssue,
  deleteIssue,
  dependencyGraph,
  dismissHuman,
  exportedIssues,
  duplicateCandidates,
  eventsJournalEnabled,
  humanDecisionIssues,
  humanGates,
  issueEvents,
  lastIssueSnapshot,
  lintFindings,
  listIssues,
  openGates,
  orphanIssues,
  previousGateRounds,
  readyIssues,
  respondToHuman,
  retainedJournalRecords,
  showIssue,
  updateIssueFields,
} from "..";
import { isOverdue } from "../issue";
import type { BdOutcome } from "../runBd";

// 설치된 실제 bd로 adapter를 실행해, unit test의 fixture가 아니라 지금 bd의 출력과 거부 문구를 해석하는지 확인합니다.
// bd init이 수 초씩 걸려서 workspace 하나를 모든 테스트가 함께 쓰고, 테스트마다 제목이 다른 이슈를 만들어 id로 골라 확인합니다.

const execFileAsync = promisify(execFile);
let cwd: string;

beforeAll(async () => {
  cwd = await realpath(await mkdtemp(join(tmpdir(), "beads-desk-real-bd-")));
  await run("git", "init", "--quiet");
  await run("bd", "init", "--prefix", "real", "--quiet", "--non-interactive");
}, 60_000);

afterAll(async () => {
  await rm(cwd, { recursive: true, force: true, maxRetries: 5 });
});

test("bd lint 결과에서 권장 섹션이 빠진 이슈와 빠진 섹션을 읽는다", async () => {
  const bug = value(await createIssue(cwd, { title: "재현 절차 없는 버그", issueType: "bug" }));

  const finding = value(await lintFindings(cwd)).find(({ id }) => id === bug);
  expect(finding).toMatchObject({ title: "재현 절차 없는 버그", issueType: "bug" });
  expect(finding?.missing.join("\n")).toMatch(/Steps to Reproduce[\s\S]*Acceptance Criteria/);
});

test("bd version 출력의 앞뒤 공백을 지워 돌려준다", async () => {
  expect(await bdVersion(cwd)).toMatch(/^bd version \d+\.\d+\.\d+/);
});

test("bd find-duplicates 결과에서 제목과 설명이 같은 이슈 쌍을 읽는다", async () => {
  const issue = { title: "재설정 링크 오류", description: "재설정 링크를 누르면 404가 납니다." };
  const first = value(await createIssue(cwd, issue));
  const second = value(await createIssue(cwd, issue));

  const pairs = value(await duplicateCandidates(cwd)).map((pair) =>
    pair.map(({ id }) => id).sort(),
  );
  expect(pairs).toContainEqual([first, second].sort());
});

test("bd orphans 결과에서 커밋 메시지에 id가 나온 열린 이슈와 그 커밋을 읽는다", async () => {
  const orphan = value(await createIssue(cwd, { title: "커밋만 하고 닫지 않은 작업" }));
  await run(
    "git",
    "-c",
    "user.name=real-bd",
    "-c",
    "user.email=real-bd@example.com",
    "commit",
    "--allow-empty",
    "--quiet",
    "--message",
    `fix: 링크 고침 (${orphan})`,
  );

  expect(value(await orphanIssues(cwd)).find(({ id }) => id === orphan)).toMatchObject({
    title: "커밋만 하고 닫지 않은 작업",
    status: "open",
    latestCommitMessage: `fix: 링크 고침 (${orphan})`,
  });
});

test("다른 담당자의 이슈를 가져가면 bd의 거부 사유 첫 줄만 돌려주고, 이슈의 상태와 담당자는 그대로다", async () => {
  const id = value(await createIssue(cwd, { title: "남의 작업" }));
  await run("bd", "update", id, "--assignee", "someone-else");

  const result = await claimIssue(cwd, id);
  expect(result).toMatchObject({
    ok: false,
    error: { message: expect.stringContaining('already assigned to "someone-else"') },
  });
  expect(result).toMatchObject({ error: { message: expect.not.stringContaining("\n") } });
  expect(value(await showIssue(cwd, id))).toMatchObject({
    status: "open",
    assignee: "someone-else",
  });
});

test("선행 이슈가 막는 이슈를 가져가면 막힘 거절로 돌려주고 이슈는 그대로이며, force로는 담당자와 진행 중 상태를 저장한다", async () => {
  const blocker = value(await createIssue(cwd, { title: "가져가기를 막는 작업" }));
  const blocked = value(await createIssue(cwd, { title: "막혀 있지만 가져갈 작업" }));
  value(await addDependency(cwd, blocked, blocker, "blocks"));

  expect(await claimIssue(cwd, blocked)).toMatchObject({
    ok: false,
    claimBlocked: true,
    error: { message: expect.stringContaining(`${blocked} is blocked by [${blocker}]`) },
  });
  const refused = value(await showIssue(cwd, blocked));
  expect(refused.status).toBe("open");
  expect(refused.assignee).toBeFalsy();

  expect((await claimIssue(cwd, blocked, { force: true })).ok).toBe(true);
  const claimed = value(await showIssue(cwd, blocked));
  expect(claimed.status).toBe("in_progress");
  expect(claimed.assignee).toBeTruthy();
});

test("막힌 이슈를 다른 actor가 먼저 가져갔으면 force로 가져가도 막힘이 아닌 거절로 돌려주고, 담당자는 바뀌지 않는다", async () => {
  const blocker = value(await createIssue(cwd, { title: "먼저 끝낼 작업" }));
  const taken = value(await createIssue(cwd, { title: "남이 먼저 가져간 막힌 작업" }));
  value(await addDependency(cwd, taken, blocker, "blocks"));
  await run("bd", "--actor", "someone-else", "update", taken, "--claim", "--force");

  for (const force of [false, true]) {
    const result = await claimIssue(cwd, taken, { force });
    expect(result).toMatchObject({
      ok: false,
      error: { message: expect.stringContaining("already claimed by someone-else") },
    });
    expect(result).not.toHaveProperty("claimBlocked");
  }
  expect(value(await showIssue(cwd, taken))).toMatchObject({
    status: "in_progress",
    assignee: "someone-else",
  });
});

test("다른 프로젝트의 이슈가 막는 이슈는 force로도 가져갈 수 없어, 경고를 뺀 사유만 담은 막힘이 아닌 거절로 돌려준다", async () => {
  const id = value(await createIssue(cwd, { title: "다른 프로젝트를 기다리는 작업" }));
  const external = "external:other-project:api";
  await run("bd", "dep", "add", id, external);

  for (const force of [false, true]) {
    const result = await claimIssue(cwd, id, { force });
    expect(result).toMatchObject({
      ok: false,
      error: { message: expect.stringContaining(`${id} is blocked by [${external}]`) },
    });
    expect(result).not.toHaveProperty("claimBlocked");
  }
  // 이 의존이 남아 있으면 bd가 뒤따르는 테스트의 명령마다 경고를 씁니다.
  await run("bd", "dep", "remove", id, external);
});

test("pinned 이슈를 닫으면 bd가 덧붙인 JSON 실패 요약 없이 pinned 거절로 돌려주고, 이슈는 닫히지 않는다", async () => {
  const id = value(await createIssue(cwd, { title: "고정한 작업" }));
  await run("bd", "update", id, "--status=pinned");

  const result = await closeIssue(cwd, id, { reason: "" });
  expect(result).toMatchObject({
    ok: false,
    closeBlocked: "pinned",
    error: { message: expect.not.stringContaining("failed to close") },
  });
  expect(value(await showIssue(cwd, id)).status).toBe("pinned");

  expect((await closeIssue(cwd, id, { reason: "", force: true })).ok).toBe(true);
  expect(value(await showIssue(cwd, id)).status).toBe("closed");
});

test("조건이 남은 gate를 닫으면 bd가 거부 사유를 담은 거절로 돌려주고, force로 닫는다", async () => {
  const blocked = value(await createIssue(cwd, { title: "gate가 막는 작업" }));
  const title = "조건이 남은 gate";
  await run(
    "bd",
    "gate",
    "create",
    "--type=timer",
    `--blocks=${blocked}`,
    "--timeout=2h",
    `--title=${title}`,
  );
  const gate = value(await openGates(cwd)).find((open) => open.title === title);
  if (!gate) throw new Error("gate 목록에 만든 gate가 없습니다");

  expect(await closeIssue(cwd, gate.id, { reason: "" })).toMatchObject({
    ok: false,
    closeBlocked: "other",
    error: { message: expect.stringContaining("gate condition not satisfied") },
  });
  expect((await closeIssue(cwd, gate.id, { reason: "", force: true })).ok).toBe(true);
});

test("다른 actor가 claim한 이슈와 선행 이슈가 열린 이슈를 닫으면 bd의 거부 사유에 맞는 종류로 거절을 돌려준다", async () => {
  const claimed = value(await createIssue(cwd, { title: "남이 가져간 작업" }));
  await run("bd", "--actor", "someone-else", "update", claimed, "--claim");
  const blocker = value(await createIssue(cwd, { title: "먼저 할 작업" }));
  const blocked = value(await createIssue(cwd, { title: "나중에 할 작업" }));
  value(await addDependency(cwd, blocked, blocker, "blocks"));

  expect(await closeIssue(cwd, claimed, { reason: "" })).toMatchObject({
    closeBlocked: "otherAssignee",
  });
  expect(await closeIssue(cwd, blocked, { reason: "" })).toMatchObject({
    closeBlocked: "openChildrenOrBlockers",
  });
});

test("담당자만 지정된 열린 이슈는 담당자가 아니어도 거절 없이 닫힌다", async () => {
  const id = value(await createIssue(cwd, { title: "담당자만 지정한 작업" }));
  await run("bd", "update", id, "--assignee", "someone-else");

  expect((await closeIssue(cwd, id, { reason: "" })).ok).toBe(true);
  expect(value(await showIssue(cwd, id))).toMatchObject({
    status: "closed",
    assignee: "someone-else",
  });
});

test("순환 의존을 맺으면 bd의 거부 사유를 돌려준다", async () => {
  const first = value(await createIssue(cwd, { title: "순환 첫 작업" }));
  const second = value(await createIssue(cwd, { title: "순환 둘째 작업" }));
  value(await addDependency(cwd, first, second, "blocks"));

  const result = await addDependency(cwd, second, first, "blocks");
  expect(result).toEqual({
    ok: false,
    error: { message: "adding dependency would create a cycle", exitCode: 1 },
  });
});

test("없는 이슈를 수정하거나 없는 이슈로 대체하면 JSON 실패 요약과 도움말 없이 bd의 거부 사유만 돌려준다", async () => {
  const id = value(await createIssue(cwd, { title: "없는 이슈로 대체할 작업" }));

  expect(await updateIssueFields(cwd, "real-none", { title: "새 제목" })).toEqual({
    ok: false,
    error: {
      message: 'Error resolving real-none: no issue found matching "real-none"',
      exitCode: 1,
    },
  });
  expect(await closeAsReplaced(cwd, id, "supersede", "real-none")).toEqual({
    ok: false,
    error: {
      message: 'Error: failed to resolve real-none: no issue found matching "real-none"',
      exitCode: 1,
    },
  });
});

test("양방향 연결의 생성일은 연결 시각이 아니라 원래 이슈의 생성일이다", async () => {
  const first = value(await createIssue(cwd, { title: "먼저 만든 일반 작업" }));
  const second = value(await createIssue(cwd, { title: "나중에 만든 일반 작업" }));
  value(await addDependency(cwd, second, first, "blocks"));

  const firstDetail = value(await showIssue(cwd, first));
  const secondDetail = value(await showIssue(cwd, second));
  expect(firstDetail.dependents.find(({ id }) => id === second)?.createdAt).toBe(
    secondDetail.createdAt,
  );
  expect(secondDetail.dependencies.find(({ id }) => id === first)?.createdAt).toBe(
    firstDetail.createdAt,
  );
  expect(firstDetail.createdAt).toBeGreaterThan(0);
  expect(secondDetail.createdAt).toBeGreaterThan(0);
});

test("보류하면 bd가 저장한 기한과 사유를 상세에서 읽는다", async () => {
  const tomorrow = value(await createIssue(cwd, { title: "내일까지 미룰 작업" }));
  const dated = value(await createIssue(cwd, { title: "날짜로 미룰 작업" }));
  value(await deferIssue(cwd, tomorrow, { until: "tomorrow", reason: "API 열림 대기" }));
  value(await deferIssue(cwd, dated, { until: { date: "2030-01-15" }, reason: "" }));

  const saved = value(await showIssue(cwd, tomorrow));
  expect(saved).toMatchObject({ status: "deferred", notes: "API 열림 대기" });
  expect(saved.deferUntil! - Date.now()).toBeGreaterThan(23 * 60 * 60 * 1000);
  // bd는 날짜를 bd를 실행한 시간대의 0시로 해석합니다.
  expect(value(await showIssue(cwd, dated)).deferUntil).toBe(new Date(2030, 0, 15).getTime());
});

test("화면이 저장한 마감 시각은 bd show --json의 due_at과 같고, 날짜만 고른 값은 bd에 날짜만 넘긴 값과 같으며, 빈 값은 마감일을 지운다", async () => {
  const id = value(await createIssue(cwd, { title: "화면에서 마감일을 고칠 작업" }));
  const cli = value(await createIssue(cwd, { title: "CLI로 마감일을 정한 작업" }));
  const savedDueAt = async (issueId: string): Promise<string | null> =>
    JSON.parse(await run("bd", "show", "--json", "--", issueId))[0].due_at ?? null;

  // 화면은 날짜만 고르면 browser 시간대의 그날 0시를, 시각까지 고르면 그 시각을 UTC로 바꿔 보냅니다.
  const dateOnly = new Date(2030, 0, 15).toISOString();
  value(await updateIssueFields(cwd, id, { dueAt: dateOnly }));
  await run("bd", "update", cli, "--due", "2030-01-15");
  expect(Date.parse((await savedDueAt(id))!)).toBe(Date.parse(dateOnly));
  expect(await savedDueAt(id)).toBe(await savedDueAt(cli));
  expect(value(await showIssue(cwd, id)).dueAt).toBe(Date.parse(dateOnly));

  const timed = new Date(2030, 0, 16, 15, 30).toISOString();
  value(await updateIssueFields(cwd, id, { dueAt: timed }));
  expect(Date.parse((await savedDueAt(id))!)).toBe(Date.parse(timed));
  expect(value(await showIssue(cwd, id)).dueAt).toBe(Date.parse(timed));

  value(await updateIssueFields(cwd, id, { dueAt: "" }));
  expect(await savedDueAt(id)).toBeNull();
  expect(value(await showIssue(cwd, id)).dueAt).toBeNull();

  // bd가 다른 시각으로 저장하는 형식은 bd에 넘기지 않습니다.
  for (const dueAt of ["2030-01-15 15:30", "2030/01/15"]) {
    expect(await updateIssueFields(cwd, id, { dueAt })).toEqual({
      ok: false,
      error: { kind: "invalidDueAt", exitCode: null },
    });
  }
  expect(await savedDueAt(id)).toBeNull();
});

test("기한 초과 판정은 같은 workspace의 bd list --overdue 결과와 같다", async () => {
  const due = async (title: string, dueAt: string) => {
    const id = value(await createIssue(cwd, { title }));
    await run("bd", "update", id, "--due", dueAt);
    return id;
  };
  const today = new Date();
  const pad = (number: number) => String(number).padStart(2, "0");
  const todayDate = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

  const past = await due("지난해 마감 작업", "2020-01-01T09:00:00Z");
  // 날짜만 넣은 마감일은 그날 0시부터 기한 초과입니다.
  const todayMidnight = await due("오늘 마감 작업", todayDate);
  const nextWeek = await due("다음 주 마감 작업", "+7d");
  const doing = await due("마감이 지난 진행 중 작업", "2020-01-01");
  await run("bd", "update", doing, "--status", "in_progress");
  const blocked = await due("마감이 지난 막힌 작업", "2020-01-01");
  await run("bd", "update", blocked, "--status", "blocked");
  const deferred = await due("마감이 지난 보류 작업", "2020-01-01");
  value(await deferIssue(cwd, deferred, { until: "tomorrow", reason: "" }));
  const closed = await due("마감이 지난 닫힌 작업", "2020-01-01");
  expect((await closeIssue(cwd, closed, { reason: "" })).ok).toBe(true);
  const undated = value(await createIssue(cwd, { title: "마감일 없는 작업" }));

  const listed: { id: string }[] = JSON.parse(
    await run("bd", "list", "--overdue", "--json", "--limit", "0"),
  );
  const now = Date.now();
  const judged = value(await listIssues(cwd, [])).filter((issue) => isOverdue(issue, now));

  const overdue = listed.map(({ id }) => id).sort();
  expect(judged.map(({ id }) => id).sort()).toEqual(overdue);
  expect(overdue).toEqual(expect.arrayContaining([past, todayMidnight, doing, blocked, deferred]));
  for (const id of [nextWeek, closed, undated]) expect(overdue).not.toContain(id);
});

test("기한이 지난 보류 이슈는 bd ready로 읽을 때 bd가 다시 연다", async () => {
  const id = value(await createIssue(cwd, { title: "기한 지난 작업" }));
  await run("bd", "defer", id, "--until=2020-01-01");

  expect(value(await readyIssues(cwd)).map((issue) => issue.id)).toContain(id);
  expect(value(await showIssue(cwd, id)).status).toBe("open");
});

test("닫힌 기능도 그래프에 담고, 그 아래의 열린 작업이 그 위 에픽에 속한다고 읽는다", async () => {
  const epic = value(await createIssue(cwd, { title: "소속 에픽", issueType: "epic" }));
  const feature = value(
    await createIssue(cwd, { title: "닫힌 소속 기능", issueType: "feature", parent: epic }),
  );
  const task = value(await createIssue(cwd, { title: "소속 작업", parent: feature }));
  // bd는 열린 하위 이슈가 있는 이슈를 force 없이 닫지 않습니다.
  expect((await closeIssue(cwd, feature, { reason: "", force: true })).ok).toBe(true);

  const graph = value(await dependencyGraph(cwd));
  expect(graph.issues.map(({ id }) => id)).toContain(feature);
  expect(graph.issues.map(({ id }) => id)).toContain(task);
});

test("그래프는 상태·await 유형과 무관하게 gate를 읽고 일반 목록·보드·ready에서는 제외한다", async () => {
  const task = value(await createIssue(cwd, { title: "gate 후속 작업" }));
  const gates: string[] = [];
  for (const type of ["human", "human", "gh:pr"]) {
    gates.push(
      JSON.parse(
        await run(
          "bd",
          "gate",
          "create",
          "--type",
          type,
          "--blocks",
          task,
          "--await-id",
          "42",
          "--title",
          `선행 ${type}`,
          "--json",
        ),
      ).id,
    );
  }
  await run("bd", "gate", "resolve", gates[1], "--reason", "확인 완료");

  const graph = value(await dependencyGraph(cwd));
  expect(graph.issues).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: gates[0],
        issueType: "gate",
        status: "open",
        awaitType: "human",
      }),
      expect.objectContaining({ id: gates[1], issueType: "gate", status: "closed" }),
      expect.objectContaining({ id: gates[2], issueType: "gate", awaitType: "gh:pr" }),
    ]),
  );
  expect(graph.dependencies).toEqual(
    expect.arrayContaining(
      gates.map((id) =>
        expect.objectContaining({
          issueId: task,
          dependsOnId: id,
          type: "blocks",
        }),
      ),
    ),
  );
  const ordinary = value(await listIssues(cwd, []));
  const ready = value(await readyIssues(cwd));
  for (const issues of [ordinary, ready]) {
    expect(issues.some(({ id }) => gates.includes(id))).toBe(false);
  }
});

test("열린 gate는 await 유형과 무관하게 제목과 함께 읽고, 닫힌 gate는 뺀다", async () => {
  const task = value(await createIssue(cwd, { title: "timer gate 후속 작업" }));
  const gate = async (type: string, title: string) =>
    JSON.parse(
      await run(
        "bd",
        "gate",
        "create",
        "--type",
        type,
        "--blocks",
        task,
        "--timeout",
        "72h",
        "--title",
        title,
        "--json",
      ),
    ).id as string;
  const timer = await gate("timer", "72시간 대기");
  const resolved = await gate("human", "이미 응답한 확인");
  await run("bd", "gate", "resolve", resolved, "--reason", "확인 완료");

  const gates = value(await openGates(cwd));
  expect(gates).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: timer, title: "72시간 대기", awaitType: "timer" }),
    ]),
  );
  expect(gates.map(({ id }) => id)).not.toContain(resolved);
});

test("bd history 이벤트에서 상태 변경과 관계 추가를 읽는다", async () => {
  const target = value(await createIssue(cwd, { title: "활동 대상 이슈" }));
  const blocker = value(await createIssue(cwd, { title: "먼저 할 이슈" }));
  await run("bd", "update", target, "--status", "in_progress");
  value(await addDependency(cwd, target, blocker, "blocks"));

  const events = value(await issueEvents(cwd, target));
  expect(events.map(({ type }) => type)).toContain("created");
  expect(events.flatMap(({ changes }) => changes)).toContainEqual(
    expect.objectContaining({ field: "status", before: "open", after: "in_progress" }),
  );
  expect(events.map(({ dependency }) => dependency)).toContainEqual({
    dependsOnId: blocker,
    type: "blocks",
  });
});

test("bd gate create로 만든 human gate와 막고 있는 이슈를 읽고, 응답하면 human 라벨이 없어도 gate만 닫힌다", async () => {
  const work = value(await createIssue(cwd, { title: "리뷰 받을 작업" }));
  const gate = await run(
    "bd",
    "gate",
    "create",
    "--blocks",
    work,
    "--title",
    `Review: ${work}`,
    "--reason",
    "로그인 화면 수정",
    "--json",
  );
  const gateId: string = JSON.parse(gate).id;

  expect(value(await humanGates(cwd)).find((found) => found.gate.id === gateId)).toMatchObject({
    gate: { title: `Review: ${work}` },
    reason: "로그인 화면 수정",
    blocks: [{ id: work, title: "리뷰 받을 작업" }],
  });
  expect(value(await showIssue(cwd, work)).dependencies).toContainEqual(
    expect.objectContaining({ id: gateId, issueType: "gate", awaitType: "human" }),
  );

  value(await respondToHuman(cwd, gateId, "배포해도 됩니다"));
  expect(value(await showIssue(cwd, gateId))).toMatchObject({
    status: "closed",
    closeReason: "Responded",
    comments: [expect.objectContaining({ text: "Response: 배포해도 됩니다" })],
  });
  expect(value(await showIssue(cwd, work)).status).toBe("open");
  expect(value(await humanGates(cwd)).map((found) => found.gate.id)).not.toContain(gateId);
});

test("human 라벨이 붙은 human gate를 응답 없이 닫으면 적은 사유가 닫은 사유로 남고, 막고 있던 작업은 열린 채로 남는다", async () => {
  const work = value(await createIssue(cwd, { title: "그만둘 작업" }));
  const gateId: string = JSON.parse(
    await run("bd", "gate", "create", "--blocks", work, "--title", `Review: ${work}`, "--json"),
  ).id;
  await run("bd", "label", "add", gateId, "human");

  value(await dismissHuman(cwd, gateId, "작업을 그만둠"));
  expect(value(await showIssue(cwd, gateId))).toMatchObject({
    status: "closed",
    closeReason: "Dismissed: 작업을 그만둠",
  });
  expect(value(await showIssue(cwd, work)).status).toBe("open");
});

test("같은 작업을 다시 막는 gate는 이전 라운드마다 닫힌 gate의 댓글과 닫은 사유를 읽는다", async () => {
  const work = value(await createIssue(cwd, { title: "재판단을 기다리는 작업" }));
  const createRound = () =>
    run("bd", "gate", "create", "--blocks", work, "--title", `Review: ${work}`, "--json");
  const first: string = JSON.parse(await createRound()).id;
  value(await addComment(cwd, first, "정정: 간격도 조정해 주세요."));
  value(await respondToHuman(cwd, first, "간격 조정 반영"));
  const second: string = JSON.parse(await createRound()).id;
  value(await respondToHuman(cwd, second, "다시 검토해 주세요"));
  const third: string = JSON.parse(await createRound()).id;

  const current = value(await humanGates(cwd)).find(({ gate }) => gate.id === third);
  expect(current?.previousGateCount).toBe(2);

  const rounds = value(await previousGateRounds(cwd, third));
  expect(rounds).toHaveLength(2);
  // 같은 초에 만든 gate의 라운드는 만든 순서가 아니라 gate id 순으로 나오므로, 라운드를 gate id로 찾아 확인합니다.
  const recordsByGateId = Object.fromEntries(
    rounds.map(({ gate, closeReason, comments }) => [
      gate.id,
      { closeReason, comments: comments.map(({ text }) => text) },
    ]),
  );
  expect(recordsByGateId).toEqual({
    [first]: {
      closeReason: "Responded",
      comments: ["정정: 간격도 조정해 주세요.", "Response: 간격 조정 반영"],
    },
    [second]: { closeReason: "Responded", comments: ["Response: 다시 검토해 주세요"] },
  });
});

test("판단을 셀 때 열린 human gate와 human 라벨이 붙은 닫히지 않은 이슈만 읽는다", async () => {
  const work = value(await createIssue(cwd, { title: "판단 개수용 작업" }));
  const question = value(await createIssue(cwd, { title: "열린 질문", labels: ["human"] }));
  const answered = value(await createIssue(cwd, { title: "답한 질문", labels: ["human"] }));
  value(await respondToHuman(cwd, answered, "됐습니다"));
  const deferred = value(await createIssue(cwd, { title: "미룬 질문", labels: ["human"] }));
  value(await deferIssue(cwd, deferred, { until: "tomorrow", reason: "" }));
  const gateId: string = JSON.parse(
    await run("bd", "gate", "create", "--blocks", work, "--title", `Review: ${work}`, "--json"),
  ).id;

  const { gates, labeled } = value(await humanDecisionIssues(cwd));

  expect(gates.map(({ id }) => id)).toContain(gateId);
  expect(labeled.map(({ id }) => id)).toEqual(expect.arrayContaining([question, deferred]));
  expect(labeled.map(({ id }) => id)).not.toContain(answered);
  expect(labeled.map(({ id }) => id)).not.toContain(work);
});

test("bd export 레코드에서 본문 필드 네 개와 댓글, 만든 사람과 닫은 기록을 읽고 gate도 함께 읽는다", async () => {
  const id = value(await createIssue(cwd, { title: "내보낼 작업", description: "내보낼 설명" }));
  value(
    await updateIssueFields(cwd, id, {
      design: "내보낼 설계",
      acceptanceCriteria: "내보낼 수용 기준",
      notes: "내보낼 메모",
    }),
  );
  value(await addComment(cwd, id, "내보낼 댓글"));
  const gateId: string = JSON.parse(
    await run("bd", "gate", "create", "--blocks", id, "--title", `Review: ${id}`, "--json"),
  ).id;
  await run("bd", "gate", "resolve", gateId, "--reason", "확인 완료");
  expect((await closeIssue(cwd, id, { reason: "내보내기 확인" })).ok).toBe(true);

  const records = value(await exportedIssues(cwd));
  expect(records.find((record) => record.id === id)).toMatchObject({
    status: "closed",
    description: "내보낼 설명",
    design: "내보낼 설계",
    acceptanceCriteria: "내보낼 수용 기준",
    notes: "내보낼 메모",
    createdBy: expect.stringMatching(/.+/),
    closedAt: expect.any(Number),
    closeReason: "내보내기 확인",
    comments: [
      { text: "내보낼 댓글", author: expect.stringMatching(/.+/), createdAt: expect.any(Number) },
    ],
  });
  expect(records.find((record) => record.id === gateId)).toMatchObject({
    issueType: "gate",
    status: "closed",
  });
});

test("events journal을 켠 뒤의 수정은 update 레코드로, 수정 뒤의 이슈 상태와 함께 읽는다", async () => {
  expect(value(await eventsJournalEnabled(cwd))).toBe(false);
  const before = value(await createIssue(cwd, { title: "journal을 켜기 전 작업" }));
  await run("bd", "config", "set", "events-journal", "true");
  expect(value(await eventsJournalEnabled(cwd))).toBe(true);

  value(await updateIssueFields(cwd, before, { description: "켠 뒤에 고친 설명" }));
  await run("bd", "label", "add", before, "journal");
  expect((await closeIssue(cwd, before, { reason: "확인" })).ok).toBe(true);
  await run("bd", "reopen", before);

  const records = value(await retainedJournalRecords(cwd)).filter(
    (record) => record.issueId === before,
  );
  expect(records.map((record) => record.op)).toEqual(["update", "update", "close", "update"]);
  expect(records[0]).toMatchObject({
    seq: expect.any(Number),
    at: expect.any(Number),
    actor: expect.stringMatching(/.+/),
    issue: { id: before, description: "켠 뒤에 고친 설명", status: "open" },
  });
  expect(records[1]?.issue?.labels).toEqual(["journal"]);
  expect(records[2]?.issue?.status).toBe("closed");
  expect(records[3]?.issue?.status).toBe("open");
});

test("지운 이슈도 bd history에서 삭제 직전의 제목과 type을 읽는다", async () => {
  const id = value(await createIssue(cwd, { title: "처음 제목", issueType: "bug" }));
  value(await updateIssueFields(cwd, id, { title: "지우기 직전 제목" }));
  value(await deleteIssue(cwd, id));

  expect(value(await lastIssueSnapshot(cwd, id))).toMatchObject({
    id,
    title: "지우기 직전 제목",
    issueType: "bug",
  });
  expect(value(await lastIssueSnapshot(cwd, "real-none"))).toBeNull();
});

test("셸에 BD_JSON_ENVELOPE, BD_JSON, BEADS_DIR가 있어도 지정한 workspace의 이슈를 읽는다", async () => {
  const id = value(await createIssue(cwd, { title: "셸 설정과 무관한 작업" }));
  const elsewhere = await mkdtemp(join(tmpdir(), "beads-desk-real-bd-elsewhere-"));
  vi.stubEnv("BD_JSON_ENVELOPE", "1");
  vi.stubEnv("BD_JSON", "true");
  vi.stubEnv("BEADS_DIR", join(elsewhere, ".beads"));
  try {
    expect(value(await listIssues(cwd, [])).map((issue) => issue.id)).toContain(id);
    expect(value(await showIssue(cwd, id))).toMatchObject({ title: "셸 설정과 무관한 작업" });
  } finally {
    vi.unstubAllEnvs();
    await rm(elsewhere, { recursive: true, force: true });
  }
});

function value<T>(outcome: BdOutcome<T>): T {
  if (!outcome.ok) throw new Error(JSON.stringify(outcome.error));
  return outcome.value;
}

async function run(command: string, ...args: string[]): Promise<string> {
  return (await execFileAsync(command, args, { cwd })).stdout;
}
