import { mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, win32 } from "node:path";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { handleLocalHtmlAddress, handleLocalHtmlRequest } from "./localHtmlRouteApi";
import { htmlFilePath, htmlFileSegments } from "./htmlFilePath";

let root: string;
let outside: string;
vi.mock("@/server/infra/runtime/serverRuntime", () => ({
  findWorkspace: (slug: string) => (slug === "repo" ? { root, slug } : null),
}));
vi.mock("@/server/web/locale/requestLocale", () => ({ requestLocale: async () => "ko" }));

beforeAll(async () => {
  vi.stubEnv("BEADS_DESK_LOCAL_FILE_ROOTS", undefined);
  root = await mkdtemp(join(tmpdir(), "html-doc-"));
  await writeFile(join(root, "한 글#%.HTML"), "<h1>문서</h1>");
  // tmpdir는 기본 허용 경로이므로 바깥 파일은 프로젝트 아래에 둡니다.
  outside = await mkdtemp(join(process.cwd(), "html-outside-"));
  await writeFile(join(outside, "private.html"), "외부");
  await symlink(join(outside, "private.html"), join(root, "escape.htm"));
  await symlink(join(outside, "private.html"), join(root, "escape.png"));
  await writeFile(join(root, "notes.txt"), "<b>메모</b>");
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(root, { recursive: true, force: true });
  await rm(outside, { recursive: true, force: true });
});

const origin = "http://localhost:3000";
const crossSite = { "Sec-Fetch-Site": "cross-site" };
function address(path = join(root, "한 글#%.HTML"), headers = {}) {
  const query = new URLSearchParams({ workspace: "repo", path });
  return handleLocalHtmlAddress(new Request(`${origin}/api/local-html?${query}`, { headers }));
}

function get(url: string, headers: HeadersInit = crossSite) {
  const request = new Request(new URL(url, origin), { headers });
  const segments = new URL(request.url).pathname.split("/").slice(3).map(decodeURIComponent);
  return handleLocalHtmlRequest(request, segments);
}

test("전용 주소에서만 HTML을 sandbox로 실행하며 다른 origin의 스크립트에 읽기 권한을 주지 않는다", async () => {
  const url = await (await address()).text();
  const response = await get(url);
  expect(response.status).toBe(200);
  expect(await response.text()).toBe("<h1>문서</h1>");
  expect(response.headers.get("Content-Type")).toMatch(/^text\/html/);
  const policy = response.headers.get("Content-Security-Policy");
  expect(policy).toMatch(/sandbox\b[^;]*\ballow-scripts\b/);
  expect(policy).not.toContain("allow-same-origin");
  expect(policy).toContain("form-action 'none'");
  expect(response.headers.get("Access-Control-Allow-Origin")).toBeNull();
  expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
  expect(response.headers.get("Cache-Control")).toBe("no-store");
});

const documentNavigation = {
  ...crossSite,
  "Sec-Fetch-Mode": "navigate",
  "Sec-Fetch-Dest": "document",
};

function staleAddress(url: string) {
  return url.replace(/local-html\/[^/]+\//, "local-html/old/");
}

test("cross-site 요청은 주소를 발급받거나 값이 없는 주소를 갱신할 수 없다", async () => {
  expect((await address(undefined, crossSite)).status).toBe(403);
  const url = await (await address()).text();
  for (const prefix of ["local-html/", "local-html//"]) {
    const response = await get(url.replace(/local-html\/[^/]+\//, prefix), documentNavigation);
    expect(response.status).toBe(403);
    expect(response.headers.has("Location")).toBe(false);
  }
});

test("단독 탭에서 문서 안 링크를 눌러 cross-site로 바뀌어도 이전 주소를 갱신한다", async () => {
  const url = (await (await address()).text()) + "?view=report";
  for (const [site, status] of [
    ["cross-site", 302],
    ["same-site", 403],
    ["none", 302],
    ["same-origin", 302],
  ] as const) {
    const response = await get(staleAddress(url), {
      ...documentNavigation,
      "Sec-Fetch-Site": site,
    });
    expect(response.status).toBe(status);
    expect(response.headers.get("Location")).toBe(status === 302 ? url : null);
  }
});

test("값이 틀리면 iframe, 하위 리소스, 비 HTML 문서의 주소를 갱신하지 않는다", async () => {
  const stale = staleAddress(await (await address()).text());
  for (const [mode, dest] of [
    ["navigate", "iframe"],
    ["cors", "document"],
    ["no-cors", "image"],
  ] as const) {
    const response = await get(stale, {
      ...crossSite,
      "Sec-Fetch-Mode": mode,
      "Sec-Fetch-Dest": dest,
    });
    expect(response.status).toBe(403);
    expect(response.headers.has("Location")).toBe(false);
  }
  const text = new URL("notes.txt", new URL(stale, origin));
  expect((await get(text.href, documentNavigation)).status).toBe(403);
});

test("주소 발급과 렌더링 모두 허용 범위 밖의 경로와 symlink를 거부한다", async () => {
  expect((await address(join(root, "없음.htm"))).status).toBe(404);
  expect((await address(join(root, "escape.htm"))).status).toBe(403);
  const url = new URL(await (await address()).text(), origin);
  for (const path of ["escape.htm", "escape.png"]) {
    expect((await get(new URL(path, url).href)).status).toBe(403);
  }
  const secret = join(outside, "private.html");
  expect((await address(secret)).status).toBe(403);
  const prefix = url.pathname.split("/").slice(0, 5).join("/");
  for (const path of [prefix + secret, new URL("escape.htm", url).href]) {
    expect((await get(path, documentNavigation)).status).toBe(403);
    const response = await get(staleAddress(path), documentNavigation);
    expect(response.status).toBe(403);
    expect(response.headers.has("Location")).toBe(false);
  }
});

test("상대 경로로 연결한 일반 파일은 링크로 이동할 때만 실행할 수 없는 텍스트로 연다", async () => {
  const url = new URL("notes.txt", new URL(await (await address()).text(), origin)).href;
  expect((await get(url)).status).toBe(403);
  const response = await get(url, { ...crossSite, "Sec-Fetch-Mode": "navigate" });
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Type")).toMatch(/^text\/plain/);
  expect(await response.text()).toBe("<b>메모</b>");
});

test("Windows 드라이브 경로를 URL에 넣고 상대 경로를 풀어 원래 드라이브에서 연다", () => {
  const path = "D:\\문서 모음\\report\\index.htm";
  const url = new URL(
    "/prefix/" + htmlFileSegments(path, win32).map(encodeURIComponent).join("/"),
    origin,
  );
  const decode = (url: URL) =>
    htmlFilePath(url.pathname.split("/").slice(2).map(decodeURIComponent), win32);
  expect(decode(url)).toBe(path);
  expect(decode(new URL("../그림.png", url))).toBe("D:\\문서 모음\\그림.png");
});
