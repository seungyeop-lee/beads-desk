import { afterEach, expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { tabMarkdownUrl } from "@/client/modules/markdown/application/markdownAddress";
import { LocaleProvider } from "@/client/ui/locale/LocaleProvider";
import { peleDom } from "../designSystem/peleDom.testkit";
import { MarkdownEditor } from "./MarkdownEditor";

const FLOWCHART = `flowchart TD
  cleanupRequest(("정리 요청")) --> databaseCheck{"프로젝트 DB 조회 성공"}:::changed
  databaseCheck -->|"성공"| inspectTasks["작업과 후보 조회"]
  databaseCheck -->|"실패"| stopCleanup(("중단 및 처리 범위 보고")):::changed
  inspectTasks -->|"파일 후보 선택 필요"| candidateFile["후보 요약과 파일 링크로 선택"]:::changed
  inspectTasks -->|"경로 직접 지정 또는 DB만 선택"| finalPlan["최종 계획을 명시적으로 확인"]:::changed
  candidateFile --> finalPlan
  finalPlan -->|"사용자 확인"| executionCheck{"실행 직전 DB와 선택 항목 재검사"}:::changed
  executionCheck -->|"DB 오류"| stopCleanup
  executionCheck -->|"통과"| executeCleanup["통과한 작업 실행"]
  executeCleanup --> recordCleanup{"필요한 댓글 기록"}:::changed
  recordCleanup -->|"실패"| stopCleanup
  recordCleanup -->|"성공 또는 기록 불필요"| reportCleanup(("결과 보고"))
  classDef changed fill:#fed7aa,stroke:#c2410c,color:#374151`;

const BRANCHES = "flowchart TD\n  A --> B\n  A --> C";

function renderDiagrams(...sources: string[]) {
  const value = sources.map((source) => `\`\`\`mermaid\n${source}\n\`\`\``).join("\n\n");
  return render(
    <LocaleProvider locale="ko">
      <MarkdownEditor openAddress={tabMarkdownUrl} readOnly value={value} />
    </LocaleProvider>,
  );
}

afterEach(() => document.documentElement.removeAttribute("data-theme"));

test("flowchart 기본 노드에 파랑 바탕을 적용하고 classDef로 지정한 색은 따른다", async () => {
  document.documentElement.dataset.theme = "desk";
  const screen = await renderDiagrams(FLOWCHART);
  const defaultNode = screen.getByText("작업과 후보 조회", { exact: true });
  await expect.element(defaultNode).toBeVisible();
  const shape = screen.container.querySelector(peleDom.flowchartNodeShape("inspectTasks"))!;
  const changed = screen.container.querySelector(peleDom.flowchartNodeShape("databaseCheck"))!;
  const label = screen.container.querySelector(peleDom.flowchartNodeLabel("databaseCheck"))!;

  expect(getComputedStyle(shape).fill).not.toBe("rgb(255, 253, 249)");
  expect(getComputedStyle(shape).fill).not.toBe(getComputedStyle(changed).fill);
  expect(getComputedStyle(changed).fill).toBe("rgb(254, 215, 170)");
  expect(getComputedStyle(changed).stroke).toBe("rgb(194, 65, 12)");
  expect(getComputedStyle(label).fill).toBe("rgb(55, 65, 81)");
});

test("테마를 바꾸면 이미 그린 flowchart 기본 노드의 바탕색이 바뀐다", async () => {
  document.documentElement.dataset.theme = "desk";
  const screen = await renderDiagrams(FLOWCHART);
  await expect.element(screen.getByText("작업과 후보 조회", { exact: true })).toBeVisible();
  const shape = screen.container.querySelector(peleDom.flowchartNodeShape("inspectTasks"))!;
  const lightFill = getComputedStyle(shape).fill;

  document.documentElement.dataset.theme = "desk-dark";
  await expect.poll(() => getComputedStyle(shape).fill).not.toBe(lightFill);
  expect(shape.isConnected).toBe(true);
});

test("sequenceDiagram 참여자 상자는 각 테마의 기존 표면 색을 따른다", async () => {
  document.documentElement.dataset.theme = "desk";
  const screen = await renderDiagrams("sequenceDiagram\n  participant A as 참여자\n  A->>B: 확인");
  await expect.element(screen.getByText("확인", { exact: true })).toBeVisible();
  const participant = screen.container.querySelector(peleDom.sequenceParticipant)!;
  const fill = () => getComputedStyle(participant).fill;
  expect(fill()).toBe("rgb(255, 253, 249)");

  document.documentElement.dataset.theme = "desk-dark";
  expect(fill()).toBe("rgb(31, 29, 27)");

  const diagram = participant.closest<SVGSVGElement>(peleDom.diagram)!;
  diagram.style.setProperty("--pele-surface", "#123456");
  expect(fill()).toBe("rgb(18, 52, 86)");
});

test.each([
  ["frontmatter", "---\nconfig:\n  flowchart:\n    curve: basis\n---"],
  ["init 지시어", '%%{init: {"flowchart":{"curve":"basis"}}}%%'],
])("%s로 곡선을 지정한 간선은 그 설정을 따르고 기본 간선은 직각으로 꺾인다", async (_, config) => {
  const screen = await renderDiagrams(BRANCHES, `${config}\n${BRANCHES}`);
  await expect
    .poll(() => screen.container.querySelectorAll(peleDom.flowchartEdgePath))
    .toHaveLength(4);
  const [stepped, , curved] = screen.container.querySelectorAll(peleDom.flowchartEdgePath);
  expect(stepped!.getAttribute("d")).toMatch(/Q/);
  expect(stepped!.getAttribute("d")).not.toMatch(/C/);
  expect(curved!.getAttribute("d")).toMatch(/C/);
});
