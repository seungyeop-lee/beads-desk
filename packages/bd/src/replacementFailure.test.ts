import { describe, expect, test } from "vitest";
import { fakeBdWorkspace } from "./fakeBd.testkit";
import { closeAsReplaced } from "./mutations";

const fakeBd = fakeBdWorkspace("beads-desk-replacement-failure-");

const COMMANDS = [
  {
    replacement: "supersede",
    args: "supersede --with=demo-2 --json -- demo-1",
    usage: "Usage:\n  bd supersede <id> --with <new> [flags]\n\nFlags:\n  -h, --help   help",
  },
  {
    replacement: "duplicate",
    args: "duplicate --of=demo-2 --json -- demo-1",
    usage: "Usage:\n  bd duplicate <id> --of <canonical> [flags]\n\nFlags:\n  -h, --help   help",
  },
] as const;

const WARNING =
  "Warning: /ws/.beads has permissions 0755 (recommended: 0700). Run: chmod 700 /ws/.beads";
const UNREACHABLE =
  "could not verify workspace identity before opening the database: Dolt server unreachable at 127.0.0.1:1: dial tcp 127.0.0.1:1: connect: connection refused\n\nStart that server, or point bd at the right endpoint.";

test.each(COMMANDS)(
  "$replacement: bd가 사유를 stdout JSON에 쓰고 stderr에 종료 코드와 도움말만 쓰면 사유만 돌려준다",
  async ({ replacement, args, usage }) => {
    const error = `${replacement} is not supported in proxied-server mode`;
    await fakeBd.useFakeBd({
      [args]: {
        stdout: JSON.stringify({ error, schema_version: 1 }, null, 2),
        stderr: `Error: exit code 1\n${usage}`,
        code: 1,
      },
    });

    expect(await closeAsReplaced(fakeBd.workDir, "demo-1", replacement, "demo-2")).toStrictEqual({
      ok: false,
      error: { message: error, exitCode: 1 },
    });
  },
);

test.each(COMMANDS)(
  "$replacement: 종료 코드와 도움말 앞에 쓴 경고는 사유 앞에 남긴다",
  async ({ replacement, args, usage }) => {
    await fakeBd.useFakeBd({
      [args]: {
        stdout: JSON.stringify({ error: UNREACHABLE, schema_version: 1 }, null, 2),
        stderr: `${WARNING}\nError: exit code 1\n${usage}`,
        code: 1,
      },
      "dolt status --json": { stdout: '{"mode":"external","running":false}' },
    });

    expect(await closeAsReplaced(fakeBd.workDir, "demo-1", replacement, "demo-2")).toStrictEqual({
      ok: false,
      error: { message: `${WARNING}\n${UNREACHABLE}`, exitCode: 1 },
    });
  },
);

// bd는 환경 변수 BD_NAME이 있으면 도움말의 명령 이름을 그 값으로 바꿉니다.
describe.each(COMMANDS)("$replacement: 도움말의 명령 이름이 bd가 아닐 때", (command) => {
  const { replacement, args } = command;
  const usage = command.usage.replace("  bd ", "  ops ");

  test("stderr에 쓴 경고와 사유만 돌려준다", async () => {
    const reason = `${WARNING}\nError: failed to resolve demo-2: no issue found matching "demo-2"`;
    await fakeBd.useFakeBd({ [args]: { stderr: `${reason}\n${usage}`, code: 1 } });

    expect(await closeAsReplaced(fakeBd.workDir, "demo-1", replacement, "demo-2")).toStrictEqual({
      ok: false,
      error: { message: reason, exitCode: 1 },
    });
  });

  test("stderr의 경고와 stdout JSON의 사유만 돌려준다", async () => {
    const error = `${replacement} is not supported in proxied-server mode`;
    await fakeBd.useFakeBd({
      [args]: {
        stdout: JSON.stringify({ error, schema_version: 1 }, null, 2),
        stderr: `${WARNING}\nError: exit code 1\n${usage}`,
        code: 1,
      },
    });

    expect(await closeAsReplaced(fakeBd.workDir, "demo-1", replacement, "demo-2")).toStrictEqual({
      ok: false,
      error: { message: `${WARNING}\n${error}`, exitCode: 1 },
    });
  });
});
