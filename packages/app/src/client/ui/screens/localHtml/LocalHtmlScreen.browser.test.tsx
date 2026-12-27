import { afterEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { LocaleProvider } from "@/client/ui/locale/LocaleProvider";
import { ViewerLayoutFixture } from "@/client/ui/shell/AppLayoutFixture.testkit";
import { LocalHtmlScreen } from "./LocalHtmlScreen";

vi.mock("next/navigation", async () =>
  (await import("@/client/ui/address/screenAddressMocks.testkit")).nextNavigationMock({
    screenPath: "/html",
    search: () => new URLSearchParams({ path: "/repo/report.html" }),
  }),
);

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
      <ViewerLayoutFixture viewer="html">
        <LocalHtmlScreen />
      </ViewerLayoutFixture>
    </LocaleProvider>,
  );
}

test.each([
  [403, "허용 범위 밖의 파일입니다."],
  [404, "파일을 찾을 수 없습니다."],
] as const)("열 수 없는 이유를 HTML 화면에 표시한다: %i", async (status, error) => {
  await open(new Response(error, { status }));
  await expect.element(page.getByRole("alert")).toBeVisible();
  expect(page.getByRole("alert").element().textContent).toContain(error);
});

test.each([375, 1280])(
  "HTML 화면에서 iframe이 창 너비를 넘지 않고 남은 높이를 채운다: %i",
  async (width) => {
    await page.viewport(width, 800);
    await open(new Response("about:blank"));
    await expect.element(page.getByRole("heading", { name: "report.html" })).toBeVisible();
    await expect
      .poll(() => document.querySelector("iframe")?.getBoundingClientRect().height ?? 0)
      .toBeGreaterThan(500);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
    expect(document.querySelector("iframe")!.getBoundingClientRect().right).toBeLessThanOrEqual(
      width,
    );
  },
);
