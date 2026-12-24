import { humanGateReason, type IssueDetail, type IssueLink } from "@beads-desk/bd/issue";
import Link from "next/link";
import { useEffect, useId, useRef, type RefObject } from "react";
import { useIssueDetail } from "@/client/modules/issues/application/useIssueDetail";
import { openHumanGateBlockers } from "@/client/modules/issues/domain/issueRelations";
import { keepIssuePanelInView } from "../keepIssuePanelInView";
import { HumanGateReason } from "./HumanGateReason";
import { ErrorAlert } from "@/client/ui/designSystem/ErrorAlert";
import { useMessages } from "@/client/ui/locale/LocaleProvider";
import { HUMAN_DECISION_TONE } from "../issueLabels";
import { HumanGateResponse } from "./HumanGateResponse";
import { CopyIssueIdButton } from "../CopyIssueIdButton";
import type { ListedIssues } from "./listedIssues";

type Props = {
  issue: IssueDetail;
  listedIssues?: ListedIssues;
  issueHref: (issueId: string) => string;
  /** true면 상세가 열린 뒤 이 영역이 보이도록 스크롤합니다. */
  scrollIntoView?: boolean;
};

/** 열린 human gate가 막고 있는 작업 이슈에서, gate마다 사유를 보이고 응답하거나 응답 없이 닫게 합니다. */
export function HumanGatePanel({ issue, listedIssues, issueHref, scrollIntoView = false }: Props) {
  const messages = useMessages();
  const headingId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  useKeepScrolledIntoView(sectionRef, scrollIntoView);
  const gates = openHumanGateBlockers(issue, listedIssues);
  if (gates.length === 0 || issue.status === "closed") return null;
  return (
    <section
      ref={sectionRef}
      aria-labelledby={headingId}
      className="flex scroll-mt-6 flex-col gap-4 rounded-box border border-base-300 px-4 py-3"
    >
      <div className="flex flex-col gap-1">
        <h3 id={headingId} className="flex items-center gap-2 text-sm font-semibold">
          <span className={`tone-dot ${HUMAN_DECISION_TONE}`} />
          {messages.humanGate.panelTitle}
        </h3>
        <p className="text-xs text-emphasis-70">{messages.humanGate.panelBody}</p>
      </div>
      {gates.map((link) => (
        <HumanGateItem key={link.id} link={link} issueHref={issueHref} />
      ))}
    </section>
  );
}

/**
 * 영역이 스크롤 영역의 맨 위에 보이게 맞춥니다. 위에 놓인 본문은 markdown 편집기가 mount된 뒤에 내용을 불러와 늦게 길어지므로,
 * 한 번만 맞추면 영역이 다시 아래로 밀려납니다. 그래서 사용자가 화면을 움직이기 전까지는 영역을 담은 열의 크기가 바뀔 때마다 다시 맞춥니다.
 * 상세 dialog가 열리기 전에는 열의 크기가 0이라 ResizeObserver가 알리지 않으므로, 처음 맞추는 때도 dialog가 열린 뒤입니다.
 */
function useKeepScrolledIntoView(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const element = ref.current;
    const column = element?.parentElement;
    if (!enabled || !element || !column) return;
    return keepIssuePanelInView(column, () => element.scrollIntoView({ block: "start" }));
  }, [ref, enabled]);
}

function HumanGateItem({
  link,
  issueHref,
}: {
  link: IssueLink;
  issueHref: (issueId: string) => string;
}) {
  const { data: gate, error } = useIssueDetail(link.id);
  const messages = useMessages();
  const reason = gate ? humanGateReason(gate.description) : "";
  return (
    <section aria-label={link.title} className="flex flex-col gap-4 border-t border-base-300 pt-4">
      <div className="flex items-baseline gap-x-2 in-[:lang(ko)]:flex-wrap">
        <CopyIssueIdButton
          issueId={link.id}
          className="shrink-0 rounded text-xs text-emphasis-65"
        />
        <Link
          href={issueHref(link.id)}
          scroll={false}
          className="font-semibold in-[:lang(ko)]:wrap-anywhere hover:underline"
        >
          {link.title || messages.common.untitled}
        </Link>
      </div>
      {error && <ErrorAlert>{messages.issueDetail.loadFailed(error)}</ErrorAlert>}
      <HumanGateReason reason={reason} headingLevel={4} />
      <HumanGateResponse gateId={link.id} />
    </section>
  );
}
