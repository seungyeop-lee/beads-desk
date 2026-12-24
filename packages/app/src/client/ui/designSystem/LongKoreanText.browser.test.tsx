import type { ReactNode } from "react";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { IssueWrites } from "@/client/modules/issues/application/useIssueWrites";
import { CommentTimeline } from "@/client/ui/issues/detail/CommentList";
import { HumanGatePanel } from "@/client/ui/issues/detail/HumanGatePanel";
import { IssueDetailView } from "@/client/ui/issues/detail/IssueDetailView";
import { WriteErrorAlert } from "@/client/ui/issues/WriteErrorAlert";
import { LocaleProvider } from "@/client/ui/locale/LocaleProvider";
import { HumanGateDecision } from "@/client/ui/screens/humanDecisions/HumanGateDecision";
import { WorkspaceSelectScreen } from "@/client/ui/screens/workspaces/WorkspaceSelectScreen";
import { issue, issueDetail } from "@/shared/domain/issues/issueFixture.testkit";
import { ErrorAlert } from "./ErrorAlert";
import { brokenWords, textRight } from "./lineBreak.testkit";
import { ScreenHeader } from "./ScreenHeader";
import { showToast, ToastRegion } from "./Toast";

const LONG = vi.hoisted(() => "띄어쓰기없이길게이어쓴한국어문자열".repeat(6));

vi.mock("next/navigation", async () =>
  (await import("@/client/ui/address/screenAddressMocks.testkit")).nextNavigationMock(),
);
vi.mock("@/client/modules/issues/application/useIssueDetail", () => ({
  useIssueDetail: (id: string) => ({ data: issueDetail(id), error: null, loading: false }),
}));
vi.mock("@/client/modules/humanGates/application/usePreviousGateRounds", () => ({
  usePreviousGateRounds: () => ({
    data: [{ gate: issue("desk-g1", { title: LONG }), closeReason: null, comments: [] }],
    error: null,
    loading: false,
  }),
}));

const WRITES: IssueWrites = {
  pending: false,
  error: null,
  dismissError: () => {},
  run: (write) => write("demo"),
};

const gateLink = {
  id: "desk-gate",
  title: LONG,
  status: "open",
  priority: 2,
  issueType: "gate",
  createdAt: null,
  dependencyType: "blocks",
  awaitType: "human",
};

const detailView = (fields: Parameters<typeof issueDetail>[1]) => (
  <IssueDetailView
    issue={issueDetail("desk-1", fields)}
    writes={WRITES}
    issueHref={(id) => `/issues?issue=${id}`}
    onDeleted={() => {}}
  />
);

/** 줄어들어야 하는 flex·grid 칸이나 내용에 맞춰 너비가 정해지는 상자에 사용자가 쓴 글을 보이는 곳입니다. */
const PLACES: { place: string; content: ReactNode }[] = [
  {
    place: "댓글 작성자 이름",
    content: (
      <CommentTimeline
        comments={[{ id: "c1", author: LONG, text: "확인했습니다", createdAt: 0 }]}
      />
    ),
  },
  { place: "상세의 담당자 이름", content: detailView({ assignee: LONG }) },
  { place: "상세의 닫은 사유", content: detailView({ status: "closed", closeReason: LONG }) },
  {
    place: "막힌 이슈 상세의 gate 제목",
    content: (
      <HumanGatePanel
        issue={issueDetail("desk-1", { dependencies: [gateLink] })}
        issueHref={(id) => `/issues?issue=${id}`}
      />
    ),
  },
  {
    place: "이전 회차 gate의 제목",
    content: (
      <HumanGateDecision
        summary={{ gate: issue("desk-g2"), reason: "", blocks: [], previousGateCount: 1 }}
      />
    ),
  },
  { place: "파일 이름을 보이는 화면 제목", content: <ScreenHeader title={LONG} /> },
  {
    place: "workspace 이름",
    content: (
      <WorkspaceSelectScreen choices={[{ slug: LONG, root: "/workspaces/a", href: "/w/a" }]} />
    ),
  },
  { place: "조회 오류의 경로", content: <ErrorAlert>{LONG}</ErrorAlert> },
  {
    place: "쓰기 오류의 경로",
    content: <WriteErrorAlert writes={{ error: LONG, dismissError: () => {} }} />,
  },
];

test.each(PLACES)(
  "한국어 화면에서 띄어쓰기 없는 긴 한글은 화면을 넘지 않는다: $place",
  async ({ content }) => {
    const screen = await render(<LocaleProvider locale="ko">{content}</LocaleProvider>);
    const text = screen.getByText(LONG, { exact: false }).first();
    await expect.element(text).toBeVisible();
    // 넓은 창에서는 상세의 속성이 오른쪽 좁은 열로 옮겨 가므로 넓은 폭에서도 잽니다.
    for (const width of [320, 700, 1200]) {
      screen.container.style.width = `${width}px`;
      expect(textRight(text.element()), `${width}px`).toBeLessThanOrEqual(
        screen.container.getBoundingClientRect().right,
      );
    }
  },
);

test("한국어 화면에서 짧은 workspace 이름은 긴 경로 옆에서도 두 줄로 나누지 않는다", async () => {
  const screen = await render(
    <LocaleProvider locale="ko">
      <WorkspaceSelectScreen
        choices={[{ slug: "결제서비스", root: "/workspaces/team".repeat(8), href: "/w/a" }]}
      />
    </LocaleProvider>,
  );
  const slug = screen.getByText("결제서비스");
  await expect.element(slug).toBeVisible();
  for (const width of [320, 700]) {
    screen.container.style.width = `${width}px`;
    expect(brokenWords(slug.element()), `${width}px`).toEqual([]);
  }
});

const commentBy = (author: string) => (
  <CommentTimeline
    comments={[
      {
        id: "c1",
        author,
        text: "확인했습니다",
        createdAt: new Date(2026, 11, 24, 22, 33, 20).getTime(),
      },
    ]}
  />
);

/** 이름이나 단어가 혼자서는 한 줄에 들어가지만, 폭의 일부 구간에서는 옆 요소와 한 줄에 함께 들어가지 않는 곳입니다. */
const NAMES_BESIDE_OTHERS: {
  place: string;
  name: string;
  content: ReactNode;
  widths: [from: number, to: number];
}[] = [
  {
    place: "댓글 시각 옆의 짧은 작성자 이름",
    name: "honggildong1",
    content: commentBy("honggildong1"),
    widths: [230, 420],
  },
  {
    place: "댓글 시각 옆의 이메일 작성자 이름",
    name: "gdhong@example.com",
    content: commentBy("gdhong@example.com"),
    widths: [230, 420],
  },
  {
    place: "항목 이름 옆의 담당자 이름",
    name: "gildong.hong.work@example.com",
    content: detailView({ assignee: "gildong.hong.work@example.com" }),
    widths: [310, 420],
  },
  {
    place: "ID 옆의 gate 제목",
    name: "IssueDetailView.browser.test.tsx",
    content: (
      <HumanGatePanel
        issue={issueDetail("desk-1", {
          dependencies: [
            { ...gateLink, id: "bd-desk-96hss.2", title: "IssueDetailView.browser.test.tsx 확인" },
          ],
        })}
        issueHref={(id) => `/issues?issue=${id}`}
      />
    ),
    widths: [320, 420],
  },
  {
    place: "개수 옆의 화면 제목",
    name: "IssueDetailView.browser.test.tsx",
    content: <ScreenHeader title="IssueDetailView.browser.test.tsx" count={128} />,
    widths: [370, 460],
  },
];

test.each(NAMES_BESIDE_OTHERS)(
  "한국어 화면에서 한 줄에 들어가는 이름은 옆 요소 때문에 두 줄로 나누지 않는다: $place",
  async ({ name, content, widths: [from, to] }) => {
    const screen = await render(<LocaleProvider locale="ko">{content}</LocaleProvider>);
    const text = screen.getByText(name, { exact: false }).first();
    await expect.element(text).toBeVisible();
    const broken: string[] = [];
    for (let width = from; width <= to; width += 5) {
      screen.container.style.width = `${width}px`;
      broken.push(...brokenWords(text.element()).map((word) => `${width}px ${word}`));
    }
    expect(broken).toEqual([]);
  },
);

test("한국어 화면에서 띄어쓰기 없는 긴 이슈 제목은 Toast 상자를 넘지 않는다", async () => {
  const screen = await render(
    <LocaleProvider locale="ko">
      <ToastRegion />
    </LocaleProvider>,
  );
  showToast(LONG);
  const message = screen.getByText(LONG);
  await expect.element(message).toBeVisible();
  for (const width of [360, 1200]) {
    await page.viewport(width, 800);
    const box = message.element().parentElement!.getBoundingClientRect();
    expect(textRight(message.element()), `${width}px`).toBeLessThanOrEqual(box.right);
  }
});
