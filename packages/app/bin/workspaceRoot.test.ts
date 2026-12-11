import { spawnSync } from "node:child_process";
import type * as ChildProcess from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { findWorkspaceRoot } from "./workspaceRoot.js";

// Git for Windows는 환경 변수 이름을 대소문자와 관계없이 읽어 `Git_Dir`도 GIT_DIR로 씁니다.
// 이 플랫폼의 git은 그렇게 읽지 않으므로, git에 넘기는 환경의 GIT_ 이름을 대문자로 바꿔 그 동작을 흉내 냅니다.
vi.mock("node:child_process", async (importOriginal) => {
  const actual = await importOriginal<typeof ChildProcess>();
  const spawnSync = (command: string, args: string[], options: ChildProcess.SpawnSyncOptions) => {
    if (command !== "git" || !options.env) return actual.spawnSync(command, args, options);
    const env: NodeJS.ProcessEnv = {};
    for (const [key, value] of Object.entries(options.env)) {
      const name = key.toUpperCase().startsWith("GIT_") ? key.toUpperCase() : key;
      env[name] ??= value;
    }
    return actual.spawnSync(command, args, { ...options, env });
  };
  return { ...actual, spawnSync };
});

let root: string;

beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), "beads-desk-workspace-root-")));
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(root, { recursive: true, force: true });
});

async function workspace(dir: string): Promise<void> {
  await mkdir(join(dir, ".beads"), { recursive: true });
  await writeFile(join(dir, ".beads", "config.yaml"), "");
}

// git hook 안에서 실행하면 GIT_DIR 등이 이 저장소를 가리키므로 GIT_ 환경 변수를 빼고 실행합니다.
function gitInit(cwd: string): void {
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.startsWith("GIT_")) delete env[key];
  const result = spawnSync("git", ["init", "--quiet"], { cwd, env, encoding: "utf8" });
  if (result.status !== 0) throw new Error(result.stderr);
}

// 대소문자만 다른 경로로 같은 디렉터리를 가리킬 수 있는 파일 시스템(Windows, macOS 기본 설정)에서만 확인할 수 있습니다.
function caseInsensitive(dir: string): boolean {
  return existsSync(dir.toLowerCase());
}

test("Windows에서는 대소문자만 다른 하위 디렉터리 경로로 찾아도 실제 대소문자의 workspace 경로를 돌려준다", async (context) => {
  const project = join(root, "Project");
  await workspace(project);
  await mkdir(join(project, "Nested"));
  context.skip(!caseInsensitive(project), "대소문자를 구분하는 파일 시스템입니다.");

  expect(findWorkspaceRoot(join(root, "project", "nested"), "win32")).toBe(project);
});

test("Windows에서는 대소문자만 다른 경로로 찾아도 .beads가 없는 git 저장소의 최상위에서 멈춘다", async (context) => {
  const project = join(root, "Project");
  await workspace(project);
  const repository = join(project, "Inner");
  await mkdir(repository);
  gitInit(repository);
  context.skip(!caseInsensitive(project), "대소문자를 구분하는 파일 시스템입니다.");

  expect(findWorkspaceRoot(join(root, "project", "inner"), "win32")).toBeNull();
});

test.each([
  ["Git_Dir", "다른 저장소의 git 디렉터리", join("other", ".git")],
  ["Git_Work_Tree", "저장소 안의 하위 디렉터리", join("project", "nested")],
])(
  "이름의 대소문자를 섞은 %s가 %s를 가리켜도 실행한 디렉터리로 workspace를 찾는다",
  async (name, _description, target) => {
    const project = join(root, "project");
    await workspace(project);
    const nested = join(project, "nested");
    await mkdir(nested);
    gitInit(project);
    const other = join(root, "other");
    await mkdir(other);
    gitInit(other);
    vi.stubEnv(name, join(root, target));

    expect(findWorkspaceRoot(nested)).toBe(project);
  },
);
