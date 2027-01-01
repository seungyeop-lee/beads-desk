import { execFile, spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { cp, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterAll, afterEach, beforeAll, expect, test, vi } from "vitest";
import {
  claimIssue,
  closeAsReplaced,
  closeIssue,
  createIssue,
  duplicateCandidates,
  exportedIssues,
  issueEvents,
  lintFindings,
  listIssues,
  openChangeFingerprint,
  openGates,
  orphanIssues,
  readyIssues,
  retainedJournalRecords,
  showIssue,
  staleIssues,
  updateIssueFields,
  type BdOutcome,
} from "..";
import { freePort, metadataPath, pointToServer } from "./doltServer.testkit";

// 설치된 bd가 이전 schema의 DB를 실제로 거절하게 만들어, 거절 종류를 읽는지와 앱이 실행한 명령이 DB를 migration하지 않는지 확인합니다.
// 임시 DB에서 마지막 migration의 기록을 지우면 bd는 그 DB를 한 단계 이전 schema로 봅니다.
// Dolt 서버의 읽기는 이슈를 읽는 데 필요한 열이 없을 만큼 이전 schema일 때만 거절되므로, issues의 열도 하나 지웁니다.
// shared server의 거절은 이 DB를 임시 포트의 dolt sql-server로 열어 재현하고, 같은 서버에 remote를 등록한 사본도 둡니다.

const execFileAsync = promisify(execFile);
let root: string;
let embedded: string;
let served: string;
let servedWithRemote: string;
let ownServer: string;
let database: string;
let previousVersion: number;
let issueId: string;
let otherId: string;
let server: ChildProcess | undefined;
let stopOwnServer: (() => Promise<unknown>) | undefined;

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), "beads-desk-real-bd-schema-")));
  embedded = join(root, "embedded");
  await mkdir(embedded);
  await execFileAsync("git", ["init", "--quiet"], { cwd: embedded });
  await execFileAsync("bd", ["init", "--prefix", "real", "--quiet", "--non-interactive"], {
    cwd: embedded,
  });
  issueId = await createdId("거절될 작업");
  otherId = await createdId("대체할 작업");

  const metadata: Record<string, unknown> = JSON.parse(
    await readFile(metadataPath(embedded), "utf8"),
  );
  database = String(metadata.dolt_database);
  const databaseDir = join(embedded, ".beads", "embeddeddolt", database);
  await execFileAsync(
    "dolt",
    [
      "sql",
      "--query",
      "delete from schema_migrations order by version desc limit 1; alter table issues drop column arrival_seq; call dolt_commit('-Am', 'previous schema', '--author', 'real-bd <real-bd@example.com>')",
    ],
    { cwd: databaseDir },
  );
  previousVersion = await schemaVersion(databaseDir);

  const dataDir = join(root, "server-data");
  const databaseWithRemote = `${database}_remote`;
  await cp(databaseDir, join(dataDir, database), { recursive: true });
  await cp(databaseDir, join(dataDir, databaseWithRemote), { recursive: true });
  await addRemote(join(dataDir, databaseWithRemote), join(root, "remote"));
  const port = await startDoltServer(dataDir);
  served = await servedWorkspace("served", { ...metadata, dolt_database: database }, port);
  servedWithRemote = await servedWorkspace(
    "served-remote",
    { ...metadata, dolt_database: databaseWithRemote },
    port,
  );

  ownServer = join(root, "own-server");
  await cp(embedded, ownServer, { recursive: true });
  await writeFile(metadataPath(ownServer), JSON.stringify({ ...metadata, dolt_mode: "server" }));
  const ownDatabaseDir = join(ownServer, ".beads", "dolt", database);
  await cp(databaseDir, ownDatabaseDir, { recursive: true });
  await migrateOnlyRemote(ownDatabaseDir, join(root, "migrated-remote"));
  // 임시 workspace가 아닌 곳에서 실행하면 사용자의 Dolt 서버를 멈출 수 있어, workspace를 만든 뒤에만 실행되게 합니다.
  stopOwnServer = () => execFileAsync("bd", ["dolt", "stop"], { cwd: ownServer });
}, 60_000);

afterAll(async () => {
  // 준비하다가 실패해 bd가 서버를 띄우지 않았으면 멈추기도 실패하지만, 나머지 정리는 계속합니다.
  await stopOwnServer?.().catch(() => undefined);
  if (server && server.exitCode === null) {
    server.kill();
    await once(server, "exit");
  }
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

const WRITES: [string, (cwd: string) => Promise<BdOutcome<unknown>>][] = [
  ["만들기", (cwd) => createIssue(cwd, { title: "만들지 못할 작업" })],
  ["닫기", (cwd) => closeIssue(cwd, issueId, { reason: "" })],
  ["수정", (cwd) => updateIssueFields(cwd, issueId, { title: "바꾸지 못할 제목" })],
  ["가져가기", (cwd) => claimIssue(cwd, issueId)],
  ["supersede", (cwd) => closeAsReplaced(cwd, issueId, "supersede", otherId)],
];

test.each(WRITES)(
  "%s: embedded mode의 이전 schema DB가 거절하면 일반 DB의 거절로 읽고 error 문장만 남긴다",
  async (_write, run) => {
    expect(await run(embedded)).toEqual(refusal("plain"));
  },
);

test("bd export가 이전 schema DB를 문장으로 거절해도 일반 DB의 거절로 읽는다", async () => {
  expect(await exportedIssues(embedded)).toMatchObject({
    ok: false,
    error: { schemaMigration: { kind: "plain" } },
  });
});

test.each(WRITES)(
  "%s: dolt sql-server의 이전 schema DB가 거절하면 shared server의 거절로 읽고 error 문장만 남긴다",
  async (_write, run) => {
    expect(await run(served)).toEqual(refusal("sharedServer"));
  },
);

const READS: [string, (cwd: string) => Promise<BdOutcome<unknown>>][] = [
  ["목록", (cwd) => listIssues(cwd, [])],
  ["bd export", exportedIssues],
];

test.each(READS)(
  "%s: dolt sql-server가 이전 schema DB의 읽기를 문장으로 거절하면 shared server의 거절로 읽는다",
  async (_read, run) => {
    expect(await run(served)).toMatchObject(readOnlyOpenRefusal("sharedServer"));
  },
);

test.each(READS)(
  "%s: remote를 등록한 dolt sql-server DB의 읽기가 거절되면 그 밖의 거절로 읽고 bd migrate schema를 권하는 문장을 남기지 않는다",
  async (_read, run) => {
    const result = await run(servedWithRemote);
    expect(result).toEqual(remoteRefusal());
    expect(result).not.toMatchObject({
      error: { message: expect.stringContaining("bd migrate schema") },
    });
  },
);

test("bd가 직접 띄운 서버의 읽기가 거절되면, remote가 이미 migration되었고 .beads/.env에 migration 동의가 있어도 DB를 migration하지 않고 종류를 읽는다", async () => {
  await consentToMigration(ownServer);
  expect(await listIssues(ownServer, [])).toEqual(remoteRefusal());
  // DB가 migration되었다면 두 번째 읽기는 성공합니다.
  expect(await listIssues(ownServer, [])).toEqual(remoteRefusal());
});

test("embedded mode에서 BD_READONLY로 읽기가 같은 문장으로 거절되면 bd가 거절 JSON을 주지 않으므로 그 밖의 거절로 읽는다", async () => {
  vi.stubEnv("BD_READONLY", "1");
  expect(await listIssues(embedded, [])).toMatchObject(readOnlyOpenRefusal("other"));
});

test("workspace에 MIGRATION-FREEZE 파일이 있으면 bd가 읽기만 허용해 거절 JSON을 주지 않으므로, dolt sql-server의 읽기 거절을 그 밖의 거절로 읽는다", async () => {
  const marker = join(served, "MIGRATION-FREEZE");
  await writeFile(marker, "");
  try {
    expect(await listIssues(served, [])).toMatchObject(readOnlyOpenRefusal("other"));
  } finally {
    await rm(marker);
  }
});

const SCREEN_COMMANDS: [string, (cwd: string) => Promise<unknown>][] = [
  ["변경 감시", readChangeFingerprint],
  ["목록", (cwd) => listIssues(cwd, [])],
  ["ready 목록", readyIssues],
  ["이슈 상세", (cwd) => showIssue(cwd, issueId)],
  ["이슈 이력", (cwd) => issueEvents(cwd, issueId)],
  ["gate 목록", openGates],
  ["bd export", exportedIssues],
  ["이벤트 기록", retainedJournalRecords],
  ["오래된 이슈", (cwd) => staleIssues(cwd, 30)],
  ["orphan 이슈", orphanIssues],
  ["lint", lintFindings],
  ["중복 후보", duplicateCandidates],
  ["만들기", (cwd) => createIssue(cwd, { title: "만들지 못할 작업" })],
];

test.each<[string, () => Promise<{ workspace: string; databaseDir: string }>]>([
  [
    "embedded mode의 workspace가 .beads/.env로 migration에 동의함",
    async () => {
      const workspace = join(root, "embedded-consent");
      await cp(embedded, workspace, { recursive: true });
      await consentToMigration(workspace);
      return {
        workspace,
        databaseDir: join(workspace, ".beads", "embeddeddolt", database),
      };
    },
  ],
  [
    "dolt sql-server의 DB를 쓰는 workspace가 .beads/.env로 migration에 동의함",
    async () => {
      const workspace = join(root, "served-consent");
      await cp(served, workspace, { recursive: true });
      await consentToMigration(workspace);
      return { workspace, databaseDir: join(root, "server-data", database) };
    },
  ],
  [
    "bd가 직접 띄운 서버의 DB보다 remote가 먼저 migration됨",
    async () => {
      await rm(join(ownServer, ".beads", ".env"), { force: true });
      return { workspace: ownServer, databaseDir: join(ownServer, ".beads", "dolt", database) };
    },
  ],
])(
  "%s: 화면이 실행하는 조회와 변경 감시, 쓰기가 이전 schema의 DB를 migration하지 않는다",
  async (_state, prepare) => {
    const { workspace, databaseDir } = await prepare();
    for (const [command, run] of SCREEN_COMMANDS) {
      await run(workspace);
      expect({ command, version: await schemaVersion(databaseDir) }).toEqual({
        command,
        version: previousVersion,
      });
    }
  },
  60_000,
);

async function readChangeFingerprint(cwd: string): Promise<void> {
  const opened = await openChangeFingerprint(cwd);
  if (!opened.ok) throw new Error(JSON.stringify(opened.error));
  await opened.value();
}

async function consentToMigration(workspace: string): Promise<void> {
  await writeFile(
    join(workspace, ".beads", ".env"),
    "BD_ALLOW_MIGRATE=1\nBD_ALLOW_REMOTE_MIGRATE=1\n",
  );
}

/** 서버가 실행 중인 DB이면 Dolt CLI가 그 서버에 연결해 읽습니다. */
async function schemaVersion(databaseDir: string): Promise<number> {
  const { stdout } = await execFileAsync(
    "dolt",
    [
      "sql",
      "--result-format",
      "json",
      "--query",
      "select max(version) as v from schema_migrations",
    ],
    { cwd: databaseDir },
  );
  // 서버에 연결해 읽은 값은 문자열로 출력됩니다.
  return Number(JSON.parse(stdout).rows[0].v);
}

function readOnlyOpenRefusal(kind: string) {
  return {
    ok: false,
    error: {
      message: expect.stringMatching(/database is at v\d+, binary expects v\d+/),
      schemaMigration: { kind },
    },
  };
}

/** bd가 쓴 JSON과 도움말은 여러 줄이므로, 중괄호 없는 한 줄이면 error 문장만 남은 것입니다. */
function refusal(kind: string, fields: { docsUrl?: unknown } = {}) {
  return {
    ok: false,
    error: {
      message: expect.stringMatching(/^[^\n{]*schema[^\n{]*$/),
      exitCode: 1,
      schemaMigration: {
        kind,
        databaseVersion: expect.any(Number),
        bdVersion: expect.any(Number),
        ...fields,
      },
    },
  };
}

function remoteRefusal() {
  return refusal("other", { docsUrl: expect.stringMatching(/^https:/) });
}

async function createdId(title: string): Promise<string> {
  const created = await createIssue(embedded, { title });
  if (!created.ok) throw new Error(JSON.stringify(created.error));
  return created.value;
}

/** 이미 실행 중인 서버의 DB를 가리키는 workspace를 만듭니다. */
async function servedWorkspace(
  name: string,
  metadata: Record<string, unknown>,
  port: number,
): Promise<string> {
  const workspace = join(root, name);
  await cp(embedded, workspace, { recursive: true });
  await pointToServer(workspace, metadata, port);
  return workspace;
}

async function addRemote(databaseDir: string, remoteDir: string): Promise<void> {
  await mkdir(remoteDir);
  await execFileAsync("dolt", ["remote", "add", "origin", `file://${remoteDir}`], {
    cwd: databaseDir,
  });
}

/**
 * remote에는 최신 schema를 올리고 로컬 DB는 이전 schema로 되돌립니다.
 * bd는 이 상태의 DB를 쓰기 가능하게 열면 묻지 않고 remote의 최신 schema로 fast-forward합니다.
 */
async function migrateOnlyRemote(databaseDir: string, remoteDir: string): Promise<void> {
  await addRemote(databaseDir, remoteDir);
  const revert = "call dolt_revert('HEAD', '--author', 'real-bd <real-bd@example.com>')";
  for (const args of [
    ["sql", "--query", revert],
    ["push", "origin", "main"],
    ["reset", "--hard", "HEAD~1"],
  ]) {
    await execFileAsync("dolt", args, { cwd: databaseDir });
  }
}

/** 비어 있는 포트에 서버를 띄우고, 연결을 받기 시작하면 그 포트를 돌려줍니다. */
async function startDoltServer(dataDir: string): Promise<number> {
  const port = await freePort();
  const started = spawn(
    "dolt",
    ["sql-server", "--host", "127.0.0.1", "--port", String(port), "--data-dir", dataDir],
    { cwd: dataDir, stdio: ["ignore", "pipe", "pipe"] },
  );
  server = started;
  await new Promise<void>((resolve, reject) => {
    let output = "";
    const read = (chunk: Buffer) => {
      output += chunk.toString();
      if (output.includes("Server ready")) resolve();
    };
    started.stdout.on("data", read);
    started.stderr.on("data", read);
    started.once("error", reject);
    started.once("exit", () => reject(new Error(`dolt sql-server가 끝났습니다.\n${output}`)));
  });
  return port;
}
