import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { expect, test } from "vitest";

/** 글자에 허용하는 가장 낮은 본문색 농도(%)이며, 보조 글자의 농도(`text-emphasis-65`)입니다. */
const MIN_TEXT_PERCENT = 65;

const SRC_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");

const REMEDY = [
  `본문색 ${MIN_TEXT_PERCENT}%보다 흐린 글자는 읽기 어렵습니다. 보조 글자는 text-emphasis-65로, 그 밖의 글자는 본문색으로 바꿔 주세요.`,
  "글자가 아닌 표시라면 색을 아이콘에 직접 주세요. 기준과 예외는 packages/app/src/client/ui/AGENTS.md의 '보조 글자' 절에 있습니다.",
].join("\n");

/**
 * 이 검사가 찾지 못하는 형태:
 * - `text-warning`처럼 글자에 쓴 파스텔
 * - 여러 요소에 나뉘어 있어 합쳐야 흐려지는 색과 `opacity`
 * - 실행 중에 만든 class 이름
 * - CSS 변수나 `fill`로 정한 글자색
 * - 8자리 hex(`#1c191780`)와 쉼표로 나눠 쓴 `rgba(28, 25, 23, 0.5)`
 * - `opacity-[0.5]`, CSS의 `opacity: 60%`, 문자열로 쓴 `opacity: "0.5"`, JSX 속성으로 쓴 `opacity={0.5}`
 * - daisyUI와 Milkdown Crepe 같은 라이브러리가 정한 글자색. daisyUI의 색은 components.css에서, Crepe의 색은 markdownEditor.css에서 덮고 textContrast.browser.test.tsx가 실제 대비를 잽니다.
 */
test("본문색 65%보다 흐린 글자를 쓰지 않는다", () => {
  const files = readdirSync(SRC_DIR, { recursive: true, encoding: "utf8" })
    .filter((path) => /\.(?:tsx?|css)$/.test(path) && !/\.(?:test|testkit)\.tsx?$/.test(path))
    .map((path) => join(SRC_DIR, path));
  expect(files.length).toBeGreaterThan(200);
  const violations = files.flatMap((file) => {
    const source = readFileSync(file, "utf8");
    const found = file.endsWith(".css") ? faintDeclarations(source) : faintClasses(source);
    return found.map((violation) => `${relative(SRC_DIR, file)}:${violation}`);
  });
  expect(violations.length === 0 ? "" : [...violations, REMEDY].join("\n")).toBe("");
});

test.each([
  [`<p className="text-xs text-emphasis-60">글자</p>`, "text-emphasis-60"],
  [`<p className="hover:text-emphasis-50">글자</p>`, "hover:text-emphasis-50"],
  [`<p className="text-base-content/50">글자</p>`, "text-base-content/50"],
  [`<p className="text-ink/[0.5]">글자</p>`, "text-ink/[0.5]"],
  [`<p className="text-(--color-emphasis-40)">글자</p>`, "text-(--color-emphasis-40)"],
  [
    `<p className="text-[color-mix(in_oklab,var(--color-base-content)_40%,transparent)]">글자</p>`,
    "text-[color-mix(in_oklab,var(--color-base-content)_40%,transparent)]",
  ],
  ["<p className={`p-1 ${closed ? 'text-emphasis-50' : ''}`}>글자</p>", "text-emphasis-50"],
  [`<li className="opacity-50"><b>글자</b></li>`, "opacity-50"],
  [`<button className="text-emphasis-50"><CloseIcon /> 닫기</button>`, "text-emphasis-50"],
  [`<button className="text-emphasis-50"><CloseIcon />{label}</button>`, "text-emphasis-50"],
  [`<CopyButton className="text-emphasis-50" />`, "text-emphasis-50"],
  [`<input className="text-emphasis-50" />`, "text-emphasis-50"],
  [`<p className="not-disabled:text-emphasis-50">글자</p>`, "not-disabled:text-emphasis-50"],
  [`const variants = { screen: "py-14 text-emphasis-50" };`, "text-emphasis-50"],
  [`<XAxis tick={{ fill: "currentColor", opacity: 0.6 }} />`, "opacity: 0.6"],
  [
    `<LoadResult waiting={<p className="text-emphasis-50">{messages.activity.loading}</p>} />`,
    "text-emphasis-50",
  ],
  [`<p className={loading ? "text-emphasis-40" : ""}>글자</p>`, "text-emphasis-40"],
  [`<p className={status === "loading" ? "text-emphasis-40" : ""}>글자</p>`, "text-emphasis-40"],
])("흐린 글자를 찾는다: %s", (source, violation) => {
  expect(faintClasses(source)).toEqual([`1 ${violation}`]);
});

test.each([
  ["보조 글자 농도", `<p className="text-emphasis-65 hover:text-base-content/70">글자</p>`],
  ["줄 높이를 함께 적은 글자 크기", `<p className="text-sm/6">글자</p>`],
  ["아이콘", `<SearchIcon className="text-emphasis-40" />`],
  ["아이콘만 담은 단추", `<button className="text-emphasis-50 opacity-50"><CloseIcon /></button>`],
  ["아이콘만 담은 링크", `<Link className="text-emphasis-50" href="/"><CloseIcon /></Link>`],
  [
    "상태에 따라 아이콘을 고르는 단추",
    `<button className="text-emphasis-50">{open ? <UpIcon /> : <DownIcon />}</button>`,
  ],
  ["로딩 표시", '<span className={`loading ${muted ? "text-emphasis-40" : ""}`} />'],
  ["읽어 줄 이름을 담은 로딩 표시", `<span className="loading text-emphasis-40">{label}</span>`],
  ["글자를 담지 않는 요소", `<span className="size-2 opacity-50" />`],
  [
    "비활성 상태",
    `<button className="disabled:text-emphasis-40 disabled:opacity-50">저장</button>`,
  ],
  ["입력란의 예시 글자", `<input className="placeholder:text-emphasis-40" />`],
  [
    "마우스를 올리기 전에 감춘 단추",
    `<button className="opacity-0 hover:opacity-100">저장</button>`,
  ],
  ["주석", `// text-emphasis-50은 쓰지 않습니다.`],
])("%s는 허용한다", (_name, source) => {
  expect(faintClasses(source)).toEqual([]);
});

test("CSS에서 글자색과 opacity로 흐리게 한 글자를 줄 번호와 함께 찾는다", () => {
  expect(
    faintDeclarations(
      [
        "/* color: var(--color-emphasis-50); */",
        ".a { color: var(--color-emphasis-50); }",
        ".b { color: color-mix(in oklab, var(--color-base-content) 60%, #0000); }",
        ".c { color: rgb(28 25 23 / 0.5); }",
        ".d { @apply text-sm text-emphasis-40; }",
        ".e:not(:disabled) { opacity: 0.6; }",
      ].join("\n"),
    ),
  ).toEqual([
    "2 color: var(--color-emphasis-50)",
    "3 color: color-mix(in oklab, var(--color-base-content) 60%, #0000)",
    "4 color: rgb(28 25 23 / 0.5)",
    "5 text-emphasis-40",
    "6 opacity: 0.6",
  ]);
});

test("CSS에서 보조 글자, 글자가 아닌 색, 비활성 상태, 예시 글자, 글자 없는 장식은 허용한다", () => {
  expect(
    faintDeclarations(
      [
        ".a { color: var(--color-emphasis-65); }",
        ".b { background-color: color-mix(in oklab, var(--color-base-content) 10%, #0000); }",
        ".c:disabled { opacity: 0.6; }",
        ".d::placeholder { color: var(--color-emphasis-40); }",
        '.e::after { content: ""; opacity: 0.6; }',
        ".f { opacity: 0; }",
      ].join("\n"),
    ),
  ).toEqual([]);
});

/** 색 이름과 투명도를 함께 적은 글자색입니다. `text-sm/6`처럼 글자 크기에 줄 높이를 적은 class는 제외합니다. */
const TRANSLUCENT_TEXT =
  /^text-(?!(?:xs|sm|base|lg|\d?xl|body)\/)(?:[a-z][\w-]*|\([^)]*\)|\[[^\]]*\])\/\[?([\d.]+)(%?)\]?$/;

/** TypeScript 코드에서 흐린 글자 class와 `opacity` 값을 찾아 `줄 번호 내용`으로 모읍니다. */
function faintClasses(source: string): string[] {
  const file = ts.createSourceFile("source.tsx", source, ts.ScriptTarget.Latest, true);
  const violations: string[] = [];
  const report = (node: ts.Node, violation: string) =>
    violations.push(`${file.getLineAndCharacterOfPosition(node.getStart()).line + 1} ${violation}`);
  const visit = (node: ts.Node) => {
    if (ts.isJsxAttribute(node) && isMark(node.parent.parent, node)) return;
    if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node))
      for (const name of node.text.split(/\s+/)) if (isFaintClass(name)) report(node, name);
    if (
      ts.isPropertyAssignment(node) &&
      /^(?:opacity|fillOpacity)$/.test(node.name.getText()) &&
      ts.isNumericLiteral(node.initializer) &&
      isTranslucent(Number(node.initializer.text))
    )
      report(node, node.getText());
    ts.forEachChild(node, visit);
  };
  visit(file);
  return violations;
}

/** 아이콘, 로딩 표시, 글자를 담지 않는 요소처럼 흐려도 되는 표시에 붙인 속성인지 확인합니다. */
function isMark(element: ts.JsxOpeningLikeElement, attribute: ts.JsxAttribute): boolean {
  if (attribute.name.getText() === "className" && fixedClasses(attribute).includes("loading"))
    return true;
  return holdsNoText(ts.isJsxOpeningElement(element) ? element.parent : element);
}

/** 조건과 상관없이 항상 붙는 class입니다. `${}` 안의 변수 이름이나 비교하는 문자열은 class가 아니므로 읽지 않습니다. */
function fixedClasses({ initializer }: ts.JsxAttribute): string[] {
  const value =
    initializer && ts.isJsxExpression(initializer) ? initializer.expression : initializer;
  if (!value) return [];
  if (ts.isStringLiteralLike(value)) return value.text.split(/\s+/);
  if (!ts.isTemplateExpression(value)) return [];
  const literals = [value.head, ...value.templateSpans.map((span) => span.literal)];
  return literals.flatMap((literal) => literal.text.split(/\s+/));
}

function holdsNoText(node: ts.Node): boolean {
  if (ts.isJsxText(node)) return node.text.trim() === "";
  if (ts.isJsxExpression(node)) return !node.expression || holdsNoText(node.expression);
  if (ts.isParenthesizedExpression(node)) return holdsNoText(node.expression);
  if (ts.isConditionalExpression(node))
    return holdsNoText(node.whenTrue) && holdsNoText(node.whenFalse);
  if (!ts.isJsxElement(node) && !ts.isJsxSelfClosingElement(node)) return false;
  const tag = (ts.isJsxElement(node) ? node.openingElement : node).tagName.getText();
  if (tag.endsWith("Icon")) return true;
  // Link는 자식만 그립니다. 다른 component는 안에서 글자를 그릴 수 있고, 입력란은 자식 없이도 글자를 보입니다.
  if (/^(?!Link$)[A-Z]|^(?:input|textarea|select)$/.test(tag)) return false;
  return ts.isJsxSelfClosingElement(node) || node.children.every(holdsNoText);
}

function isFaintClass(name: string): boolean {
  const parts = name.match(/(?:\[[^\]]*\]|\([^)]*\)|[^[\]():])+/g) ?? [name];
  const utility = parts.at(-1)!.replace(/^!|!$/g, "");
  if (parts.slice(0, -1).some((variant) => /^(?!not-).*(?:disabled|placeholder)/.test(variant)))
    return false;
  const opacity = /^opacity-(\d+)$/.exec(utility);
  if (opacity) return isTranslucent(Number(opacity[1]) / 100);
  const translucent = TRANSLUCENT_TEXT.exec(utility);
  if (translucent) {
    const [, amount, unit] = translucent;
    const isFraction = utility.includes("/[") && unit === "";
    return Number(amount) * (isFraction ? 100 : 1) < MIN_TEXT_PERCENT;
  }
  if (utility.startsWith("text-emphasis-")) return isFaintColor(`--color-${utility.slice(5)}`);
  return /^(?:text-[[(]|\[color:)/.test(utility) && isFaintColor(utility.replaceAll("_", " "));
}

/** CSS 색 값이 본문색을 65%보다 옅게 쓰는지 확인합니다. */
function isFaintColor(value: string): boolean {
  const percents = [
    /--color-emphasis-(\d+)/.exec(value)?.[1],
    /color-mix\([^;]*?\s([\d.]+)%\s*,\s*(?:transparent|#0000)\s*\)/.exec(value)?.[1],
    /\/\s*([\d.]+)%\s*\)/.exec(value)?.[1],
  ].map(Number);
  const alpha = Number(/\/\s*(0?\.\d+)\s*\)/.exec(value)?.[1]);
  return [...percents, alpha * 100].some((percent) => percent < MIN_TEXT_PERCENT);
}

/** 0은 요소를 감추는 값이라 흐린 글자로 보지 않습니다. */
function isTranslucent(opacity: number): boolean {
  return opacity > 0 && opacity < 1;
}

/** CSS에서 흐린 글자색, `opacity`, `@apply` class를 찾아 `줄 번호 내용`으로 모읍니다. */
function faintDeclarations(source: string): string[] {
  const css = source.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "));
  const declarations = css.matchAll(
    /(?<![\w-])(color|-webkit-text-fill-color|opacity)\s*:\s*([^;}]+)|@apply\s+([^;}]+)/g,
  );
  return [...declarations].flatMap(({ 0: text, 1: property, 2: value, 3: applied, index }) => {
    const { selector, body } = enclosingRule(css, index);
    const isExempt =
      /disabled|placeholder/.test(selector.replace(/:not\([^)]*\)/g, "")) ||
      /content:\s*""/.test(body);
    if (isExempt) return [];
    const line = css.slice(0, index).split("\n").length;
    if (applied !== undefined)
      return applied
        .split(/\s+/)
        .filter(isFaintClass)
        .map((name) => `${line} ${name}`);
    const isFaint = property === "opacity" ? isTranslucent(Number(value)) : isFaintColor(value!);
    return isFaint ? [`${line} ${text.trim()}`] : [];
  });
}

/** `index`에 있는 선언을 감싼 가장 안쪽 규칙의 selector와 본문입니다. */
function enclosingRule(css: string, index: number): { selector: string; body: string } {
  let depth = 0;
  let open = index;
  while (open > 0) {
    open -= 1;
    if (css[open] === "}") depth += 1;
    else if (css[open] === "{" && depth-- === 0) break;
  }
  const selector = /[^{};]*$/.exec(css.slice(0, open))![0];
  return { selector, body: css.slice(open, css.indexOf("}", index)) };
}
