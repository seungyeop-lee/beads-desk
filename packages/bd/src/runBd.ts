import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { constants } from "node:os";
import { bdBin } from "./bdBin";
import { isRecord } from "./bdJson";
import {
  pendingSchemaMigration,
  readOnlyOpenRefusal,
  reportsMigrationRefusal,
  type PendingSchemaMigration,
} from "./schemaMigration";

export type BdResult = {
  code: number;
  stdout: string;
  stderr: string;
};

export type RunBdOptions = {
  cwd: string;
  /** 쓰기 명령이면 true입니다. 기다리는 읽기보다 먼저 실행합니다. */
  write?: boolean;
  /** 변경 감시가 DB 상태를 읽는 실행이면 true입니다. 화면 조회보다 먼저 실행하고, 대기 중인 쓰기보다는 뒤에 실행합니다. */
  watch?: boolean;
  /** 이 실행에서만 bd에 더 넘길 환경 변수입니다. */
  env?: Record<string, string>;
};

/**
 * bd가 실패하며 남긴 이유나 bd를 실행하지 못한 이유입니다. 번역하지 않은 원문을 담습니다.
 * bd가 stderr와 stdout JSON의 error 필드에 함께 썼으면 stderr 뒤에 error 필드를 붙여 담습니다. 이때 첫 줄은 stderr의 경고나 대기 줄일 수 있습니다.
 * bd가 stderr에 JSON을 썼으면 message에는 그 JSON 대신 error 필드를 담고, JSON 앞에 bd가 쓴 줄은 남깁니다.
 * bd가 이전 schema의 DB라서 거절했으면 schemaMigration에 거절 종류와 두 schema 버전을 담습니다.
 * 거절 JSON이 `bd migrate schema`를 선택지로 주지 않았으면 message에는 그 명령을 권하는 읽기 거절 문장 대신 거절 JSON의 error 필드를 담습니다.
 */
export type BdCommandError = {
  message: string;
  exitCode: number;
  schemaMigration?: PendingSchemaMigration;
};

/**
 * adapter가 입력이나 bd 출력을 보고 판단한 오류입니다. 문구를 담지 않으므로, 사람에게 보일 문구는 쓰는 쪽이 kind로 골라 그 언어로 씁니다.
 * 입력이 잘못되어 bd를 실행하지 않았으면 exitCode는 null이고, bd는 성공했지만 출력을 해석하지 못했으면 0입니다.
 */
export type BdAdapterError = { kind: BdErrorKind; exitCode: null | 0 };

export type BdErrorKind =
  | "emptyTitle"
  | "noChanges"
  | "invalidDeferDate"
  | "invalidDueAt"
  | "emptyIssueId"
  | "emptyTargetId"
  | "emptyGateId"
  | "emptyComment"
  | "emptyResponse"
  | "emptyLabel"
  | "notAwaitingHumanDecision"
  | "invalidStaleDays"
  | "unparsableOutput"
  | "missingCreatedIssueId"
  | "missingShownIssue";

export type BdError = BdCommandError | BdAdapterError;

export type BdOutcome<T> = { ok: true; value: T } | { ok: false; error: BdError };

/** 실행 파일을 찾지 못했을 때 셸과 같은 종료 코드를 돌려줍니다. */
const SPAWN_FAILURE_CODE = 127;
const DOLT_UNREACHABLE = /Dolt server unreachable/i;
/** 계속 실패하는 Dolt 서버를 요청마다 다시 확인하고 시작하지 않도록 workspace별로 기다리는 시간입니다. */
const DOLT_START_COOLDOWN_MS = 30_000;

/**
 * bd를 실행합니다. 같은 process 안의 모든 호출은 한 번에 하나씩 실행되고, 기다리는 실행은 쓰기, 변경 감시 읽기, 나머지 읽기 순서로 실행됩니다.
 * 같은 cwd와 인자의 화면 조회가 아직 시작하지 않은 채 기다리고 있으면, bd를 다시 실행하지 않고 그 조회의 결과를 함께 받습니다.
 * bd가 직접 띄우는 Dolt 서버에 연결하지 못했으면 `bd dolt start`로 켜고 한 번 다시 실행합니다.
 * 자동 시작을 끄거나 외부에서 관리한다고 bd가 판정한 서버는 켜지 않고, 실패한 결과를 그대로 돌려줍니다.
 */
export function runBd(args: string[], options: RunBdOptions): Promise<BdResult> {
  return serialized(args, options, async () => {
    const result = await spawnBd(args, options.cwd, options.env);
    if (
      result.code !== 0 &&
      DOLT_UNREACHABLE.test(failureReason(result) ?? "") &&
      (await startDoltServer(options.cwd))
    ) {
      return spawnBd(args, options.cwd, options.env);
    }
    return result;
  });
}

type BdProcessState = {
  writes: (() => Promise<void>)[];
  watchReads: (() => Promise<void>)[];
  reads: (() => Promise<void>)[];
  /** 아직 시작하지 않은 화면 조회의 결과입니다. 키는 cwd, 환경 변수, 인자입니다. */
  waitingReads: Map<string, Promise<BdResult>>;
  running: boolean;
  lastDoltStartAt: Map<string, number>;
};

// bd를 동시에 실행하면 같은 workspace의 Dolt가 손상될 수 있어 실행을 process 전체에서 직렬화합니다.
// 화면은 쓰기가 끝날 때마다 다시 조회하므로, 쓰기가 읽기 뒤에 줄 서면 연달아 고친 값이 몇 초씩 늦게 저장됩니다.
// 변경 감시 읽기는 화면 조회보다 먼저 실행합니다. 조회가 쌓여 있는 동안에는 invalidate가 그만큼 늦어지기 때문입니다.
// 기다리는 같은 화면 조회는 한 번만 실행합니다. invalidate 하나에 열린 탭마다 같은 조회를 다시 요청하므로,
// 따로 실행하면 탭 수만큼 같은 bd 실행이 줄을 서서 마지막 탭의 화면이 그만큼 늦게 바뀝니다.
// 이 module은 instrumentation과 route handler에 서로 다른 사본으로 들어가므로 상태를 globalThis에 둡니다.
const PROCESS_STATE_KEY = Symbol.for("beads-desk.bd.processState");

function processState(): BdProcessState {
  const holder = globalThis as { [PROCESS_STATE_KEY]?: BdProcessState };
  holder[PROCESS_STATE_KEY] ??= {
    writes: [],
    watchReads: [],
    reads: [],
    waitingReads: new Map(),
    running: false,
    lastDoltStartAt: new Map(),
  };
  return holder[PROCESS_STATE_KEY];
}

function serialized(
  args: string[],
  options: RunBdOptions,
  operation: () => Promise<BdResult>,
): Promise<BdResult> {
  const state = processState();
  if (options.write || options.watch) {
    return new Promise((resolve, reject) => {
      const queue = options.write ? state.writes : state.watchReads;
      queue.push(() => operation().then(resolve, reject));
      void drain(state);
    });
  }

  // 이미 시작한 조회는 이 호출보다 먼저 끝난 쓰기를 읽지 못했을 수 있어 붙지 않습니다.
  // 아직 시작하지 않은 조회는 이 호출 뒤에 시작하고 기다리는 쓰기도 그보다 먼저 실행되므로, 붙어도 새 값을 받습니다.
  const key = JSON.stringify([options.cwd, options.env, ...args]);
  const waiting = state.waitingReads.get(key);
  if (waiting) return waiting;

  const { promise, resolve, reject } = Promise.withResolvers<BdResult>();
  state.waitingReads.set(key, promise);
  state.reads.push(() => {
    state.waitingReads.delete(key);
    return operation().then(resolve, reject);
  });
  void drain(state);
  return promise;
}

async function drain(state: BdProcessState): Promise<void> {
  if (state.running) return;
  state.running = true;
  try {
    for (let next = nextJob(state); next; next = nextJob(state)) await next();
  } finally {
    state.running = false;
  }
}

function nextJob(state: BdProcessState): (() => Promise<void>) | undefined {
  return state.writes.shift() ?? state.watchReads.shift() ?? state.reads.shift();
}

async function startDoltServer(cwd: string): Promise<boolean> {
  const { lastDoltStartAt } = processState();
  const now = Date.now();
  if (now - (lastDoltStartAt.get(cwd) ?? 0) < DOLT_START_COOLDOWN_MS) {
    return false;
  }
  lastDoltStartAt.set(cwd, now);
  if (!(await bdStartsDoltServer(cwd))) return false;
  const result = await spawnBd(["dolt", "start"], cwd);
  return result.code === 0;
}

// `bd dolt start`는 자동 시작을 끈 workspace에서도 서버를 띄우고, 포트를 지정한 workspace에서는 그 포트에 bd 자신의 서버를 띄웁니다.
// bd dolt status --json은 자동 시작을 끈 설정, 포트나 외부 host를 지정한 설정, shared server처럼 bd가 서버를 띄우지 않는 workspace에
// "mode": "external"을 붙이므로, 이 판정을 그대로 따릅니다. 출력을 해석하지 못하면 서버를 띄우지 않습니다.
// bd는 BEADS_TEST_MODE=1이면 자동 시작을 끄지만 dolt status에는 mode를 붙이지 않으므로, bd가 읽는 이 변수를 같은 조건으로 직접 봅니다.
// 이 변수는 bdEnv가 그대로 넘겨 bd에도 같은 값이 전달됩니다.
async function bdStartsDoltServer(cwd: string): Promise<boolean> {
  if (process.env.BEADS_TEST_MODE === "1") return false;
  const status = await spawnBd(["dolt", "status", "--json"], cwd);
  if (status.code !== 0) return false;
  try {
    const output: unknown = JSON.parse(status.stdout);
    return isRecord(output) && output.mode !== "external";
  } catch {
    return false;
  }
}

// 대화형 UI 요청마다 Dolt auto-push가 일어나지 않도록 항상 sandbox mode로 실행합니다.
function spawnBd(
  args: string[],
  cwd: string,
  extraEnv?: Record<string, string>,
): Promise<BdResult> {
  let bin: string;
  try {
    bin = bdBin();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return Promise.resolve({ code: SPAWN_FAILURE_CODE, stdout: "", stderr: message });
  }
  return new Promise((resolve) => {
    // spawn을 정적 분석하면 Turbopack이 프로젝트 전체를 server 출력 추적 대상에 넣습니다.
    const child = spawn(/*turbopackIgnore: true*/ bin, ["--sandbox", ...args], {
      cwd,
      env: { ...bdEnv(), ...extraEnv },
      shell: false,
      windowsHide: true,
    });
    const stdout: string[] = [];
    const stderr: string[] = [];
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => stdout.push(chunk));
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => stderr.push(chunk));

    child.on("error", (error) =>
      resolve({ code: SPAWN_FAILURE_CODE, stdout: "", stderr: spawnErrorMessage(error, cwd) }),
    );
    child.on("close", (code, signal) =>
      resolve({
        code: code ?? signalExitCode(signal),
        stdout: stdout.join(""),
        stderr: stderr.join(""),
      }),
    );
  });
}

// cwd가 없을 때도 Node는 bd 실행 파일을 찾지 못했을 때와 같은 ENOENT를 냅니다.
function spawnErrorMessage(error: NodeJS.ErrnoException, cwd: string): string {
  return error.code === "ENOENT" && !existsSync(cwd)
    ? `workspace directory does not exist: ${cwd}`
    : error.message;
}

// signal로 종료되면 Node는 종료 코드를 null로 넘깁니다. 셸처럼 128 + signal 번호로 바꿔 실패로 다룹니다.
function signalExitCode(signal: NodeJS.Signals | null): number {
  return 128 + (signal ? constants.signals[signal] : 0);
}

/** 호출한 쪽이 cwd로 정한 workspace 대신 다른 DB를 bd가 열게 하는 변수입니다. bd는 `BEADS_DIR`가 있으면 cwd의 `.beads`를 쓰지 않습니다. */
const DB_LOCATION_ENV = new Set(["BEADS_DIR", "BEADS_DB", "BD_DB"]);

/**
 * bd에 schema migration 동의를 미리 주는 변수입니다. bd 1.4.0은 어떤 명령에서든 이 값이 있으면 이전 schema의 DB를 묻지 않고 migration하고,
 * `BD_ALLOW_REMOTE_MIGRATE`는 shared server와 remote-migrate gate까지 통과시킵니다.
 * migration은 되돌릴 수 없으므로, 사용자가 셸에 둔 동의 때문에 화면 조회 한 번으로 workspace DB가 migration되지 않게 지웁니다.
 */
const MIGRATION_CONSENT_ENV = new Set(["BD_ALLOW_MIGRATE", "BD_ALLOW_REMOTE_MIGRATE"]);

// bd는 설정 key마다 `BD_<KEY>` 환경 변수를 읽으므로, 사용자가 셸에 export한 bd 설정이 서버를 거쳐 bd까지 전달됩니다.
// 그중 adapter가 해석하는 출력 형태를 바꾸는 값은 고정하고, 다른 DB를 가리키는 값과 migration 동의는 지웁니다.
// `BD_READONLY`, `BEADS_ACTOR`, Dolt 서버 접속 정보처럼 사용자가 의도해서 둔 설정은 그대로 넘깁니다.
function bdEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    // `BD_JSON_ENVELOPE=1`이면 `--json` 출력이 `{"data": ...}`로 감싸져, adapter가 이슈를 하나도 찾지 못합니다.
    BD_JSON_ENVELOPE: "0",
    // json 설정이 켜지면 `--json`을 주지 않은 `bd version`도 JSON을 출력합니다.
    // 지우지 않고 false로 두어야 workspace의 config.yaml에서 켠 값까지 덮어씁니다. 명령에 준 `--json`은 이 값보다 우선합니다.
    BD_JSON: "false",
  };
  // Windows는 환경 변수 이름의 대소문자를 구분하지 않아 `Beads_Dir`나 `Bd_Allow_Migrate`도 bd에 같은 값으로 전달되므로, 이름은 대문자로 바꿔 비교합니다.
  for (const key of Object.keys(env)) {
    const name = key.toUpperCase();
    if (DB_LOCATION_ENV.has(name) || MIGRATION_CONSENT_ENV.has(name)) delete env[key];
  }
  return env;
}

/** bd를 실행하고 JSON 출력을 해석합니다. */
export async function runBdJson(
  cwd: string,
  args: string[],
  options: Omit<RunBdOptions, "cwd"> = {},
): Promise<BdOutcome<unknown>> {
  const result = await runBdChecked(cwd, args, options);
  if (!result.ok) {
    return result;
  }
  try {
    return { ok: true, value: JSON.parse(result.value) };
  } catch {
    return outputError("unparsableOutput");
  }
}

/** bd를 실행하고, 실패하면 bd가 남긴 실패 이유를 오류 메시지로 돌려줍니다. 성공하면 stdout을 돌려줍니다. */
export async function runBdChecked(
  cwd: string,
  args: string[],
  options: Omit<RunBdOptions, "cwd"> = {},
): Promise<{ ok: true; value: string } | { ok: false; error: BdCommandError }> {
  const result = await runBd(args, { cwd, ...options });
  if (result.code !== 0) {
    return { ok: false, error: await commandError(result, { cwd, ...options }) };
  }
  return { ok: true, value: result.stdout };
}

/** 실패한 bd 실행에서 bd가 남긴 실패 이유를 꺼냅니다. options는 그 실행에 쓴 값입니다. */
export async function commandError(
  result: BdResult,
  options: RunBdOptions,
): Promise<BdCommandError> {
  const failure = jsonFailure(result.stderr);
  const message =
    failureReason(failure ? { ...result, stderr: failure.reason } : result) ??
    `bd exited with code ${result.code}.`;
  const exitCode = result.code;
  const schemaMigration = pendingSchemaMigration(message, failure?.report ?? null);
  if (schemaMigration) return { message, exitCode, schemaMigration };

  const readRefusal = readOnlyOpenRefusal(message);
  if (!readRefusal) return { message, exitCode };
  // schema가 없는 빈 DB(v0)를 bd sql로 열면 bd가 묻지 않고 schema를 만들므로, 이전 schema가 있는 DB에만 실행합니다.
  const refusal = readRefusal.databaseVersion > 0 ? await writableOpenRefusal(options) : null;
  if (!refusal) return { message, exitCode, schemaMigration: readRefusal };
  const kind = refusal.schemaMigration?.kind;
  return kind === "plain" || kind === "sharedServer"
    ? { ...refusal, message, exitCode }
    : { ...refusal, exitCode };
}

/**
 * 아래 값이 없으면 bd sql이 DB를 쓰기 가능하게 열면서 묻지 않고 migration할 수 있습니다.
 * - bd는 환경에 없는 변수를 workspace의 `.beads/.env`에서 읽으므로, migration 동의는 bdEnv처럼 지우지 않고 끈 값으로 넘깁니다.
 * - bd는 remote가 이미 migration되었으면 로컬 DB를 그 schema로 fast-forward합니다. `BD_SMART_GATE`를 끄면 그 대신 거절합니다.
 */
const REFUSE_MIGRATION_ENV = {
  BD_ALLOW_MIGRATE: "0",
  BD_ALLOW_REMOTE_MIGRATE: "0",
  BD_SMART_GATE: "0",
};

/**
 * 읽기 거절 문장은 DB의 종류와 관계없이 같으므로, 같은 DB를 쓰기 가능하게 열게 해 거절 종류가 든 JSON을 받습니다.
 * `BD_READONLY`를 켠 환경에서는 bd sql도 읽기 전용으로 열려 같은 문장으로 거절되고, `MIGRATION-FREEZE` 파일이 있는 workspace에서는
 * bd가 DB를 열기 전에 bd sql을 막습니다. 이렇게 거절 JSON을 받지 못하면 null을 돌려줍니다.
 */
async function writableOpenRefusal(
  options: RunBdOptions,
): Promise<{ message: string; schemaMigration?: PendingSchemaMigration } | null> {
  const result = await runBd(["sql", "--json", "SELECT 1"], {
    ...options,
    env: REFUSE_MIGRATION_ENV,
  });
  const failure = jsonFailure(result.stderr);
  if (!failure) return null;
  const { reason: message, report } = failure;
  const schemaMigration = pendingSchemaMigration(message, report);
  if (schemaMigration) return { message, schemaMigration };
  return reportsMigrationRefusal(report) ? { message } : null;
}

// bd create --json 같은 명령은 실패 이유를 stdout의 {"error": ...}로 출력하면서, stderr에는 workspace gate 대기 줄이나
// .beads 권한 경고만 쓸 수 있습니다. stderr만 고르면 그 줄이 실패 이유를 가리므로, 둘 다 있으면 stderr 뒤에 실패 이유를 붙입니다.
// 명령 도움말은 stderr의 끝이므로, 실패 이유를 뒤에 붙이기 전에 뺍니다.
function failureReason(result: BdResult): string | null {
  const stderr = result.stderr.replace(COMMAND_USAGE, "");
  const stdoutError = jsonError(result.stdout);
  if (!stderr.trim()) return stdoutError;
  return stdoutError === null ? stderr : `${stderr.trimEnd()}\n${stdoutError}`;
}

/**
 * bd supersede와 duplicate가 실패할 때 stderr 끝에 붙이는 명령 도움말입니다. 실패 이유를 이미 다른 줄이나 stdout JSON에 썼으면
 * 도움말 앞에 `Error: exit code 1`도 쓰는데, 종료 코드는 BdResult에 있고 이유를 알려 주지 않으므로 함께 맞춥니다.
 * 도움말의 명령 이름은 환경 변수 `BD_NAME`에 따라 달라지므로 비교하지 않고, `Usage:`뿐인 줄과 그다음의 들여쓴 줄로 찾습니다.
 */
const COMMAND_USAGE = /\s*^(?:Error: exit code \d+\n)?Usage:\n[ \t]+\S[\s\S]*$/m;

/** bd가 stderr에 쓰는 JSON입니다. 한 줄이거나, 첫 줄과 마지막 줄이 중괄호뿐인 여러 줄입니다. */
const JSON_BLOCK = /^\{(?:.*|\n[\s\S]*?\n)\}$/m;

/**
 * --json 명령이 stderr에 쓴 실패 JSON과, 그 JSON을 error 문장으로 바꾼 실패 이유를 돌려줍니다. 실패 JSON이 없으면 null을 돌려줍니다.
 * JSON의 나머지 필드는 에이전트에게 쓴 지시이고 JSON 뒤에는 명령 도움말이 붙으므로 실패 이유에서 뺍니다. JSON 앞에 쓴 줄은 남깁니다.
 */
function jsonFailure(stderr: string): { reason: string; report: Record<string, unknown> } | null {
  const block = JSON_BLOCK.exec(stderr);
  if (!block) return null;
  const report = errorReport(block[0]);
  if (!report) return null;
  const before = stderr.slice(0, block.index);
  // bd update와 close는 거부 사유를 줄로 쓴 뒤 실패한 이슈 수와 목록을 failed가 든 JSON으로 다시 씁니다.
  const repeatsReason = Array.isArray(report.failed) && before.trim() !== "";
  return { reason: repeatsReason ? before.trimEnd() : before + report.error, report };
}

function jsonError(text: string): string | null {
  return errorReport(text)?.error ?? null;
}

function errorReport(text: string): (Record<string, unknown> & { error: string }) | null {
  try {
    const output: unknown = JSON.parse(text);
    return isRecord(output) && typeof output.error === "string"
      ? { ...output, error: output.error }
      : null;
  } catch {
    return null;
  }
}

/** 입력이 잘못되어 bd를 실행하지 않은 오류입니다. */
export function inputError(kind: BdErrorKind): { ok: false; error: BdAdapterError } {
  return { ok: false, error: { kind, exitCode: null } };
}

/** bd는 성공했지만 출력에서 기대한 값을 찾지 못한 오류입니다. */
export function outputError(kind: BdErrorKind): { ok: false; error: BdAdapterError } {
  return { ok: false, error: { kind, exitCode: 0 } };
}

// bd는 id를 빈 값으로 받으면 마지막으로 다룬 이슈를 대상으로 삼는 명령이 있어, 빈 id는 bd를 실행하지 않고 거부합니다.

/** id에서 앞뒤 공백을 제거한 값을 검사합니다. 비어 있으면 kind로 입력 오류를 돌려줍니다. */
export function trimmedId(id: string, kind: BdErrorKind): BdOutcome<string> {
  const trimmed = id.trim();
  return trimmed.length > 0 ? { ok: true, value: trimmed } : inputError(kind);
}

/** id마다 앞뒤 공백을 제거한 값을 검사합니다. 하나라도 비어 있으면 kind로 입력 오류를 돌려줍니다. */
export function trimmedIds(ids: string[], kind: BdErrorKind): BdOutcome<string[]> {
  const trimmed = ids.map((id) => id.trim());
  return trimmed.every((id) => id.length > 0) ? { ok: true, value: trimmed } : inputError(kind);
}
