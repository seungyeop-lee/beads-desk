import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { koMessages as messages } from "@/client/modules/locale/domain/koMessages";
import { tabMarkdownUrl } from "@/client/modules/markdown/application/markdownAddress";
import { LocaleProvider } from "@/client/ui/locale/LocaleProvider";
import { MarkdownEditor } from "./MarkdownEditor";

afterEach(() => {
  vi.unstubAllGlobals();
});

async function open(response: Response) {
  const original = globalThis.fetch;
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) =>
    new URL(String(input), location.href).pathname === "/api/local-html"
      ? Promise.resolve(response.clone())
      : original(input, init),
  );
  await render(
    <LocaleProvider locale="ko">
      <MarkdownEditor openAddress={tabMarkdownUrl} readOnly value="[보고서](/tmp/large.HTML)" />
    </LocaleProvider>,
  );
  return page.getByRole("button", { name: messages.markdownEditor.filePreview("보고서") });
}

test("1 MB가 넘는 HTML을 클릭과 Enter, Space로 펼치고 다시 접는다", async () => {
  const html =
    "<!--" + "a".repeat(1024 * 1024) + "--><script>parent.postMessage('보고서 끝','*')</script>";
  const url = URL.createObjectURL(new Blob([html], { type: "text/html; charset=utf-8" }));
  const toggle = await open(new Response(url));
  const region = page.getByRole("region", {
    name: messages.markdownEditor.filePreviewContents("보고서"),
  });
  let loaded = 0;
  function count(event: MessageEvent) {
    if (event.data === "보고서 끝" && event.origin === "null") loaded++;
  }
  window.addEventListener("message", count);
  onTestFinished(() => {
    window.removeEventListener("message", count);
    URL.revokeObjectURL(url);
  });
  let attempts = 0;
  for (const key of ["", "{Enter}", " "]) {
    if (key) toggle.element().focus();
    const activate = () => (key ? userEvent.keyboard(key) : toggle.click());
    await activate();
    await expect.element(region).toBeVisible();
    await expect.poll(() => loaded).toBe(++attempts);
    expect(
      region.element().querySelector("iframe")!.getBoundingClientRect().right,
    ).toBeLessThanOrEqual(region.element().getBoundingClientRect().right);
    await activate();
    await expect.element(region).not.toBeInTheDocument();
  }
});

test.each([
  [403, "허용 범위 밖의 파일입니다."],
  [404, "파일을 찾을 수 없습니다."],
] as const)("열 수 없는 HTML의 이유를 펼친 위치에 보인다: %i", async (status, error) => {
  const toggle = await open(new Response(error, { status }));
  await toggle.click();
  await expect.element(page.getByRole("alert")).toHaveTextContent(error);
});
