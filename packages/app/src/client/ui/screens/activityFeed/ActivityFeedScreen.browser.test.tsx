import { beforeEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { koMessages as messages } from "@/client/modules/locale/domain/koMessages";
import { textRight } from "@/client/ui/designSystem/lineBreak.testkit";
import { LocaleProvider } from "@/client/ui/locale/LocaleProvider";
import { AppLayoutFixture } from "@/client/ui/shell/AppLayoutFixture.testkit";
import type { ActivityEntry } from "@/shared/contract/activityFeed";
import { ActivityFeedScreen } from "./ActivityFeedScreen";

const HOUR = 60 * 60 * 1000;

// 화면이 보는 workspace와 주소의 query, 서버에서 읽는 기록, workspace마다 저장된 마지막으로 본 시각을 테스트마다 바꿉니다.
const tab = vi.hoisted(() => ({
  workspace: "alpha",
  query: "",
  entries: [] as ActivityEntry[],
  seen: new Map<string, number>(),
}));

vi.mock("@/client/modules/activityFeed/application/useActivityFeed", () => ({
  useActivityFeed: () => ({
    page: { entries: tab.entries, hasMore: false, journalEnabled: false },
    error: null,
    loading: false,
    showMore: () => {},
  }),
}));
vi.mock("@/client/infra/activityFeed/activitySeenStore", () => ({
  loadActivitySeenAt: (workspace: string) => tab.seen.get(workspace) ?? null,
  saveActivitySeenAt: (workspace: string, at: number) => tab.seen.set(workspace, at),
}));
vi.mock("@/client/infra/workspaces/documentWorkspace", () => ({
  documentWorkspace: () => tab.workspace,
}));
vi.mock("@/client/ui/issues/IssueDetailRoute", async () =>
  (await import("@/client/ui/address/screenAddressMocks.testkit")).issueDetailRouteMock(
    "/activity",
  ),
);
vi.mock("next/navigation", async () =>
  (await import("@/client/ui/address/screenAddressMocks.testkit")).nextNavigationMock({
    workspace: () => tab.workspace,
    screenPath: "/activity",
    search: () => new URLSearchParams(tab.query),
  }),
);

function entry(key: string, at: number): ActivityEntry {
  return {
    key,
    kind: "commented",
    at,
    issueId: key,
    title: `${key} 제목`,
    actor: "agent",
    text: null,
    changes: [],
  };
}

async function openScreen() {
  return render(
    <LocaleProvider locale="ko">
      <ActivityFeedScreen />
    </LocaleProvider>,
  );
}

/** 목록의 줄을 차례로 읽습니다. 기록은 이슈 id, 구분선은 `---`이고 날짜 머리글은 뺍니다. */
function feedShape(): string[] {
  const list = document.querySelector(`ol[aria-label="${messages.activityFeed.entries}"]`)!;
  return [...list.children].flatMap((row) => {
    if (row.textContent === messages.activityFeed.seenBefore) return ["---"];
    const issueLink = row.querySelector("a[aria-label]");
    return issueLink ? [issueLink.getAttribute("aria-label")!.split(" ")[0]!] : [];
  });
}

let now: number;

beforeEach(() => {
  tab.seen.clear();
  now = Date.now();
  tab.workspace = "alpha";
  tab.query = "";
  tab.entries = [entry("t-new", now - HOUR), entry("t-old", now - 3 * HOUR)];
});

test("마지막으로 본 시각 뒤의 기록과 그 전 기록 사이에 구분선을 긋고, 연 시각을 새 값으로 저장해도 연 동안에는 구분선이 그대로다", async () => {
  tab.seen.set("alpha", now - 2 * HOUR);

  const screen = await openScreen();

  await expect.element(screen.getByText(messages.activityFeed.seenBefore)).toBeVisible();
  expect(feedShape()).toEqual(["t-new", "---", "t-old"]);
  expect(tab.seen.get("alpha")).toBeGreaterThanOrEqual(now);

  tab.entries = [entry("t-newer", Date.now()), ...tab.entries];
  await screen.rerender(
    <LocaleProvider locale="ko">
      <ActivityFeedScreen />
    </LocaleProvider>,
  );
  expect(feedShape()).toEqual(["t-newer", "t-new", "---", "t-old"]);
});

test("다시 열면 직전에 연 시각으로 구분선이 옮겨진다", async () => {
  tab.seen.set("alpha", now - 2 * HOUR);
  const first = await openScreen();
  await expect.element(first.getByText(messages.activityFeed.seenBefore)).toBeVisible();
  await first.unmount();
  tab.entries = [entry("t-later", Date.now() + HOUR), ...tab.entries];

  const second = await openScreen();

  await expect.element(second.getByText(messages.activityFeed.seenBefore)).toBeVisible();
  expect(feedShape()).toEqual(["t-later", "---", "t-new", "t-old"]);
});

test("날짜 범위를 고른 채로 열면 구분선은 그리되 마지막으로 본 시각을 바꾸지 않는다", async () => {
  const seenAt = now - 2 * HOUR;
  tab.seen.set("alpha", seenAt);
  tab.query = "from=2026-10-01";

  const screen = await openScreen();

  await expect.element(screen.getByText(messages.activityFeed.seenBefore)).toBeVisible();
  expect(feedShape()).toEqual(["t-new", "---", "t-old"]);
  expect(tab.seen.get("alpha")).toBe(seenAt);
});

test("저장된 값이 없으면 구분선을 그리지 않고, 다른 workspace의 값은 바꾸지 않는다", async () => {
  const otherSeenAt = now - 2 * HOUR;
  tab.seen.set("beta", otherSeenAt);

  const screen = await openScreen();

  await expect.element(screen.getByText("t-new 제목")).toBeVisible();
  await vi.waitFor(() => expect(tab.seen.get("alpha")).toBeDefined());
  expect(feedShape()).toEqual(["t-new", "t-old"]);
  expect(tab.seen.get("beta")).toBe(otherSeenAt);
});

test("넓은 창에서는 목록이 화면 틀의 폭을 다 써서 오른쪽 끝이 날짜 입력칸과 맞는다", async () => {
  await page.viewport(1440, 900);

  const screen = await openScreen();

  await expect.element(screen.getByText("t-new 제목")).toBeVisible();
  const list = screen.getByRole("list", { name: messages.activityFeed.entries }).element();
  const dateTo = screen.getByLabelText(messages.activityFeed.dateTo).element();
  expect(list.getBoundingClientRect().right).toBeCloseTo(dateTo.getBoundingClientRect().right, 0);
});

test("좁은 창에서도 목록과 날짜 입력칸, events journal 안내의 명령이 가로로 넘치지 않는다", async () => {
  await page.viewport(441, 900);

  const screen = await openScreen();

  await expect.element(screen.getByText("t-new 제목")).toBeVisible();
  await expect.element(screen.getByText(messages.activityFeed.journalOff.command)).toBeVisible();
  expect(document.documentElement.scrollWidth).toBe(document.documentElement.clientWidth);
});

test.each([
  { locale: "ko", script: "영문", actor: "gildonghong".repeat(10) },
  { locale: "ko", script: "한글", actor: "홍길동".repeat(34) },
  { locale: "en", script: "영문", actor: "gildonghong".repeat(10) },
  { locale: "en", script: "한글", actor: "홍길동".repeat(34) },
] as const)(
  "띄어쓰기 없는 긴 작성자 이름은 좁은 창에서도 가로로 넘치지 않고 전부 보인다: $locale 화면, $script 이름",
  async ({ locale, actor }) => {
    tab.entries = [
      { ...entry("t-kept", now - HOUR), actor },
      { ...entry("t-gone", now - 2 * HOUR), kind: "deleted", actor },
    ];
    const screen = await render(
      <LocaleProvider locale={locale}>
        <ActivityFeedScreen />
      </LocaleProvider>,
    );
    const names = screen.getByText(actor, { exact: true });
    await expect.element(names.first()).toBeVisible();
    expect(names.elements()).toHaveLength(2);

    for (const width of [768, 360]) {
      await page.viewport(width, 900);
      const { scrollWidth, clientWidth } = document.documentElement;
      expect(scrollWidth, `${width}px 창의 화면 폭`).toBe(clientWidth);
      for (const name of names.elements()) {
        const row = name.closest("li")!.getBoundingClientRect();
        expect(textRight(name), `${width}px 창의 이름 끝`).toBeLessThanOrEqual(row.right);
      }
    }
  },
);

test("페이지 끝까지 스크롤해도 상단 머리글이 화면 위에 붙어 있다", async () => {
  await page.viewport(800, 600);
  tab.entries = Array.from({ length: 40 }, (_, index) => entry(`t-${index}`, now - index * HOUR));
  const screen = await render(
    <LocaleProvider locale="ko">
      <AppLayoutFixture>
        <ActivityFeedScreen />
      </AppLayoutFixture>
    </LocaleProvider>,
  );
  await expect.element(screen.getByText("t-39 제목")).toBeInTheDocument();

  window.scrollTo({ top: document.documentElement.scrollHeight });
  expect(window.scrollY, "한 화면 높이보다 많이 스크롤함").toBeGreaterThan(600);
  expect(screen.getByRole("banner").element().getBoundingClientRect().top).toBe(0);
});

test("삭제 기록은 이슈 상세로 가는 링크 없이 ID와 삭제 직전 제목을 보이고, 다른 기록의 링크는 그대로 둔다", async () => {
  tab.entries = [
    { ...entry("t-gone", now - HOUR), kind: "deleted", title: "지운 작업" },
    entry("t-kept", now - 2 * HOUR),
  ];

  const screen = await openScreen();

  await expect.element(screen.getByText("지운 작업")).toBeVisible();
  await expect.element(screen.getByText(messages.activityFeed.kinds.deleted)).toBeVisible();
  await expect.element(screen.getByRole("button", { name: /t-gone/ })).toBeVisible();
  expect(screen.getByRole("link", { name: /t-gone/ }).elements()).toHaveLength(0);
  expect(feedShape()).toEqual(["t-kept"]);
});
