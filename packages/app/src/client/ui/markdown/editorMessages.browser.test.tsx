/// <reference types="@vitest/browser-playwright" />
import { foldCode, unfoldCode } from "@codemirror/language";
import { EditorView } from "@codemirror/view";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { tabMarkdownUrl } from "@/client/modules/markdown/application/markdownAddress";
import type { Locale } from "@/shared/contract/locale";
import { LocaleProvider } from "@/client/ui/locale/LocaleProvider";
import { codeMirrorDom } from "./codeMirrorDom.testkit";
import { MarkdownEditor } from "./MarkdownEditor";
import { milkdownDom } from "./milkdownDom.testkit";

const CODE = "function run() {\n  const count = 1;\n  return count;\n}";
const BODY = `[문서](docs/a.md) 끝\n\n\`\`\`js\n${CODE}\n\`\`\``;

type EditorTexts = {
  locale: Locale;
  copy: string;
  searchLanguage: string;
  noLanguage: string;
  linkAddress: string;
  find: string;
  replaceField: string;
  findButtons: string[];
  findOptions: string[];
  replaceButtons: string[];
  close: string;
  lineLabel: string;
  go: string;
  unfold: string;
  foldedCode: string;
  controlCharacter: string;
  completions: string;
  diagnostics: string;
  noDiagnostics: string;
  announcements: {
    match: string;
    replacedOne: string;
    replacedAll: string;
    folded: string;
    unfolded: string;
    deleted: string;
  };
};

/** 영어는 Crepe와 CodeMirror의 기본 문구 그대로입니다. */
const editorTexts: EditorTexts[] = [
  {
    locale: "ko",
    copy: "복사",
    searchLanguage: "언어 찾기",
    noLanguage: "찾는 언어가 없습니다",
    linkAddress: "링크 주소 붙여넣기",
    find: "찾기",
    replaceField: "바꿀 내용",
    findButtons: ["다음", "이전", "모두 선택"],
    findOptions: ["대소문자 구분", "정규식", "단어 단위"],
    replaceButtons: ["바꾸기", "모두 바꾸기"],
    close: "닫기",
    lineLabel: "이동할 줄: ",
    go: "이동",
    unfold: "펼치기",
    foldedCode: "접힌 코드",
    controlCharacter: "제어 문자 bell",
    completions: "자동 완성 목록",
    diagnostics: "코드 진단 목록",
    noDiagnostics: "진단 결과가 없습니다",
    announcements: {
      match: "현재 검색 결과.   const count = 1; 줄 번호 2.",
      replacedOne: "2번째 줄의 검색 결과를 바꿨습니다.",
      replacedAll: "검색 결과 2개를 바꿨습니다.",
      folded: "접은 줄 1 부터 4.",
      unfolded: "펼친 줄 1 부터 4.",
      deleted: "선택한 내용을 삭제했습니다",
    },
  },
  {
    locale: "ja",
    copy: "コピー",
    searchLanguage: "言語を検索",
    noLanguage: "該当する言語がありません",
    linkAddress: "リンク先を貼り付け",
    find: "検索",
    replaceField: "置換後の文字列",
    findButtons: ["次へ", "前へ", "すべて選択"],
    findOptions: ["大文字と小文字を区別", "正規表現", "単語単位"],
    replaceButtons: ["置換", "すべて置換"],
    close: "閉じる",
    lineLabel: "移動先の行: ",
    go: "移動",
    unfold: "展開",
    foldedCode: "折りたたまれたコード",
    controlCharacter: "制御文字 bell",
    completions: "補完候補",
    diagnostics: "コード診断の一覧",
    noDiagnostics: "診断結果はありません",
    announcements: {
      match: "現在の検索結果.   const count = 1; 行番号 2.",
      replacedOne: "2 行目の検索結果を置換しました.",
      replacedAll: "検索結果 2 件を置換しました.",
      folded: "折りたたんだ行 1 から 4.",
      unfolded: "展開した行 1 から 4.",
      deleted: "選択範囲を削除しました",
    },
  },
  {
    locale: "en",
    copy: "Copy",
    searchLanguage: "Search language",
    noLanguage: "No result",
    linkAddress: "Paste link...",
    find: "Find",
    replaceField: "Replace",
    findButtons: ["next", "previous", "all"],
    findOptions: ["match case", "regexp", "by word"],
    replaceButtons: ["replace", "replace all"],
    close: "close",
    lineLabel: "Go to line: ",
    go: "go",
    unfold: "unfold",
    foldedCode: "folded code",
    controlCharacter: "Control character bell",
    completions: "Completions",
    diagnostics: "Diagnostics",
    noDiagnostics: "No diagnostics",
    announcements: {
      match: "current match.   const count = 1; on line 2.",
      replacedOne: "replaced match on line 2.",
      replacedAll: "replaced 2 matches.",
      folded: "Folded lines 1 to 4.",
      unfolded: "Unfolded lines 1 to 4.",
      deleted: "Selection deleted",
    },
  },
];

afterEach(() => vi.restoreAllMocks());

describe.each(editorTexts)("편집기 문구($locale)", (texts) => {
  test("코드 복사 단추와 언어 검색 칸을 화면 언어로 보이고, 복사와 언어 고르기가 동작한다", async () => {
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    const { container, changed } = await renderEditor(texts.locale);

    await page.getByRole("button", { name: texts.copy, exact: true }).click();
    expect(writeText).toHaveBeenCalledWith(CODE);

    const language = container.querySelector<HTMLElement>(milkdownDom.codeBlockLanguageButton)!;
    await userEvent.click(language);
    const search = page.getByPlaceholder(texts.searchLanguage, { exact: true });
    await search.fill("없는 언어");
    await expect
      .poll(() => container.querySelector(milkdownDom.languageNoResult)?.textContent)
      .toBe(texts.noLanguage);
    await search.fill("python");
    await page.getByRole("listitem").getByText("Python", { exact: true }).click();
    await expect.poll(() => changed.mock.lastCall?.[0]).toContain("```Python\n");
  });

  test("링크 주소 칸의 예시 글자를 화면 언어로 보이고, 넣은 주소를 저장한다", async () => {
    const { changed } = await renderEditor(texts.locale);
    const editor = page.getByRole("textbox", { name: "설명" });
    await editor.getByText(/끝$/).click();
    await editor.getByRole("link", { name: "문서" }).hover();
    await expect.poll(() => visible(milkdownDom.linkEditButton)).toBeTruthy();
    await userEvent.click(visible(milkdownDom.linkEditButton)!);
    await expect.poll(() => visible(milkdownDom.linkInput)).toBeTruthy();
    const input = visible(milkdownDom.linkInput)!;
    expect(input.getAttribute("placeholder")).toBe(texts.linkAddress);

    await userEvent.fill(input, "docs/b.md");
    await userEvent.click(visible(milkdownDom.linkConfirmButton)!);
    await expect.poll(() => changed.mock.lastCall?.[0]).toContain("[문서](docs/b.md) 끝");
  });

  test.each([{ readOnly: false }, { readOnly: true }])(
    "코드 블록의 검색 panel과 줄 이동 dialog를 화면 언어로 보인다(읽기 전용: $readOnly)",
    async ({ readOnly }) => {
      const { view } = await renderEditor(texts.locale, readOnly);
      await userEvent.keyboard("{ControlOrMeta>}f{/ControlOrMeta}");
      const search = await shownIn(view, codeMirrorDom.searchPanel);
      expect(fieldNames(search)).toEqual(
        readOnly ? [texts.find] : [texts.find, texts.replaceField],
      );
      expect(placeholders(search)).toEqual(fieldNames(search));
      expect(textsOf(search, "label")).toEqual(texts.findOptions);
      expect(textsOf(search, "button")).toEqual([
        ...texts.findButtons,
        ...(readOnly ? [] : texts.replaceButtons),
        "×",
      ]);
      expect(closeName(view, codeMirrorDom.searchCloseButton)).toBe(texts.close);

      view.focus();
      await userEvent.keyboard("{ControlOrMeta>}{Alt>}g{/Alt}{/ControlOrMeta}");
      const dialog = await shownIn(view, codeMirrorDom.lineDialog);
      expect(textsOf(dialog, "label")).toEqual([texts.lineLabel]);
      expect(textsOf(dialog, "button")).toEqual([texts.go, "×"]);
      expect(closeName(view, codeMirrorDom.lineDialogCloseButton)).toBe(texts.close);
    },
  );

  test("접힌 코드, 제어 문자, 자동 완성 목록, 진단 panel의 설명과 화면 읽기 이름이 화면 언어로 나온다", async () => {
    const { view } = await renderEditor(texts.locale);
    foldCode(view);
    const folded = await shownIn(view, codeMirrorDom.foldPlaceholder);
    expect(folded.dataset.tooltip).toBe(texts.unfold);
    expect(folded.getAttribute("aria-label")).toBe(texts.foldedCode);

    const end = view.state.doc.length;
    view.dispatch({
      changes: { from: end, insert: "\n\u0007\n" },
      selection: { anchor: end + 3 },
    });
    const character = await shownIn(view, codeMirrorDom.specialChar);
    expect(character.getAttribute("aria-label")).toBe(texts.controlCharacter);

    await userEvent.keyboard("whi");
    const completions = await shownIn(view, codeMirrorDom.completionList);
    expect(completions.querySelector("ul")!.getAttribute("aria-label")).toBe(texts.completions);
    await userEvent.keyboard("{Escape}");

    // 실제 키보드는 Shift와 함께 누른 글자를 대문자로 전달하므로 M으로 보냅니다.
    // m으로 보내면 macOS가 아닌 환경에서 CodeMirror가 Ctrl-m(Tab 이동 방식 전환)을 대신 실행해 진단 panel이 열리지 않습니다.
    await userEvent.keyboard("{ControlOrMeta>}{Shift>}M{/Shift}{/ControlOrMeta}");
    const diagnostics = await shownIn(view, codeMirrorDom.diagnosticsPanel);
    const list = diagnostics.querySelector("ul")!;
    expect(list.getAttribute("aria-label")).toBe(texts.diagnostics);
    expect(list.textContent).toBe(texts.noDiagnostics);
  });

  test("코드 블록에서 접기, 검색, 바꾸기, 삭제한 결과를 화면 읽기에 화면 언어로 알린다", async () => {
    const { view } = await renderEditor(texts.locale);
    const announced = recordAnnouncements(view);
    foldCode(view);
    await expect.poll(() => announced).toContain(texts.announcements.folded);
    unfoldCode(view);
    await expect.poll(() => announced).toContain(texts.announcements.unfolded);

    await userEvent.keyboard("{ControlOrMeta>}f{/ControlOrMeta}");
    await userEvent.keyboard("count{Enter}");
    await expect.poll(() => announced).toContain(texts.announcements.match);
    const [replaceOne, replaceAll] = texts.replaceButtons;
    await page.getByRole("button", { name: replaceOne, exact: true }).click();
    await expect.poll(() => announced).toContain(texts.announcements.replacedOne);
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: "count\ncount" } });
    await page.getByRole("button", { name: replaceAll, exact: true }).click();
    await expect.poll(() => announced).toContain(texts.announcements.replacedAll);

    view.dispatch({ changes: { from: 0, insert: "abc" }, selection: { anchor: 0, head: 3 } });
    view.focus();
    await userEvent.keyboard("{Backspace}");
    await expect.poll(() => announced).toContain(texts.announcements.deleted);
  });
});

/** 링크와 코드 블록이 있는 본문을 그리고, 포커스를 둔 코드 블록 편집기를 함께 돌려줍니다. */
async function renderEditor(locale: Locale, readOnly = false) {
  const changed = vi.fn<(markdown: string) => void>();
  const { container } = await render(
    <LocaleProvider locale={locale}>
      <MarkdownEditor
        openAddress={tabMarkdownUrl}
        value={BODY}
        label="설명"
        readOnly={readOnly}
        onChange={changed}
      />
    </LocaleProvider>,
  );
  // 접을 범위는 구문을 분석한 뒤에 정해지므로, 구문 강조가 그려질 때까지 기다립니다.
  // 파일의 첫 테스트는 편집기와 언어 module을 처음 불러오느라, 다른 테스트 파일과 함께 실행되면 기본 제한 시간 1초를 넘기기도 합니다.
  await expect
    .poll(() => container.querySelector(codeMirrorDom.token), { timeout: 10_000 })
    .not.toBeNull();
  const view = EditorView.findFromDOM(container.querySelector<HTMLElement>(codeMirrorDom.editor)!)!;
  view.focus();
  return { container, changed, view };
}

async function shownIn(view: EditorView, selector: string) {
  await expect.poll(() => view.dom.querySelector(selector)).not.toBeNull();
  return view.dom.querySelector<HTMLElement>(selector)!;
}

/** 알림은 200ms 뒤에 지워지므로, 나온 알림을 배열에 차례로 모읍니다. */
function recordAnnouncements(view: EditorView) {
  const announced: string[] = [];
  new MutationObserver((records) => {
    for (const { addedNodes } of records)
      for (const node of addedNodes) announced.push(node.textContent ?? "");
  }).observe(view.dom.querySelector(codeMirrorDom.announcement)!, { childList: true });
  return announced;
}

/** 화면에 보이는 첫 요소입니다. Milkdown 링크 도구는 숨겨 둔 채 미리 만들어 두므로 보이는 것만 고릅니다. */
function visible(selector: string) {
  return Array.from(document.querySelectorAll<HTMLElement>(selector)).find((element) =>
    element.checkVisibility(),
  );
}

function textsOf(parent: Element, selector: string) {
  return Array.from(parent.querySelectorAll(selector), (element) => element.textContent);
}

function fieldNames(panel: Element) {
  return Array.from(panel.querySelectorAll("input[placeholder]"), (input) =>
    input.getAttribute("aria-label"),
  );
}

function placeholders(panel: Element) {
  return Array.from(panel.querySelectorAll("input[placeholder]"), (input) =>
    input.getAttribute("placeholder"),
  );
}

function closeName(view: EditorView, selector: string) {
  return view.dom.querySelector(selector)?.getAttribute("aria-label");
}
