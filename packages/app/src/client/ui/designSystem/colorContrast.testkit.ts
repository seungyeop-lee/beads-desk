import { expect } from "vitest";

/** 계산된 CSS 색을 canvas에 칠해 0~255 sRGB 값으로 바꿉니다. 투명한 색이면 실패합니다. */
export function srgb(color: string): [number, number, number] {
  const context = document.createElement("canvas").getContext("2d")!;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b, alpha] = context.getImageData(0, 0, 1, 1).data;
  expect(alpha, `${color}는 불투명해야 합니다`).toBe(255);
  return [r!, g!, b!];
}

/** WCAG 상대 휘도입니다. */
function luminance(color: string): number {
  const [r, g, b] = srgb(color);
  const linear = (value: number) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** 두 색의 WCAG 대비율입니다. */
export function contrast(a: string, b: string): number {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lighter! + 0.05) / (darker! + 0.05);
}

/** 색을 차례로 겹쳐 칠한 결과입니다. 반투명한 색을 그 아래 바탕과 합친 색을 구할 때 씁니다. */
export function paint(...colors: string[]): string {
  return blend(colors.map((color) => ({ color, opacity: 1 })));
}

/** element 자신과 조상의 바탕색을 모두 겹쳐, element 안의 글자 뒤에 실제로 보이는 색을 돌려줍니다. */
export function backdrop(element: Element): string {
  return blend(backgroundLayers(element));
}

/** element의 글자색을 바탕 위에 겹친 색과 그 바탕의 WCAG 대비율입니다. 조상의 opacity로 흐려진 정도도 반영합니다. */
export function textContrast(element: Element): number {
  const layers = backgroundLayers(element);
  const style = getComputedStyle(element);
  const color = element instanceof SVGElement ? style.fill : style.color;
  const text = blend([...layers, { color, opacity: layers.at(-1)!.opacity }]);
  return contrast(text, blend(layers));
}

/** root 안에 보이는 글자 가운데 비활성 상태를 뺀 나머지에서, 대비가 WCAG 2.2 AA의 일반 글자 기준(4.5:1)보다 낮은 글자를 `글자 (대비)`로 모읍니다. */
export function lowContrastTexts(root: Element): string[] {
  const texts: string[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = walker.currentNode.textContent!.trim();
    const element = walker.currentNode.parentElement!;
    if (!text || element.closest(":disabled")) continue;
    if (!element.checkVisibility({ visibilityProperty: true })) continue;
    const ratio = textContrast(element);
    if (ratio < 4.5) texts.push(`${text} (${ratio.toFixed(2)})`);
  }
  return texts;
}

type Layer = { color: string; opacity: number };

/** 가장 바깥 조상부터 element까지의 바탕색과, 그 요소까지 곱해진 opacity입니다. */
function backgroundLayers(element: Element): Layer[] {
  const chain: Element[] = [];
  for (let at: Element | null = element; at; at = at.parentElement) chain.unshift(at);
  let opacity = 1;
  return chain.map((at) => {
    const style = getComputedStyle(at);
    opacity *= Number(style.opacity);
    return { color: style.backgroundColor, opacity };
  });
}

function blend(layers: Layer[]): string {
  const context = document.createElement("canvas").getContext("2d")!;
  for (const { color, opacity } of layers) {
    context.globalAlpha = opacity;
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
  }
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
  return `rgb(${r}, ${g}, ${b})`;
}
