import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { ReactNode } from "react";
import type { IssueWrites } from "@/client/modules/issues/application/useIssueWrites";
import { tabMarkdownUrl } from "@/client/modules/markdown/application/markdownAddress";
import { LocaleProvider } from "@/client/ui/locale/LocaleProvider";
import type { BoardItem } from "@/shared/contract/board";
import type { GraphData } from "@/shared/contract/graph";
import { BOARD_COLUMNS } from "@/shared/domain/board/boardColumns";
import { issue, issueDetail } from "@/shared/domain/issues/issueFixture.testkit";
import {
  backdrop,
  contrast,
  lowContrastTexts,
  paint,
  textContrast,
} from "./designSystem/colorContrast.testkit";
import { daisyDom } from "./daisyDom.testkit";
import { KeyboardFocusMode } from "./designSystem/KeyboardFocusMode";
import { keyboardOutline } from "./designSystem/keyboardFocus.testkit";
import { DiscussionTabs } from "./issues/detail/DiscussionTabs";
import { IssueTable } from "./issues/IssueTable";
import { MarkdownEditor } from "./markdown/MarkdownEditor";
import { milkdownDom } from "./markdown/milkdownDom.testkit";
import { BoardScreen } from "./screens/board/BoardScreen";
import { GraphScreen } from "./screens/graph/GraphScreen";
import { AppLayoutFixture } from "./shell/AppLayoutFixture.testkit";

const reads = vi.hoisted(() => ({ search: "", graph: null as unknown, board: [] as unknown[] }));

vi.mock("@/client/modules/graph/application/useGraph", () => ({
  useGraph: () => ({ data: reads.graph, error: null, loading: false }),
}));
vi.mock("@/client/modules/board/application/useBoard", () => ({
  useBoard: () => ({ data: reads.board, error: null, loading: false }),
}));
vi.mock("@/client/modules/gates/application/useGateTitles", () => ({
  useGateTitles: () => new Map(),
}));
vi.mock("@/client/ui/issues/IssueDetailRoute", async () =>
  (await import("@/client/ui/address/screenAddressMocks.testkit")).issueDetailRouteMock("/graph"),
);
vi.mock("next/navigation", async () =>
  (await import("@/client/ui/address/screenAddressMocks.testkit")).nextNavigationMock({
    screenPath: "/graph",
    search: () => new URLSearchParams(reads.search),
  }),
);

const WRITES: IssueWrites = {
  pending: false,
  error: null,
  dismissError: () => {},
  run: (write) => write("demo"),
};

/** 순서 보기에 닫힌 단계, 순환하는 단계, 에픽 밖 이슈, 선후 관계 없는 열린·닫힌 이슈가 모두 있습니다. */
const EPIC: GraphData = graphData(
  [
    issue("plan-epic", { title: "순서 에픽", issueType: "epic" }),
    issue("plan-done", { title: "닫힌 카드", parent: "plan-epic", status: "closed" }),
    issue("plan-a", { title: "순환 가", parent: "plan-epic" }),
    issue("plan-b", { title: "순환 나", parent: "plan-epic" }),
    issue("plan-outside", { title: "에픽 밖 카드", status: "closed" }),
    issue("plan-alone", { title: "열린 독립 작업", parent: "plan-epic" }),
    issue("plan-alone-done", { title: "닫힌 독립 작업", parent: "plan-epic", status: "closed" }),
  ],
  [
    ["plan-a", "plan-done"],
    ["plan-a", "plan-b"],
    ["plan-b", "plan-a"],
    ["plan-b", "plan-outside"],
  ],
);

/** 사람의 판단을 기다리는 기준 이슈의 카드에 열린 gate와 닫힌 결정이 함께 있고, 닫힌 선행 이슈가 이어집니다. */
const CENTER: GraphData = graphData(
  [
    issue("wait-center", { title: "기준 카드" }),
    issue("wait-gate", { title: "열린 gate", issueType: "gate", awaitType: "human" }),
    issue("wait-old", { title: "지난 결정", issueType: "decision", status: "closed" }),
    issue("wait-done", { title: "닫힌 선행 작업", status: "closed" }),
  ],
  [
    ["wait-center", "wait-gate"],
    ["wait-center", "wait-done"],
  ],
  [["wait-center", "wait-old", "discovered-from"]],
);

beforeEach(async () => {
  await page.viewport(1440, 900);
});
afterEach(() => {
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.keyboardFocus;
});

for (const theme of ["desk", "desk-dark"]) {
  test(`${theme} 테마의 순서 보기에서 순환 경고, 단계 이름, 닫힌 카드와 목록의 글자가 바탕과 4.5:1 이상 대비된다`, async () => {
    const dialog = await renderGraph(theme, "epic=plan-epic", EPIC);
    await expect.element(dialog.getByRole("alert")).toBeVisible();
    await expect.element(dialog.getByText("1단계 · 완료")).toBeVisible();
    await expect.element(cardOf(dialog, "닫힌 독립 작업")).toBeVisible();
    await expectReadable(dialog);
  });

  test(`${theme} 테마의 순서 보기에서 닫힌 행은 닫힌 카드와 같은 배경·글자색·취소선으로 열린 행과 구분된다`, async () => {
    const dialog = await renderGraph(theme, "epic=plan-epic", EPIC);
    const closedRow = look(cardOf(dialog, "닫힌 독립 작업"), "닫힌 독립 작업");
    const openRow = look(cardOf(dialog, "열린 독립 작업"), "열린 독립 작업");
    expect(closedRow).toEqual(look(cardOf(dialog, "닫힌 카드"), "닫힌 카드"));
    expect(closedRow).toMatchObject({ line: "line-through", opacity: "1" });
    expect(openRow).toMatchObject({ line: "none", opacity: "1" });
    expect(closedRow.background).not.toBe(openRow.background);
    expect(closedRow.color).not.toBe(openRow.color);
  });

  test(`${theme} 테마의 선행·후속 그래프에서 닫힌 카드와 카드 안 닫힌 결정의 글자가 바탕과 4.5:1 이상 대비된다`, async () => {
    const dialog = await renderGraph(theme, "center=wait-center", CENTER);
    await expect.element(cardOf(dialog, "닫힌 선행 작업")).toBeVisible();
    await expect.element(cardOf(dialog, "지난 결정")).toBeVisible();
    await expectReadable(dialog);
  });

  test(`${theme} 테마에서 화면 탭과, 물들인 보드 열의 개수와 카드 글자가 바탕과 4.5:1 이상 대비된다`, async () => {
    reads.board = BOARD_COLUMNS.map((column): BoardItem => ({
      column,
      issue: issue(`board-${column}`, { title: "보드 작업", closedAt: Date.now() }),
    }));
    const screen = await renderTheme(
      theme,
      <AppLayoutFixture>
        <BoardScreen />
      </AppLayoutFixture>,
    );
    await expect.element(screen.getByRole("link", { name: "이슈", exact: true })).toBeVisible();
    await expectReadable(page.elementLocator(screen.container));
  });

  for (const surface of ["bg-base-100", "bg-base-200"]) {
    test(`${theme} 테마의 ${surface} 위에서 이슈 표의 머리글과 0인 의존·해제 수, 고르지 않은 댓글·활동 탭이 4.5:1 이상 대비된다`, async () => {
      const screen = await renderTheme(
        theme,
        <div className={surface}>
          <IssueTable
            issues={[issue("table-none", { title: "의존이 없는 이슈" })]}
            issueHref={(id) => `/issues?issue=${id}`}
            writes={WRITES}
            gateTitles={new Map()}
            unblocks={new Map([["table-none", 0]])}
          />
          <DiscussionTabs
            issue={issueDetail("table-none")}
            disabled={false}
            onAddComment={async () => true}
          />
        </div>,
      );
      const zeros = screen.getByRole("cell", { name: "0 / 0" });
      await expect.element(zeros).toBeVisible();
      expect(textContrast(zeros.element())).toBeGreaterThanOrEqual(4.5);
      await expectReadable(page.elementLocator(screen.container));
    });
  }

  test(`${theme} 테마의 본문 편집기에서 코드 블록의 미리보기 이름표와, 언어 검색 결과가 없다는 안내가 바탕과 4.5:1 이상 대비된다`, async () => {
    const screen = await renderTheme(
      theme,
      <MarkdownEditor
        openAddress={tabMarkdownUrl}
        value={"```mermaid\nflowchart LR\n  A --> B\n```"}
        label="설명"
      />,
    );
    const previewLabel = screen.getByText("미리보기", { exact: true });
    await expect.element(previewLabel).toBeVisible();
    const element = (selector: string) =>
      page.elementLocator(screen.container.querySelector(selector)!);
    await element(milkdownDom.codeBlockLanguageButton).click();
    await expect
      .poll(() => screen.container.querySelector(milkdownDom.languageSearch))
      .not.toBeNull();
    await element(milkdownDom.languageSearch).fill("없는 언어");
    await expect
      .poll(() => screen.container.querySelector(milkdownDom.languageNoResult))
      .not.toBeNull();

    const noResult = element(milkdownDom.languageNoResult);
    expect({
      previewLabel: textContrast(previewLabel.element()),
      noResult: textContrast(noResult.element()),
    }).toEqual({
      previewLabel: expect.toSatisfy((ratio: number) => ratio >= 4.5),
      noResult: expect.toSatisfy((ratio: number) => ratio >= 4.5),
    });
  });

  for (const surface of ["bg-base-100", "bg-base-200", "tone-wash tone-sage"])
    test(`${theme} 테마의 ${surface} 위에서 단추·링크의 키보드 초점 테두리는 두께 2px, 간격 2px이고, 입력란의 초점 테두리와 함께 3:1 이상 대비된다`, async () => {
      const screen = await renderTheme(
        theme,
        <div className={`${surface} p-4`}>
          <KeyboardFocusMode />
          <button type="button">단추</button>
          <a href="#link">링크</a>
          <input className="input" aria-label="입력란" />
        </div>,
      );
      await userEvent.tab();
      const background = backdrop(screen.getByRole("button").element().parentElement!);
      for (const target of [screen.getByRole("button"), screen.getByRole("link")]) {
        expect(keyboardOutline(target.element())).toBe("solid 2px 2px");
        const { outlineColor } = getComputedStyle(target.element());
        expect(contrast(paint(background, outlineColor), background)).toBeGreaterThanOrEqual(3);
      }
      const input = screen.getByRole("textbox").element() as HTMLElement;
      input.focus();
      await expect
        .poll(() => {
          const inside = backdrop(input);
          return contrast(paint(inside, getComputedStyle(input).borderTopColor), inside);
        })
        .toBeGreaterThanOrEqual(3);
    });

  test(`${theme} 테마에서 판단을 기다리는 기준 카드에 키보드 초점을 옮기면 초점 테두리가 생기고 강조 테두리는 그대로 남는다`, async () => {
    const dialog = await renderGraph(theme, "center=wait-center", CENTER);
    const link = dialog.getByRole("link", { name: "wait-center 기준 카드" });
    const emphasis = () => {
      const { boxShadow, borderTopColor } = getComputedStyle(link.element());
      return { boxShadow, borderTopColor };
    };
    const tone = getComputedStyle(link.element()).getPropertyValue("--tone");
    expect(tone).not.toBe("");
    const before = emphasis();
    expect(getComputedStyle(link.element()).outlineStyle).toBe("none");
    expect(before.boxShadow).toContain(toComputedColor(tone));

    await userEvent.tab();
    expect(keyboardOutline(link.element())).toBe("solid 2px 2px");
    expect(emphasis()).toEqual(before);
  });
}

function graphData(
  issues: GraphData["issues"],
  blocks: [string, string][],
  others: [string, string, string][] = [],
): GraphData {
  return {
    issues,
    dependencies: [
      ...blocks.map(([issueId, dependsOnId]) => [issueId, dependsOnId, "blocks"] as const),
      ...others,
    ].map(([issueId, dependsOnId, type]) => ({ issueId, dependsOnId, type, createdAt: 0 })),
    ancestorEpics: Object.fromEntries(
      issues.flatMap(({ id, parent }) => (parent ? [[id, [parent]]] : [])),
    ),
  };
}

function renderTheme(theme: string, children: ReactNode) {
  document.documentElement.dataset.theme = theme;
  return render(<LocaleProvider locale="ko">{children}</LocaleProvider>);
}

async function renderGraph(theme: string, search: string, graph: GraphData): Promise<Locator> {
  reads.search = search;
  reads.graph = graph;
  const screen = await renderTheme(
    theme,
    <>
      <KeyboardFocusMode />
      <GraphScreen />
    </>,
  );
  const dialog = screen.getByRole("dialog").element();
  // 바깥을 눌러 닫는 영역의 글자는 눈에 보이지 않으므로 dialog 안의 상자만 검사합니다.
  return page.elementLocator(dialog.querySelector(daisyDom.modalBox)!);
}

/** dialog는 투명한 상태에서 나타나므로 나타나는 효과가 끝날 때까지 다시 잽니다. React Flow가 그리는 출처 표시는 앱의 글자가 아니라 뺍니다. */
async function expectReadable(root: Locator) {
  await expect
    .poll(() => lowContrastTexts(root.element()).filter((text) => !text.startsWith("React Flow")))
    .toEqual([]);
}

/** 이슈 링크가 덮고 있는 카드나 행입니다. */
function cardOf(container: Locator, title: string): Locator {
  return page.elementLocator(
    container.getByRole("link", { name: new RegExp(title) }).element().parentElement!,
  );
}

function look(card: Locator, title: string) {
  const heading = getComputedStyle(card.getByText(title, { exact: true }).element());
  const { backgroundColor, opacity } = getComputedStyle(card.element());
  return {
    background: backgroundColor,
    opacity,
    color: heading.color,
    line: heading.textDecorationLine,
  };
}

/** 색을 `getComputedStyle`이 box-shadow에 적는 형식으로 바꿉니다. */
function toComputedColor(color: string): string {
  const probe = document.createElement("span");
  probe.style.color = color;
  document.body.append(probe);
  const computed = getComputedStyle(probe).color;
  probe.remove();
  return computed;
}
