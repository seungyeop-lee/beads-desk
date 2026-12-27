import { expect, test } from "vitest";
import {
  localDiffScreenPath,
  localFileUrl,
  localTextScreenPath,
} from "@/shared/contract/localFiles";
import { localFileLinkUrl, localMarkdownUrl, opensInNewTab } from "./localMarkdownUrl";

test.each(["/tmp/r/a.html", "/tmp/r/b.htm", "C:\\docs\\대상.HTML"])(
  "HTML 링크는 workspace 안의 HTML 화면을 연다: %s",
  (path) => {
    const file = localMarkdownUrl(path, "demo");
    expect(opensInNewTab(file)).toBe(true);
    expect(localFileLinkUrl(file)).toBe(`/w/demo/html?${new URLSearchParams({ path })}`);
  },
);

test.each([
  ["/epics", "/w/demo/epics"],
  ["/issues?issue=abc", "/w/demo/issues?issue=abc"],
  ["/graph", "/w/demo/graph"],
  ["/", "/w/demo"],
])("화면 경로는 문서를 보는 workspace의 화면으로 잇는다: %s", (url, href) => {
  expect(localMarkdownUrl(url, "demo")).toBe(href);
});

test.each([
  "/w/other/issues?issue=abc",
  "/api/events",
  "https://example.com/a",
  "http://example.com",
  "//example.com/a",
  "#heading",
  "relative.md",
  "x:y",
  "c:relative.md",
])("기존 URL을 유지한다: %s", (url) => {
  expect(localMarkdownUrl(url, "demo")).toBe(url);
});

test.each(["/Users/me/조사 결과.md", "/tmp/a.png", "/etc/hosts", "/Volumes/작업 트리/result.md"])(
  "절대경로를 파일 API로 연결한다: %s",
  (path) => {
    expect(localMarkdownUrl(path, "demo")).toBe(localFileUrl(path, "demo"));
    expect(localMarkdownUrl(encodeURI(path), "demo")).toBe(localFileUrl(path, "demo"));
  },
);

test.each(["C:\\Users\\me\\조사 결과.md", "C:/tmp/a.png", "d:\\work\\result.md"])(
  "드라이브 문자로 시작하는 Windows 절대경로를 파일 API로 연결한다: %s",
  (path) => {
    expect(localMarkdownUrl(path, "demo")).toBe(localFileUrl(path, "demo"));
    expect(localMarkdownUrl(encodeURI(path), "demo")).toBe(localFileUrl(path, "demo"));
  },
);

test.each([
  "/tmp/a.md",
  "C:\\r\\a.png",
  "https://example.com/a",
  "HTTP://example.com",
  "//example.com/a",
])("로컬 파일과 외부 웹 주소는 새 탭에서 연다: %s", (url) => {
  expect(opensInNewTab(localMarkdownUrl(url, "demo"))).toBe(true);
});

test.each(["/epics", "/issues?issue=abc", "/w/other/issues", "#heading", "mailto:me@example.com"])(
  "앱 화면 주소와 그 밖의 주소는 지금 탭에서 연다: %s",
  (url) => {
    expect(opensInNewTab(localMarkdownUrl(url, "demo"))).toBe(false);
  },
);

test.each(["/tmp/r/리뷰 변경.diff", "/tmp/r/fix.PATCH", "C:\\r\\a.patch"])(
  ".diff·.patch 파일 링크는 파일을 연 workspace의 diff 화면을 연다: %s",
  (path) => {
    expect(localFileLinkUrl(localFileUrl(path, "데모"))).toBe(
      `/w/${encodeURIComponent("데모")}${localDiffScreenPath(path)}`,
    );
  },
);

test.each([
  "/tmp/r/조사 결과.md",
  "/tmp/r/README.markdown",
  "/tmp/r/a.diff.log",
  "C:\\r\\note.TXT",
  "/tmp/r/data.JsOn",
  "/tmp/r/events.JSONL",
])("마크다운·텍스트 파일 링크는 파일을 연 workspace의 텍스트 화면을 연다: %s", (path) => {
  expect(localFileLinkUrl(localFileUrl(path, "데모"))).toBe(
    `/w/${encodeURIComponent("데모")}${localTextScreenPath(path)}`,
  );
});

test.each([
  localFileUrl("/tmp/r/a.png", "demo"),
  "/w/demo/epics",
  "https://example.com/a.diff",
  "https://example.com/a.md",
])("화면으로 열 형식이 아닌 링크는 주소를 바꾸지 않는다: %s", (address) => {
  expect(localFileLinkUrl(address)).toBe(address);
});
