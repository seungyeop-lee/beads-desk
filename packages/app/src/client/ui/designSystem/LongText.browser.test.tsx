import type { ReactNode } from "react";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { IssueWrites } from "@/client/modules/issues/application/useIssueWrites";
import { tabMarkdownUrl } from "@/client/modules/markdown/application/markdownAddress";
import { CommentTimeline } from "@/client/ui/issues/detail/CommentList";
import { HumanGatePanel } from "@/client/ui/issues/detail/HumanGatePanel";
import { IssueDetailView } from "@/client/ui/issues/detail/IssueDetailView";
import { WriteErrorAlert } from "@/client/ui/issues/WriteErrorAlert";
import { LocaleProvider } from "@/client/ui/locale/LocaleProvider";
import { MarkdownEditor } from "@/client/ui/markdown/MarkdownEditor";
import { HumanGateDecision } from "@/client/ui/screens/humanDecisions/HumanGateDecision";
import { WorkspaceNotFoundScreen } from "@/client/ui/screens/workspaces/WorkspaceNotFoundScreen";
import { WorkspaceSelectScreen } from "@/client/ui/screens/workspaces/WorkspaceSelectScreen";
import type { PreviousGateRound } from "@/shared/contract/humanGates";
import { issue, issueDetail } from "@/shared/domain/issues/issueFixture.testkit";
import { ErrorAlert } from "./ErrorAlert";
import { brokenWords, textRight } from "./lineBreak.testkit";
import { ScreenHeader } from "./ScreenHeader";
import { showToast, ToastRegion } from "./Toast";

const LONG_KOREAN = "띄어쓰기없이길게이어쓴한국어문자열".repeat(6);
const LONG_LATIN = "UnbrokenIdentifierAB".repeat(5);

const LONG_TEXTS = [
  { locale: "ko", script: "한글", long: LONG_KOREAN },
  { locale: "en", script: "영문", long: LONG_LATIN },
  { locale: "ja", script: "영문", long: LONG_LATIN },
] as const;

const previous = vi.hoisted(() => ({ rounds: [] as PreviousGateRound[] }));

vi.mock("next/navigation", async () =>
  (await import("@/client/ui/address/screenAddressMocks.testkit")).nextNavigationMock(),
);
vi.mock("@/client/modules/issues/application/useIssueDetail", () => ({
  useIssueDetail: (id: string) => ({ data: issueDetail(id), error: null, loading: false }),
}));
vi.mock("@/client/modules/humanGates/application/usePreviousGateRounds", () => ({
  usePreviousGateRounds: () => ({ data: previous.rounds, error: null, loading: false }),
}));

const WRITES: IssueWrites = {
  pending: false,
  error: null,
  dismissError: () => {},
  run: (write) => write("demo"),
};

const gateLink = {
  id: "desk-gate",
  title: "Review: desk-1",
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

const gatePanel = (link: Partial<typeof gateLink>) => (
  <HumanGatePanel
    issue={issueDetail("desk-1", { dependencies: [{ ...gateLink, ...link }] })}
    issueHref={(id) => `/issues?issue=${id}`}
  />
);

const gateDecision = (title: string, previousGateCount = 0) => (
  <HumanGateDecision
    summary={{ gate: issue("desk-g2", { title }), reason: "", blocks: [], previousGateCount }}
  />
);

/** 사용자가 쓴 글이나 파일, workspace의 이름을 줄이지 않고 전부 보이는 곳입니다. */
const PLACES: {
  place: string;
  content: (long: string) => ReactNode;
  rounds?: (long: string) => PreviousGateRound[];
}[] = [
  {
    place: "댓글 작성자 이름",
    content: (long) => (
      <CommentTimeline
        comments={[{ id: "c1", author: long, text: "확인했습니다", createdAt: 0 }]}
      />
    ),
  },
  { place: "상세의 이슈 제목", content: (long) => detailView({ title: long }) },
  { place: "상세의 담당자 이름", content: (long) => detailView({ assignee: long }) },
  {
    place: "상세의 닫은 사유",
    content: (long) => detailView({ status: "closed", closeReason: long }),
  },
  { place: "막힌 이슈 상세의 gate 제목", content: (long) => gatePanel({ title: long }) },
  { place: "결정 화면의 gate 제목", content: (long) => gateDecision(long) },
  {
    place: "이전 회차 gate의 제목",
    content: () => gateDecision("desk-g2", 1),
    rounds: (long) => [
      { gate: issue("desk-g1", { title: long }), closeReason: null, comments: [] },
    ],
  },
  {
    place: "이전 회차 gate의 닫은 사유",
    content: () => gateDecision("desk-g2", 1),
    rounds: (long) => [{ gate: issue("desk-g1"), closeReason: long, comments: [] }],
  },
  { place: "파일 이름을 보이는 화면 제목", content: (long) => <ScreenHeader title={long} /> },
  {
    place: "workspace 이름",
    content: (long) => (
      <WorkspaceSelectScreen choices={[{ slug: long, root: "/workspaces/a", href: "/w/a" }]} />
    ),
  },
  {
    place: "찾지 못한 workspace의 이름",
    content: (long) => <WorkspaceNotFoundScreen name={long} />,
  },
  { place: "조회 오류의 경로", content: (long) => <ErrorAlert>{long}</ErrorAlert> },
  {
    place: "쓰기 오류의 경로",
    content: (long) => <WriteErrorAlert writes={{ error: long, dismissError: () => {} }} />,
  },
  {
    place: "본문의 inline code",
    content: (long) => (
      <MarkdownEditor readOnly openAddress={tabMarkdownUrl} value={`실행한 명령은 \`${long}\``} />
    ),
  },
];

/** `element`의 글자가 `container`까지의 감싸는 상자 가운데 하나라도 오른쪽으로 넘은 길이(px)입니다. 넘지 않으면 0입니다. */
function overflow(element: Element, container: Element) {
  const rights: number[] = [];
  for (let box = element; box !== container; box = box.parentElement!) {
    const { right, width } = box.getBoundingClientRect();
    // display: contents인 요소는 상자가 없어 폭이 0입니다.
    if (width > 0) rights.push(right);
  }
  const over = textRight(element) - Math.min(...rights, container.getBoundingClientRect().right);
  return over > 0.5 ? Math.round(over) : 0;
}

test.each(LONG_TEXTS.flatMap((text) => PLACES.map((place) => ({ ...text, ...place }))))(
  "$locale 화면에서 띄어쓰기 없는 긴 글($script)은 상자를 넘지 않는다: $place",
  async ({ locale, long, content, rounds }) => {
    previous.rounds = rounds?.(long) ?? [];
    const screen = await render(<LocaleProvider locale={locale}>{content(long)}</LocaleProvider>);
    const text = screen.getByText(long, { exact: false }).first();
    await expect.element(text).toBeVisible();
    // 넓은 창에서는 상세의 속성이 오른쪽 좁은 열로 옮겨 가므로 넓은 폭에서도 잽니다.
    const overflows = [320, 700, 1200].flatMap((width) => {
      screen.container.style.width = `${width}px`;
      const over = overflow(text.element(), screen.container);
      return over ? [`${width}px 폭에서 ${over}px`] : [];
    });
    expect(overflows).toEqual([]);
  },
);

test.each([
  { locale: "ko", name: "결제서비스" },
  { locale: "en", name: "PaymentApi" },
  { locale: "ja", name: "PaymentApi" },
] as const)(
  "$locale 화면에서 짧은 workspace 이름은 긴 경로 옆에서도 두 줄로 나누지 않는다",
  async ({ locale, name }) => {
    const screen = await render(
      <LocaleProvider locale={locale}>
        <WorkspaceSelectScreen
          choices={[{ slug: name, root: "/workspaces/team".repeat(8), href: "/w/a" }]}
        />
      </LocaleProvider>,
    );
    const slug = screen.getByText(name, { exact: true });
    await expect.element(slug).toBeVisible();
    for (const width of [320, 700]) {
      screen.container.style.width = `${width}px`;
      expect(brokenWords(slug.element()), `${width}px`).toEqual([]);
    }
  },
);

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
    content: gatePanel({ id: "bd-desk-96hss.2", title: "IssueDetailView.browser.test.tsx review" }),
    widths: [320, 420],
  },
  {
    place: "개수 옆의 화면 제목",
    name: "IssueDetailView.browser.test.tsx",
    content: <ScreenHeader title="IssueDetailView.browser.test.tsx" count={128} />,
    widths: [370, 460],
  },
];

test.each(
  (["ko", "en", "ja"] as const).flatMap((locale) =>
    NAMES_BESIDE_OTHERS.map((beside) => ({ locale, ...beside })),
  ),
)(
  "$locale 화면에서 한 줄에 들어가는 이름은 옆 요소 때문에 두 줄로 나누지 않는다: $place",
  async ({ locale, name, content, widths: [from, to] }) => {
    const screen = await render(<LocaleProvider locale={locale}>{content}</LocaleProvider>);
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

const SENTENCE = "Keep the saved filter when the workspace changes and reload the list";

const SENTENCES_BESIDE_OTHERS: {
  place: string;
  content: ReactNode;
  beside: string;
  sentence: string;
  width: number;
}[] = [
  {
    place: "ID 옆의 gate 제목",
    content: gatePanel({ title: SENTENCE }),
    beside: "desk-gate",
    sentence: SENTENCE,
    width: 320,
  },
  {
    place: "화면 제목 옆의 개수",
    content: <ScreenHeader title={SENTENCE} count={128} />,
    beside: "128",
    sentence: SENTENCE,
    width: 320,
  },
  {
    place: "작성자 이름 옆의 댓글 시각",
    content: commentBy("honggildong1"),
    beside: "honggildong1",
    sentence: "2026",
    width: 230,
  },
];

test.each(
  (["en", "ja"] as const).flatMap((locale) =>
    SENTENCES_BESIDE_OTHERS.map((beside) => ({ locale, ...beside })),
  ),
)(
  "$locale 화면에서 여러 단어로 된 글은 옆 요소와 나란히 놓인 채로 줄을 바꾼다: $place",
  async ({ locale, content, beside, sentence, width }) => {
    const screen = await render(<LocaleProvider locale={locale}>{content}</LocaleProvider>);
    screen.container.style.width = `${width}px`;
    const wrapped = screen.getByText(sentence, { exact: false }).first();
    await expect.element(wrapped).toBeVisible();
    const textLines = linesOf(wrapped.element());
    const neighbor = linesOf(screen.getByText(beside, { exact: false }).first().element())[0]!;

    expect(textLines.length).toBeGreaterThan(1);
    expect(neighbor.top).toBeLessThan(textLines.at(-1)!.bottom);
    expect(neighbor.bottom).toBeGreaterThan(textLines[0]!.top);
  },
);

/** 글자가 그려진 줄마다의 상자입니다. */
function linesOf(element: Element) {
  const range = document.createRange();
  range.selectNodeContents(element);
  return [...range.getClientRects()].filter(({ width }) => width > 0);
}

test.each(LONG_TEXTS)(
  "$locale 화면에서 띄어쓰기 없는 긴 이슈 제목은 Toast 상자를 넘지 않는다",
  async ({ locale, long }) => {
    const screen = await render(
      <LocaleProvider locale={locale}>
        <ToastRegion />
      </LocaleProvider>,
    );
    showToast(long);
    const message = screen.getByText(long).last();
    await expect.element(message).toBeVisible();
    for (const width of [360, 1200]) {
      await page.viewport(width, 800);
      const box = message.element().parentElement!.getBoundingClientRect();
      expect(textRight(message.element()), `${width}px`).toBeLessThanOrEqual(box.right);
    }
  },
);
