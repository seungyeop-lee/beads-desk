import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { fakeBdWorkspace } from "./fakeBd.testkit";
import { runBd, runBdChecked } from "./runBd";

const fakeBd = fakeBdWorkspace("beads-desk-bd-");
const { useFakeBdScript: useFakeBd } = fakeBd;

/** bd가 직접 띄우는 서버가 꺼져 있을 때 bd 1.4.0의 `bd dolt status --json` 출력입니다. mode 필드가 없습니다. */
const BD_MANAGED_STATUS =
  '{"data_dir": "", "pid": 0, "port": 0, "running": false, "schema_version": 1}';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("runBd", () => {
  test("지정한 cwd에서 --sandbox를 붙여 bd를 실행하고 출력을 돌려준다", async () => {
    await useFakeBd('echo "cwd=$(pwd) args=$*"\necho "stderr line" >&2');

    const result = await runBd(["list", "--json"], { cwd: fakeBd.workDir });

    expect(result).toEqual({
      code: 0,
      stdout: `cwd=${fakeBd.workDir} args=--sandbox list --json\n`,
      stderr: "stderr line\n",
    });
  });

  test("bd의 종료 코드를 그대로 돌려준다", async () => {
    await useFakeBd("exit 3");

    const result = await runBd(["show", "x"], { cwd: fakeBd.workDir });

    expect(result.code).toBe(3);
  });

  test("bd가 signal로 종료되면 셸 관례대로 128에 signal 번호를 더한 종료 코드를 돌려준다", async () => {
    await useFakeBd("kill -KILL $$");

    const result = await runBd(["list"], { cwd: fakeBd.workDir });

    expect(result.code).toBe(137);
  });

  test("bd 실행 파일이 없으면 종료 코드 127과 실행 오류 메시지를 돌려준다", async () => {
    vi.stubEnv("BD_BIN", join(fakeBd.workDir, "missing-bd"));

    const result = await runBd(["list"], { cwd: fakeBd.workDir });

    expect(result.code).toBe(127);
    expect(result.stderr).toContain("ENOENT");
  });

  test("Windows에서 실행할 bd.exe를 찾지 못하면 bd를 실행하지 않고 종료 코드 127과 BD_BIN 안내를 돌려준다", async () => {
    const platform = Object.getOwnPropertyDescriptor(process, "platform")!;
    Object.defineProperty(process, "platform", { ...platform, value: "win32" });
    vi.stubEnv("BD_BIN", "");
    vi.stubEnv("PATH", fakeBd.workDir);

    try {
      const result = await runBd(["list"], { cwd: fakeBd.workDir });

      expect(result.code).toBe(127);
      expect(result.stderr).toContain("Set BD_BIN to the full path of bd.exe");
    } finally {
      Object.defineProperty(process, "platform", platform);
    }
  });

  test("실행할 디렉터리가 없으면 bd가 없다는 오류 대신 디렉터리가 없다고 알린다", async () => {
    await useFakeBd("echo ok");
    const missing = join(fakeBd.workDir, "deleted-workspace");

    const result = await runBd(["list"], { cwd: missing });

    expect(result).toEqual({
      code: 127,
      stdout: "",
      stderr: `workspace directory does not exist: ${missing}`,
    });
  });

  test("동시에 요청해도 bd를 한 번에 하나씩 실행한다", async () => {
    const log = join(fakeBd.workDir, "runs.log");
    await useFakeBd(`echo start >> "${log}"\nsleep 0.1\necho end >> "${log}"`);

    await Promise.all([
      runBd(["list"], { cwd: fakeBd.workDir }),
      runBd(["ready"], { cwd: fakeBd.workDir }),
      runBd(["blocked"], { cwd: fakeBd.workDir }),
    ]);

    expect(await readFile(log, "utf8")).toBe("start\nend\nstart\nend\nstart\nend\n");
  });

  test("기다리는 쓰기를 기다리는 읽기보다 먼저 실행한다", async () => {
    const log = join(fakeBd.workDir, "runs.log");
    await useFakeBd(`echo "$2" >> "${log}"\nsleep 0.1`);

    await Promise.all([
      runBd(["show"], { cwd: fakeBd.workDir }),
      runBd(["list"], { cwd: fakeBd.workDir }),
      runBd(["update"], { cwd: fakeBd.workDir, write: true }),
      runBd(["ready"], { cwd: fakeBd.workDir }),
      runBd(["close"], { cwd: fakeBd.workDir, write: true }),
    ]);

    expect(await readFile(log, "utf8")).toBe("show\nupdate\nclose\nlist\nready\n");
  });

  test("변경 감시 읽기를 화면 조회보다 먼저, 쓰기보다는 뒤에 실행한다", async () => {
    const log = join(fakeBd.workDir, "runs.log");
    await useFakeBd(`echo "$2" >> "${log}"\nsleep 0.1`);

    await Promise.all([
      runBd(["show"], { cwd: fakeBd.workDir }),
      runBd(["list"], { cwd: fakeBd.workDir }),
      runBd(["update"], { cwd: fakeBd.workDir, write: true }),
      runBd(["sql"], { cwd: fakeBd.workDir, watch: true }),
      runBd(["ready"], { cwd: fakeBd.workDir }),
      runBd(["close"], { cwd: fakeBd.workDir, write: true }),
    ]);

    expect(await readFile(log, "utf8")).toBe("show\nupdate\nclose\nsql\nlist\nready\n");
  });

  test("기다리는 화면 조회와 같은 조회는 bd를 다시 실행하지 않고 같은 결과를 받는다", async () => {
    const log = join(fakeBd.workDir, "runs.log");
    await useFakeBd(`echo "$2" >> "${log}"\nsleep 0.1\necho "$2 result"`);
    const running = runBd(["show"], { cwd: fakeBd.workDir });

    const [first, second] = await Promise.all([
      runBd(["list"], { cwd: fakeBd.workDir }),
      runBd(["list"], { cwd: fakeBd.workDir }),
    ]);
    await running;

    expect(await readFile(log, "utf8")).toBe("show\nlist\n");
    expect(first.stdout).toBe("list result\n");
    expect(second.stdout).toBe("list result\n");
  });

  test("이미 실행을 시작한 같은 조회에는 붙지 않고 bd를 다시 실행한다", async () => {
    const log = join(fakeBd.workDir, "runs.log");
    await useFakeBd(`echo "$2" >> "${log}"\nsleep 0.1`);

    // 큐가 비어 있으므로 첫 조회는 요청과 동시에 실행을 시작합니다.
    await Promise.all([
      runBd(["list"], { cwd: fakeBd.workDir }),
      runBd(["list"], { cwd: fakeBd.workDir }),
    ]);

    expect(await readFile(log, "utf8")).toBe("list\nlist\n");
  });

  test("같은 쓰기가 여러 번 기다리고 있으면 모두 실행한다", async () => {
    const log = join(fakeBd.workDir, "runs.log");
    await useFakeBd(`echo "$2" >> "${log}"\nsleep 0.1`);

    await Promise.all([
      runBd(["show"], { cwd: fakeBd.workDir }),
      runBd(["update"], { cwd: fakeBd.workDir, write: true }),
      runBd(["update"], { cwd: fakeBd.workDir, write: true }),
    ]);

    expect(await readFile(log, "utf8")).toBe("show\nupdate\nupdate\n");
  });

  test("하나로 합친 조회는 시작하기 전에 들어온 쓰기를 반영한 값을 모두에게 돌려준다", async () => {
    const state = join(fakeBd.workDir, "state");
    const log = join(fakeBd.workDir, "runs.log");
    await writeFile(state, "before\n");
    await useFakeBd(
      `echo "$2" >> "${log}"
if [ "$2" = "update" ]; then echo after > "${state}"; exit 0; fi
sleep 0.1
cat "${state}"`,
    );

    const [, first, second] = await Promise.all([
      runBd(["show"], { cwd: fakeBd.workDir }),
      runBd(["list"], { cwd: fakeBd.workDir }),
      runBd(["list"], { cwd: fakeBd.workDir }),
      runBd(["update"], { cwd: fakeBd.workDir, write: true }),
    ]);

    expect(await readFile(log, "utf8")).toBe("show\nupdate\nlist\n");
    expect(first.stdout).toBe("after\n");
    expect(second.stdout).toBe("after\n");
  });

  // bd 1.4.0은 쓰기 명령의 연결 실패를 --json이면 stdout JSON으로, 읽기 명령의 연결 실패는 --json이어도 stderr로 알립니다.
  test.each([
    {
      reportedOn: "stderr",
      args: ["list", "--json"],
      failure:
        'echo "Error: failed to open database: Dolt server unreachable at 127.0.0.1:3308" >&2',
    },
    {
      reportedOn: "stdout JSON",
      args: ["create", "--json", "--title=x"],
      failure:
        'echo \'{"error": "could not verify workspace identity before opening the database: Dolt server unreachable at 127.0.0.1:3308", "schema_version": 1}\'',
    },
  ])(
    "bd가 관리하는 Dolt 서버에 연결하지 못하면 bd dolt start 후 한 번 다시 실행한다(실패를 알린 곳: $reportedOn)",
    async ({ args, failure }) => {
      const started = join(fakeBd.workDir, "dolt-started");
      await useFakeBd(
        [
          `if [ "$2 $3" = "dolt status" ]; then echo '${BD_MANAGED_STATUS}'; exit 0; fi`,
          `if [ "$2 $3" = "dolt start" ]; then touch "${started}"; exit 0; fi`,
          `if [ ! -f "${started}" ]; then ${failure}; exit 1; fi`,
          "echo ok",
        ].join("\n"),
      );

      const result = await runBd(args, { cwd: fakeBd.workDir });

      expect(result).toMatchObject({ code: 0, stdout: "ok\n" });
    },
  );

  // bd dolt status --json은 bd가 서버를 띄우지 않는 설정(자동 시작을 끈 설정, 포트를 지정한 설정 등)이면 "mode": "external"을 붙입니다.
  test.each([
    {
      setting: "자동 시작을 끈 workspace",
      args: ["list", "--json"],
      response: {
        stderr:
          "Error: failed to open database: Dolt server unreachable at 127.0.0.1:60288: dial tcp 127.0.0.1:60288: connect: connection refused\n\nDolt server auto-start is disabled (dolt.auto-start: false).\nStart the server manually:\n  bd dolt start",
      },
      message:
        "Error: failed to open database: Dolt server unreachable at 127.0.0.1:60288: dial tcp 127.0.0.1:60288: connect: connection refused\n\nDolt server auto-start is disabled (dolt.auto-start: false).\nStart the server manually:\n  bd dolt start\n",
    },
    {
      setting: "BEADS_DOLT_SERVER_PORT로 외부 서버를 지정한 workspace",
      args: ["create", "--json", "--title=x"],
      response: {
        stdout: JSON.stringify({
          error:
            "could not verify workspace identity before opening the database: Dolt server unreachable at 127.0.0.1:60399: dial tcp 127.0.0.1:60399: connect: connection refused\n\nBEADS_DOLT_SERVER_PORT declares the Dolt server at 127.0.0.1:60399 externally managed, so bd did not start one.\nStart that server, or point bd at the right endpoint.",
          schema_version: 1,
        }),
      },
      message:
        "could not verify workspace identity before opening the database: Dolt server unreachable at 127.0.0.1:60399: dial tcp 127.0.0.1:60399: connect: connection refused\n\nBEADS_DOLT_SERVER_PORT declares the Dolt server at 127.0.0.1:60399 externally managed, so bd did not start one.\nStart that server, or point bd at the right endpoint.",
    },
  ])(
    "$setting: Dolt 서버에 연결하지 못해도 bd dolt start를 실행하지 않고 bd의 오류와 안내를 그대로 돌려준다",
    async ({ args, response, message }) => {
      await fakeBd.useFakeBd({
        [args.join(" ")]: { ...response, code: 1 },
        "dolt status --json": {
          stdout: '{"mode": "external", "running": false, "schema_version": 1}',
        },
        "dolt start": { stdout: "Dolt server started" },
      });

      const result = await runBdChecked(fakeBd.workDir, args);

      expect(result).toEqual({ ok: false, error: { message, exitCode: 1 } });
      expect(await fakeBd.callsLog()).not.toContain("dolt start");
    },
  );

  test("BEADS_TEST_MODE=1이면 bd dolt status에 mode 필드가 없어도 bd dolt start를 실행하지 않고 bd의 오류를 그대로 돌려준다", async () => {
    vi.stubEnv("BEADS_TEST_MODE", "1");
    const stderr =
      "Error: failed to open database: Dolt server unreachable at 127.0.0.1:1: dial tcp 127.0.0.1:1: connect: connection refused\n\nThe Dolt server may not be running. Try:\n  bd dolt start\n";
    await fakeBd.useFakeBd({
      "list --json": { stderr: stderr.trimEnd(), code: 1 },
      "dolt status --json": { stdout: BD_MANAGED_STATUS },
      "dolt start": { stdout: "Dolt server started" },
    });

    const result = await runBdChecked(fakeBd.workDir, ["list", "--json"]);

    expect(result).toEqual({ ok: false, error: { message: stderr, exitCode: 1 } });
    expect(await fakeBd.callsLog()).not.toContain("dolt start");
  });

  test("같은 workspace에서 bd dolt start가 실패하면 잠시 다시 시도하지 않는다", async () => {
    const attempts = join(fakeBd.workDir, "dolt-attempts.log");
    await useFakeBd(
      [
        `if [ "$2 $3" = "dolt status" ]; then echo '${BD_MANAGED_STATUS}'; exit 0; fi`,
        'if [ "$2" = "dolt" ] && [ "$3" = "start" ]; then echo attempt >> "' +
          attempts +
          '"; exit 1; fi',
        'echo "Dolt server unreachable at 127.0.0.1:3308" >&2',
        "exit 1",
      ].join("\n"),
    );

    const first = await runBd(["list"], { cwd: fakeBd.workDir });
    const second = await runBd(["list"], { cwd: fakeBd.workDir });

    expect([first.code, second.code]).toEqual([1, 1]);
    expect(await readFile(attempts, "utf8")).toBe("attempt\n");
  });

  // Windows는 환경 변수 이름의 대소문자를 구분하지 않으므로, 대소문자를 섞은 이름도 bd에는 같은 DB 위치와 migration 동의로 전달됩니다.
  // 그래서 가짜 bd는 지우거나 꺼야 하는 변수를 이름의 대소문자와 관계없이 찾습니다.
  test.each([
    {
      nameCase: "대문자 이름",
      dbLocation: ["BEADS_DIR", "BEADS_DB", "BD_DB"],
      migrationAllowed: ["BD_ALLOW_MIGRATE", "BD_ALLOW_REMOTE_MIGRATE", "BD_SMART_GATE"],
    },
    {
      nameCase: "대소문자를 섞은 이름",
      dbLocation: ["Beads_Dir", "beads_db", "Bd_Db"],
      migrationAllowed: ["Bd_Allow_Migrate", "bd_allow_remote_migrate", "Bd_Smart_Gate"],
    },
  ])(
    "$nameCase: 셸에서 물려받은 bd 설정 가운데 출력 형태를 바꾸는 값은 고정하고, DB 위치는 지우고, migration을 허용하는 값은 끄고, 나머지는 그대로 넘긴다",
    async ({ dbLocation, migrationAllowed }) => {
      await useFakeBd(
        [
          'echo "envelope=$BD_JSON_ENVELOPE json=$BD_JSON"',
          "echo \"db_location=$(env | grep -ciE '^(beads_dir|beads_db|bd_db)=')\"",
          "env | grep -iE '^bd_(allow_(remote_)?migrate|smart_gate)=' | sort",
          'echo "readonly=$BD_READONLY actor=$BEADS_ACTOR"',
        ].join("\n"),
      );
      vi.stubEnv("BD_JSON_ENVELOPE", "1");
      vi.stubEnv("BD_JSON", "true");
      for (const name of dbLocation) vi.stubEnv(name, "/elsewhere/.beads");
      for (const name of migrationAllowed) vi.stubEnv(name, "1");
      vi.stubEnv("BD_READONLY", "true");
      vi.stubEnv("BEADS_ACTOR", "someone");

      const result = await runBd(["list"], { cwd: fakeBd.workDir });

      expect(result.stdout).toBe(
        "envelope=0 json=false\ndb_location=0\nBD_ALLOW_MIGRATE=0\nBD_ALLOW_REMOTE_MIGRATE=0\nBD_SMART_GATE=0\nreadonly=true actor=someone\n",
      );
    },
  );
});

describe("runBdChecked", () => {
  test("--json 명령이 stderr 없이 stdout의 error 필드로 실패를 알리면 그 내용을 오류 메시지로 쓴다", async () => {
    await useFakeBd(
      `echo '{"error": "validation failed: invalid issue type: nope", "schema_version": 1}'\nexit 1`,
    );

    const result = await runBdChecked(fakeBd.workDir, ["create", "--json"]);

    expect(result).toEqual({
      ok: false,
      error: { message: "validation failed: invalid issue type: nope", exitCode: 1 },
    });
  });

  // bd 1.4.0에서 실제로 실행해 얻은 출력입니다. 경로를 줄이고, 오류 끝의 BEADS_SKIP_IDENTITY_CHECK 안내는 뺐습니다.
  test.each([
    {
      line: "workspace gate 대기 줄",
      stderr:
        'waiting for another bd process on this workspace ("another bd process (no holder info recorded)")...',
      error:
        "a maintenance operation is running on this workspace; retry when it completes (waited 30s; set BEADS_GATE_WAIT_TIMEOUT to wait longer): workspacegate: /ws/.beads.gate.lock (shared mode) held by another bd process (no holder info recorded): workspace gate busy",
    },
    {
      line: ".beads 권한 경고",
      stderr:
        "Warning: /ws/.beads has permissions 0755 (recommended: 0700). Run: chmod 700 /ws/.beads\nWarning: /ws/.beads has permissions 0755 (recommended: 0700). Run: chmod 700 /ws/.beads",
      error:
        "could not verify workspace identity before opening the database: Dolt server unreachable at 127.0.0.1:60843: dial tcp 127.0.0.1:60843: connect: connection refused\n\nDolt server auto-start is disabled (dolt.auto-start: false).\nStart the server manually:\n  bd dolt start",
    },
    {
      line: "circuit breaker 기록",
      stderr:
        "2026/12/11 15:06:57 [circuit-breaker] 127.0.0.1:60399/t: closed → open (tripped after 5 failures in 11.061s)",
      error:
        "could not verify workspace identity before opening the database: Dolt server unreachable at 127.0.0.1:60399: dial tcp 127.0.0.1:60399: connect: connection refused\n\nBEADS_DOLT_SERVER_PORT declares the Dolt server at 127.0.0.1:60399 externally managed, so bd did not start one.\nStart that server, or point bd at the right endpoint.",
    },
  ])(
    "--json 명령이 실패 이유를 stdout JSON에 쓰면 stderr에 쓴 줄 뒤에 그 실패 이유를 붙인다(stderr에 쓴 줄: $line)",
    async ({ stderr, error }) => {
      await fakeBd.useFakeBd({
        "create --json --title=x": {
          stdout: JSON.stringify({ error, schema_version: 1 }),
          stderr,
          code: 1,
        },
      });

      const result = await runBdChecked(fakeBd.workDir, ["create", "--json", "--title=x"]);

      expect(result).toEqual({
        ok: false,
        error: { message: `${stderr}\n${error}`, exitCode: 1 },
      });
    },
  );

  test("--json 명령이 migration 동의를 요구하며 JSON으로 실패하면 error 필드만 원문으로 남긴다", async () => {
    const refusal = await fakeBd.fixture("migrate-consent-error.json");
    await useFakeBd(`cat >&2 <<'REFUSAL'\n${refusal}REFUSAL\nexit 1`);

    const result = await runBdChecked(fakeBd.workDir, ["list", "--json"]);

    expect(result).toStrictEqual({
      ok: false,
      error: {
        message:
          "database schema is at v66; this bd requires v74 (8 pending migration(s)), and bd no longer migrates a database without explicit consent",
        exitCode: 1,
        schemaMigration: { kind: "plain", databaseVersion: 66, bdVersion: 74 },
      },
    });
  });

  test("migration 거절 JSON 앞에 .beads 권한 경고가 붙어도 경고 뒤에 error 필드만 남기고 migration 거절로 인식한다", async () => {
    const warning =
      "Warning: /ws/.beads has permissions 0755 (recommended: 0700). Run: chmod 700 /ws/.beads";
    const refusal = await fakeBd.fixture("migrate-consent-error.json");
    await useFakeBd(`cat >&2 <<'REFUSAL'\n${warning}\n${warning}\n${refusal}REFUSAL\nexit 1`);

    const result = await runBdChecked(fakeBd.workDir, ["list", "--json"]);

    expect(result).toStrictEqual({
      ok: false,
      error: {
        message: `${warning}\n${warning}\ndatabase schema is at v66; this bd requires v74 (8 pending migration(s)), and bd no longer migrates a database without explicit consent`,
        exitCode: 1,
        schemaMigration: { kind: "plain", databaseVersion: 66, bdVersion: 74 },
      },
    });
  });

  test("--json 명령이 처음 보는 JSON으로 실패하면 error 문장만 남긴다", async () => {
    const report = {
      error: "schema version mismatch: database is at v99, binary knows up to v75",
      hint: "BD_IGNORE_SCHEMA_SKEW=1 bd <command>",
      schema_skew: { current_version: 99, required_version: 75 },
    };
    await fakeBd.useFakeBd({
      "list --json": { stderr: JSON.stringify(report, null, 2), code: 1 },
    });

    expect(await runBdChecked(fakeBd.workDir, ["list", "--json"])).toStrictEqual({
      ok: false,
      error: { message: report.error, exitCode: 1 },
    });
  });

  test("JSON 실패 요약은 앞에 쓴 거부 사유를 되풀이하므로 사유만 남기고, 사유가 없으면 요약의 error 문장을 남긴다", async () => {
    const summary =
      '{"error":"1 of 1 issues failed to update","failed":[{"id":"bd-1","error":"no issue found"}],"schema_version":1}';
    await fakeBd.useFakeBd({
      "update --json -- bd-1": {
        stderr: `Error resolving bd-1: no issue found\n${summary}`,
        code: 1,
      },
      "update --json -- bd-2": { stderr: summary, code: 1 },
    });

    expect(await runBdChecked(fakeBd.workDir, ["update", "--json", "--", "bd-1"])).toStrictEqual({
      ok: false,
      error: { message: "Error resolving bd-1: no issue found", exitCode: 1 },
    });
    expect(await runBdChecked(fakeBd.workDir, ["update", "--json", "--", "bd-2"])).toStrictEqual({
      ok: false,
      error: { message: "1 of 1 issues failed to update", exitCode: 1 },
    });
  });

  test.each([
    "Error: issue not found: bd-1",
    "schema version mismatch: database is at v80, binary knows up to v74 (6 migrations ahead)",
  ])("migration으로 풀리지 않는 실패 %j에는 schema 버전을 담지 않는다", async (stderr) => {
    await useFakeBd(`echo '${stderr}' >&2\nexit 1`);

    const result = await runBdChecked(fakeBd.workDir, ["list", "--json"]);

    expect(result).toStrictEqual({ ok: false, error: { message: `${stderr}\n`, exitCode: 1 } });
  });

  test("실패 이유를 어디서도 찾지 못하면 종료 코드를 알린다", async () => {
    await useFakeBd("echo not-json\nexit 2");

    const result = await runBdChecked(fakeBd.workDir, ["list"]);

    expect(result).toEqual({
      ok: false,
      error: { message: "bd exited with code 2.", exitCode: 2 },
    });
  });
});
