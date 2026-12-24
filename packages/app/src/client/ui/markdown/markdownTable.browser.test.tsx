import { expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { tabMarkdownUrl } from "@/client/modules/markdown/application/markdownAddress";
import { brokenWords } from "@/client/ui/designSystem/lineBreak.testkit";
import { LocaleProvider } from "@/client/ui/locale/LocaleProvider";
import { MarkdownEditor } from "./MarkdownEditor";

const CODE_SHA = "97246ff0c9eeebee3847ca4f8904694e5a300c63d9e60989ee7de5924d831a25";
const TEXT_SHA = "69512ed89d5a4f30696e3b5467f0e4c3d0d8538d4f1e7a2c6b9f0e1d2c3b4a59";
const SENTENCE = "Linted every declared rule and found zero failures across all checked files";
const LONG_KOREAN = "띄어쓰기없이길게이어쓴한국어문자열".repeat(4);
const KOREAN_SENTENCE =
  "선언한 규칙을 모두 검사했고 확인한 파일 전체에서 실패한 항목을 하나도 찾지 못했습니다";
const LEAD = "결과 표";
const MARKDOWN = [
  LEAD,
  "",
  "| 대상 | 변경 전 SHA-256 | 변경 후 SHA-256 | 실제 선언 lint |",
  "| --- | --- | --- | --- |",
  `| beads-starter | \`${CODE_SHA}\` | ${TEXT_SHA} | ${SENTENCE} |`,
  `| 한국어 | \`설정\` | ${LONG_KOREAN} | ${KOREAN_SENTENCE} |`,
].join("\n");
const BODY_WIDTH = 800;

function renderTable(props: { readOnly?: boolean; onChange?: (markdown: string) => void } = {}) {
  return render(
    <LocaleProvider locale="ko">
      <div style={{ width: BODY_WIDTH }}>
        <MarkdownEditor openAddress={tabMarkdownUrl} value={MARKDOWN} label="설명" {...props} />
      </div>
    </LocaleProvider>,
  );
}

function textRange(node: Node, start = 0, end = node.textContent!.length) {
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  return range;
}

/** 글자가 그려진 줄 수입니다. 줄마다 rect가 여럿일 수 있어 위쪽 좌표가 다른 것만 셉니다. */
function lineCount(range: Range) {
  return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
}

function onlyTextNode(element: Element) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const node = walker.nextNode()!;
  expect(walker.nextNode()).toBeNull();
  return node;
}

test.each([
  ["inline code", CODE_SHA],
  ["일반 글자", TEXT_SHA],
  ["한글 글자", LONG_KOREAN],
])(
  "표 칸의 공백 없는 긴 %s는 칸 안에서 여러 줄로 나뉘어 칸 오른쪽 경계를 넘지 않는다",
  async (_, sha) => {
    const screen = await renderTable({ readOnly: true });
    const cell = screen.getByRole("cell", { name: sha });
    await expect.element(cell).toBeVisible();
    const text = onlyTextNode(cell.element());
    const cellBox = cell.element().getBoundingClientRect();
    const contentRight = cellBox.right - parseFloat(getComputedStyle(cell.element()).paddingRight);

    expect(textRange(text).getBoundingClientRect().right).toBeLessThanOrEqual(contentRight + 0.5);
    expect(lineCount(textRange(text))).toBeGreaterThan(1);
    expect(cell.element().textContent).toBe(sha);
  },
);

test("긴 문자열이 든 표도 본문 폭 안에 머물러 가로 스크롤이 생기지 않는다", async () => {
  const screen = await renderTable({ readOnly: true });
  const table = screen.getByRole("table");
  await expect.element(table).toBeVisible();
  const wrapper = table.element().parentElement!;

  expect(table.element().getBoundingClientRect().width).toBeLessThanOrEqual(BODY_WIDTH);
  expect(wrapper.scrollWidth).toBeLessThanOrEqual(wrapper.clientWidth);
});

test.each([
  ["영어", SENTENCE],
  ["한국어", KOREAN_SENTENCE],
])(
  "공백이 있는 %s 문장만 든 표 칸은 단어 중간이 아니라 단어 사이에서 줄을 바꾼다",
  async (_, sentence) => {
    const screen = await renderTable({ readOnly: true });
    const cell = screen.getByRole("cell", { name: sentence });
    await expect.element(cell).toBeVisible();

    expect(lineCount(textRange(onlyTextNode(cell.element())))).toBeGreaterThan(1);
    expect(brokenWords(cell.element())).toEqual([]);
  },
);

test("줄을 바꿔 보여 준 칸의 문자열은 편집기가 내보내는 markdown에 원래 문자열 그대로 남는다", async () => {
  const changed = vi.fn<(markdown: string) => void>();
  const screen = await renderTable({ onChange: changed });
  await screen.getByText(LEAD).click();
  await userEvent.keyboard("{End}!");

  await expect.poll(() => changed.mock.lastCall?.[0]).toContain(`${LEAD}!`);
  expect(changed.mock.lastCall![0]).toContain(`\`${CODE_SHA}\``);
  expect(changed.mock.lastCall![0]).toContain(` ${TEXT_SHA} `);
});
