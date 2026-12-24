/** 줄이 바뀌는 자리는 폭마다 달라, 줄바꿈을 검사하는 테스트는 이 폭(px)마다 다시 잽니다. */
export const LINE_BREAK_WIDTHS = Array.from({ length: 15 }, (_, index) => 200 + index * 13);

/** 글자마다 그려진 상자입니다. */
function characterBoxes(element: Element) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const characters: { character: string; box: DOMRect }[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    [...node.textContent!].forEach((character, index) => {
      const range = document.createRange();
      range.setStart(node, index);
      range.setEnd(node, index + 1);
      characters.push({ character, box: range.getBoundingClientRect() });
    });
  }
  return characters;
}

/** 두 줄로 나뉜 어절을 나뉜 자리에 `|`를 넣어 돌려줍니다. */
export function brokenWords(element: Element) {
  const words: string[] = [];
  let word = "";
  let previous: DOMRect | undefined;
  for (const { character, box } of characterBoxes(element)) {
    if (/\s/.test(character)) {
      words.push(word);
      word = "";
      previous = undefined;
      continue;
    }
    // hidden 요소의 글자는 그려지지 않아 크기가 없습니다.
    if (box.height === 0) continue;
    // inline code처럼 글자 크기가 다른 조각은 같은 줄에서도 위쪽 좌표가 달라, 앞 글자의 아래쪽보다 내려갔는지로 줄을 구분합니다.
    if (previous && box.top >= previous.bottom - 2) word += "|";
    word += character;
    previous = box;
  }
  return [...words, word].filter((word) => word.includes("|"));
}

/** 글자마다 그려진 위치입니다. 같은 요소를 다른 조건에서 다시 잰 값과 비교해 배치가 그대로인지 확인합니다. */
export function characterPositions(element: Element) {
  return characterBoxes(element).map(
    ({ character, box }) => `${character} ${Math.round(box.left)},${Math.round(box.top)}`,
  );
}

/** 글자가 그려진 가장 오른쪽 좌표입니다. */
export function textRight(element: Element) {
  return Math.max(...characterBoxes(element).map(({ box }) => box.right));
}
