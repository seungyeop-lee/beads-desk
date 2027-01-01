import type { Issue } from "@beads-desk/bd/issue";
import { useId } from "react";
import { issueEdits } from "@/client/modules/issues/application/issueEdits";
import type { IssueWrites } from "@/client/modules/issues/application/useIssueWrites";
import { canClaim } from "@/client/modules/issues/domain/issueClaim";
import { useMessages } from "@/client/ui/locale/LocaleProvider";

/**
 * 가져갈 수 없는 이슈에는 그리지 않습니다. 닫히지 않은 선행 이슈 때문에 bd가 거부하면 강제로 가져갈지 묻고,
 * 그 밖의 이유로 거부하면 그 사유가 writes.error에 남습니다.
 */
export function ClaimButton({
  issue,
  writes,
}: {
  issue: Pick<Issue, "id" | "status" | "issueType">;
  writes: IssueWrites;
}) {
  const messages = useMessages();
  const descriptionId = useId();
  if (!canClaim(issue)) return null;
  return (
    <button
      type="button"
      className="btn btn-xs shrink-0"
      data-tooltip={messages.claim.hint}
      aria-describedby={descriptionId}
      disabled={writes.pending}
      onClick={() =>
        void issueEdits(writes, issue.id).claim((reason) =>
          window.confirm(messages.claim.confirmForce(reason)),
        )
      }
    >
      {messages.claim.label}
      <span id={descriptionId} hidden>
        {messages.claim.hint}
      </span>
    </button>
  );
}
