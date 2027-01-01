import { execFile } from "node:child_process";
import { mkdtemp, readFile, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, expect, test } from "vitest";
import { closeAsReplaced } from "..";
import { freePort, metadataPath, pointToServer } from "./doltServer.testkit";

// 외부에서 관리하는 Dolt 서버가 꺼져 있을 때 설치된 bd가 알리는 사유를 읽는지 확인합니다.
// 꺼진 서버는 아무도 쓰지 않는 임시 포트를 workspace에 적어 재현합니다.

const execFileAsync = promisify(execFile);
let workspace: string;
let port: number;

beforeAll(async () => {
  workspace = await realpath(await mkdtemp(join(tmpdir(), "beads-desk-real-bd-unreachable-")));
  await execFileAsync("git", ["init", "--quiet"], { cwd: workspace });
  await execFileAsync("bd", ["init", "--prefix", "real", "--quiet", "--non-interactive"], {
    cwd: workspace,
  });
  port = await freePort();
  await pointToServer(workspace, JSON.parse(await readFile(metadataPath(workspace), "utf8")), port);
}, 60_000);

afterAll(async () => {
  await rm(workspace, { recursive: true, force: true, maxRetries: 5 });
});

test.each(["supersede", "duplicate"] as const)(
  "%s: Dolt 서버가 꺼져 있으면 종료 코드와 도움말 없이 bd가 연결하지 못한 사유를 돌려준다",
  async (replacement) => {
    const result = await closeAsReplaced(workspace, "real-1", replacement, "real-2");

    expect(result).toEqual({
      ok: false,
      error: {
        message: expect.stringMatching(
          new RegExp(`^[^\\n]*Dolt server unreachable at 127\\.0\\.0\\.1:${port}:`),
        ),
        exitCode: 1,
      },
    });
    expect(result).not.toMatchObject({ error: { message: expect.stringMatching(/^Usage:/m) } });
  },
);
