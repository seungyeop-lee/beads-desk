import { expect, test } from "vitest";
import { closeRefusalOf } from "./closeRefusal";

// bd 1.4.0이 close를 거절하며 stderr에 남기는 원문입니다. 거부 사유 줄 뒤에 JSON 실패 요약 줄이 붙습니다.
function stderrOf(reason: string): string {
  const summary = {
    error: "1 of 1 issues failed to close",
    failed: [{ id: "demo-1", error: reason }],
  };
  return `${reason}\n${JSON.stringify(summary)}\n`;
}

test("다른 actor가 맡은 이슈라서 거절하면 담당자 거절로 판정한다", () => {
  const reason =
    'cannot close demo-1: assignee is "other-agent", actor is "alice"; reclaim or use --force to override';

  expect(closeRefusalOf(stderrOf(reason))).toBe("otherAssignee");
});

test("닫히지 않은 선행 이슈나 열린 하위 이슈 때문에 거절하면 같은 종류로 판정한다", () => {
  const blocked =
    "cannot close blocked issue: demo-1 is blocked by [demo-2] (use --force to override)";
  const children =
    "cannot close demo-1: 1 open child issue(s); close children first or use --force to override";

  expect(closeRefusalOf(stderrOf(blocked))).toBe("openChildrenOrBlockers");
  expect(closeRefusalOf(stderrOf(children))).toBe("openChildrenOrBlockers");
});

test("gate 조건처럼 따로 구분하지 않는 닫기 거절은 그 밖의 거절로 판정한다", () => {
  const reason =
    "cannot close demo-1: gate condition not satisfied: demo-9 is not closed (use --force to override)";

  expect(closeRefusalOf(stderrOf(reason))).toBe("other");
});

test("pinned 이슈라서 거절하면 pinned 거절로 판정한다", () => {
  const reason = "cannot modify pinned issue demo-1 (use --force to override)";

  expect(closeRefusalOf(reason)).toBe("pinned");
  expect(closeRefusalOf(stderrOf(reason))).toBe("pinned");
});

test("닫기 거절이 아닌 실패는 판정하지 않는다", () => {
  expect(closeRefusalOf("cannot modify issue demo-1")).toBeNull();
  expect(closeRefusalOf("Error: issue demo-1 not found")).toBeNull();
});
