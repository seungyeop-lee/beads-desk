/**
 * bd가 이슈 닫기를 거절한 종류입니다. 모두 force로 다시 요청하면 닫힙니다.
 * - `openChildrenOrBlockers`: 열린 하위 이슈나 닫히지 않은 선행 이슈가 있습니다.
 * - `otherAssignee`: 담당자가 다른 actor인 이슈입니다. bd 1.4.0과 1.5.1 모두 진행 중인 이슈를 거절하고, 담당자만 지정된 열린 이슈는 1.4.0만 거절합니다.
 * - `pinned`: 이슈가 pinned입니다.
 * - `other`: gate 조건처럼 따로 구분하지 않는 거절입니다.
 */
export type CloseRefusal = "openChildrenOrBlockers" | "otherAssignee" | "pinned" | "other";

// bd 1.5.1의 거절 원문입니다. pinned만 "cannot modify"로 시작하고 나머지는 모두 "cannot close"로 시작합니다.
const REFUSAL_PATTERNS: [CloseRefusal, RegExp][] = [
  // cannot modify pinned issue <id> (use --force to override)
  ["pinned", /cannot modify pinned issue/i],
  // cannot close <id>: assignee is "<담당자>", actor is "<actor>"; reclaim or use --force to override
  ["otherAssignee", /: assignee is ".*", actor is "/],
  // cannot close blocked issue: <id> is blocked by [<id> ...]
  // cannot close <id>: <n> open child issue(s); close children first or use --force to override
  ["openChildrenOrBlockers", /cannot close blocked issue|open child issue/i],
];

/** bd가 남긴 close 실패 이유가 force로 넘길 수 있는 닫기 거절이면 그 종류를, 아니면 null을 돌려줍니다. */
export function closeRefusalOf(message: string): CloseRefusal | null {
  const refusal = REFUSAL_PATTERNS.find(([, pattern]) => pattern.test(message))?.[0];
  if (refusal) return refusal;
  return /cannot close/i.test(message) ? "other" : null;
}
