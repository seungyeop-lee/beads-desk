import type { ReactNode } from "react";
import { expect, test } from "vitest";
import { render } from "vitest-browser-react";
import type { IssueWrites } from "@/client/modules/issues/application/useIssueWrites";
import { koMessages as messages } from "@/client/modules/locale/domain/koMessages";
import { tabMarkdownUrl } from "@/client/modules/markdown/application/markdownAddress";
import { IssueTable } from "@/client/ui/issues/IssueTable";
import { LocaleProvider } from "@/client/ui/locale/LocaleProvider";
import { MarkdownEditor } from "@/client/ui/markdown/MarkdownEditor";
import { codeMirrorDom } from "@/client/ui/markdown/codeMirrorDom.testkit";
import type { Locale } from "@/shared/contract/locale";
import { issue } from "@/shared/domain/issues/issueFixture.testkit";
import { EmptyState } from "./EmptyState";
import { brokenWords, characterPositions, LINE_BREAK_WIDTHS, textRight } from "./lineBreak.testkit";

const TITLE =
  "이슈를 작업 상태로 나눠 보이는 곳은 모두 같은 기준을 쓰고 저장 상태와 라벨을 확인합니다";
const LONG_KOREAN = "띄어쓰기없이길게이어쓴한국어문자열".repeat(6);
const LONG_ENGLISH = "UnbrokenEnglishIdentifier".repeat(6);

const WRITES: IssueWrites = {
  pending: false,
  error: null,
  dismissError: () => {},
  run: (write) => write("demo"),
};

const notice = <EmptyState message={messages.humanGate.noBlocks} />;

function issueTitle(title: string, waiters?: ReadonlyMap<string, number>) {
  return (
    <IssueTable
      issues={[issue("desk-1", { title })]}
      issueHref={(id) => `/issues?issue=${id}`}
      writes={WRITES}
      gateTitles={new Map()}
      waiters={waiters}
    />
  );
}

function body(markdown: string) {
  return <MarkdownEditor readOnly openAddress={tabMarkdownUrl} value={markdown} />;
}

/** `text`가 든 요소를 그린 뒤, 폭마다 `measure`로 잰 값을 모읍니다. */
async function measureAtWidths<T>(
  locale: Locale,
  content: ReactNode,
  text: string,
  measure: (element: Element, width: number) => T[],
) {
  const screen = await render(<LocaleProvider locale={locale}>{content}</LocaleProvider>);
  const element = screen.getByText(text, { exact: false }).first();
  await expect.element(element).toBeVisible();
  return LINE_BREAK_WIDTHS.flatMap((width) => {
    screen.container.style.width = `${width}px`;
    return measure(element.element(), width);
  });
}

test.each([
  ["안내 문구", notice, "gate가"],
  ["이슈 제목", issueTitle(TITLE), "이슈를"],
  [
    "굵은 글과 링크가 든 본문 문단",
    body(
      "변경한 **데이터를** 저장하면 [작업 목록](https://example.com)에서 다시 읽어 화면에 표시합니다.",
    ),
    "변경한",
  ],
  [
    "inline code가 든 본문 문단",
    body("이 화면은 `bd ready`를 실행하고 `packages/app`에서 결과를 읽습니다."),
    "이 화면은",
  ],
  [
    "펼치기 버튼이 있는 파일 링크가 든 본문 문단",
    body(
      "자세한 내용은 [조사 보고서](/tmp/r/a.md)를 읽고 [실행 기록](/tmp/r/b.log)에서 확인합니다.",
    ),
    "자세한",
  ],
])("한국어 화면에서 %s의 어절을 두 줄로 나누지 않는다", async (_, content, text) => {
  const broken = await measureAtWidths("ko", content, text, (element, width) =>
    brokenWords(element).map((word) => `${width}px ${word}`),
  );
  expect(broken).toEqual([]);
});

test("한국어 화면에서 이슈 제목 바로 뒤의 대기 수를 두 줄로 나누지 않는다", async () => {
  const count = messages.issue.waiters(5);
  const broken = await measureAtWidths(
    "ko",
    issueTitle("결제 오류를 확인하고처리해야하는작업을", new Map([["desk-1", 5]])),
    count,
    (element, width) => brokenWords(element).map((word) => `${width}px ${word}`),
  );
  expect(broken).toEqual([]);
});

test.each(["en", "ja"] as const)(
  "%s 화면에서는 한국어 이슈 제목을 어절 중간에서도 나눈다",
  async (locale) => {
    const broken = await measureAtWidths(locale, issueTitle(TITLE), "이슈를", brokenWords);
    expect(broken).not.toEqual([]);
  },
);

test.each([
  ["안내 문구", (text: string) => <EmptyState message={text} />],
  ["이슈 제목", (text: string) => issueTitle(text)],
  ["이슈 본문", body],
  ["본문의 inline code", (text: string) => body(`\`${text}\`를 읽습니다.`)],
  [
    "본문의 펼치기 버튼이 있는 파일 링크",
    (text: string) => body(`[${text}](/tmp/r/a.md)를 읽습니다.`),
  ],
])(
  "한국어 화면에서 띄어쓰기 없는 긴 한글과 영문은 %s 상자 안에서 줄을 바꾼다",
  async (_, content) => {
    for (const text of [LONG_KOREAN, LONG_ENGLISH]) {
      const overflows = await measureAtWidths("ko", content(text), text, (element, width) => {
        const box = element.closest("td, p")!;
        return textRight(box) > box.getBoundingClientRect().right + 0.5
          ? [`${width}px ${text}`]
          : [];
      });
      expect(overflows).toEqual([]);
    }
  },
);

test("코드 블록의 줄바꿈은 한국어 화면에서도 영어 화면과 같다", async () => {
  const code = `저장한 데이터를 다시 읽어 화면에 표시하는 명령입니다. ${LONG_KOREAN}`;
  const screen = await render(
    <LocaleProvider locale="ko">{body(`\`\`\`\n${code}\n\`\`\``)}</LocaleProvider>,
  );
  await expect.poll(() => screen.container.querySelector(codeMirrorDom.content)).not.toBeNull();
  const block = screen.container.querySelector(codeMirrorDom.content)!;
  for (const width of LINE_BREAK_WIDTHS) {
    screen.container.style.width = `${width}px`;
    document.documentElement.lang = "ko";
    const korean = characterPositions(block);
    document.documentElement.lang = "en";
    expect(korean, `${width}px`).toEqual(characterPositions(block));
  }
});
