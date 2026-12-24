import { IssueDataTable } from "./IssueDataTable";
import { toggled } from "@/shared/domain/sets";
import type { Issue } from "@beads-desk/bd/issue";
import Link from "next/link";
import { memo, useMemo, useState, type ReactNode } from "react";
import type { ChildProgress } from "@/client/modules/epics/domain/epicsView";
import type { GateTitles } from "@/client/modules/gates/domain/humanGateBlockers";
import { issueEdits } from "@/client/modules/issues/application/issueEdits";
import type { IssueWrites } from "@/client/modules/issues/application/useIssueWrites";
import { visibleLabels } from "@/client/modules/issues/domain/issueLabelFilter";
import {
  visibleTreeRows,
  type IssueTextHits,
  type IssueTreeRow,
} from "@/client/modules/issues/domain/issueListView";
import { BlockerLine } from "./BlockerLine";
import type { IssueHref } from "./IssueDetailRoute";
import { HumanDecisionChip } from "./HumanDecisionChip";
import { LabelChip } from "./IssueChip";
import { CopyIssueIdButton } from "./CopyIssueIdButton";
import { EpicMembershipLink } from "./EpicMembershipLink";
import { EpicProgress } from "./EpicProgress";
import { DeferralLine } from "./DeferralLine";
import { SearchHitLines } from "./SearchHitLines";
import { statusPrompts } from "./fields/statusPrompts";
import { PrioritySelect } from "./fields/PrioritySelect";
import { StatusSelect } from "./fields/StatusSelect";
import type { IssueTextHit } from "@/shared/contract/issueList";
import { EmptyState } from "@/client/ui/designSystem/EmptyState";
import { ChevronRightIcon } from "@/client/ui/designSystem/icons";
import { useMessages } from "@/client/ui/locale/LocaleProvider";
import { IssueTypeTag } from "./IssueTypeTag";
import { WaiterCount } from "./WaiterCount";
import type { EpicAncestors } from "@/shared/domain/issues/epicMembership";

type Props = (
  | { issues: Issue[]; tree?: never; initiallyExpanded?: never }
  | {
      issues?: never;
      /** 주면 하위 행을 상위 행 아래에 들여 쓰고, 하위가 있는 행마다 접고 펼 수 있게 합니다. initiallyExpanded가 없으면 처음에는 모두 접혀 있습니다. */
      tree: readonly IssueTreeRow[];
      /** 처음 그릴 때 펼쳐 둘 행의 이슈 id입니다. 표를 그린 뒤에 바꾼 값은 반영되지 않으므로, 다시 반영하려면 key를 바꿔 표를 새로 그립니다. */
      initiallyExpanded?: ReadonlySet<string>;
    }
) & {
  issueHref: IssueHref;
  writes: IssueWrites;
  /** 없으면 필터에 맞는 이슈가 없다고 안내합니다. */
  emptyMessage?: string;
  /** 막고 있는 이슈의 제목을 찾을 목록입니다. 없으면 표의 이슈에서 찾습니다. */
  titleSource?: Issue[];
  /** 열린 gate의 id마다 제목과 human gate인지입니다. bd list가 gate를 돌려주지 않아 따로 받습니다. */
  gateTitles: GateTitles;
  /** 이슈 id마다 대기 수입니다. 없으면 대기 수를 보이지 않습니다. */
  waiters?: ReadonlyMap<string, number>;
  /** 주면 맨 뒤에 이슈 id마다 닫으면 바로 풀리는 이슈 수(병목 후보의 unblocks) 열을 더합니다. */
  unblocks?: ReadonlyMap<string, number> | undefined;
  /** 묶음마다 표를 나눠 보일 때, 첫 표가 아니면 열 이름을 감춥니다. 열 너비는 그대로 맞춥니다. */
  hideHeader?: boolean;
  /** 주면 유형이 epic인 행의 의존 칸에 의존 수 대신, 이 주소로 그 에픽의 순서 보기를 여는 링크를 보입니다. */
  epicOrderHref?: (epicId: string) => string;
  /** 주면 유형이 epic인 행의 제목 옆에 하위 행 수 대신 이 진행도를 막대와 `닫힌 수/전체 수 · %`로 보입니다. 없는 에픽은 하위 이슈가 없는 것으로 봅니다. */
  epicProgress?: ReadonlyMap<string, ChildProgress>;
  /** 주면 본문 필드나 댓글에서 검색어가 맞은 행의 제목 아래에 맞은 곳과 발췌를 보입니다. */
  searchHits?: IssueTextHits;
  /** searchHits를 찾은 검색어입니다. 발췌 안에서 이 검색어와 맞는 부분을 강조합니다. */
  searchTerm?: string | undefined;
  /** 주면 제목 아래에 가장 가까운 상위 epic의 상세 링크를 보입니다. */
  epicAncestors?: EpicAncestors | undefined;
};

/** ID를 누르면 전체 ID를 복사하고, 제목을 누르면 상세를 엽니다. 상태와 우선순위는 표에서 바로 고치고, 라벨과 담당자는 상세에서만 고칩니다. */
export const IssueTable = memo(function IssueTable({
  issues,
  tree,
  initiallyExpanded,
  issueHref,
  writes,
  emptyMessage,
  titleSource,
  gateTitles,
  waiters,
  unblocks,
  hideHeader,
  epicOrderHref,
  epicProgress,
  searchHits,
  searchTerm,
  epicAncestors,
}: Props) {
  const messages = useMessages();
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(initiallyExpanded ?? new Set());
  const rows = useMemo(
    () => tree ?? issues.map((issue) => ({ issue, depth: 0, childCount: 0 })),
    [tree, issues],
  );
  const titles = useMemo(
    () =>
      new Map(
        (titleSource ?? rows.map((row) => row.issue)).map((issue) => [issue.id, issue.title]),
      ),
    [titleSource, rows],
  );
  if (rows.length === 0) {
    return <EmptyState message={emptyMessage ?? messages.issueTable.empty} />;
  }
  return (
    <IssueDataTable variant="issues" epicOrder={!!epicOrderHref} unblocks={!!unblocks}>
      <thead className={hideHeader ? "invisible [&_th]:py-0 [&_th]:leading-[0]" : undefined}>
        <tr>
          <th className="w-(--id-column)">ID</th>
          <th className="w-26 @max-[34rem]:hidden">{messages.issue.type}</th>
          <th>{messages.issue.title}</th>
          <th className="w-(--status-column)">{messages.issue.status}</th>
          <th className="w-(--priority-column)">{messages.issue.priority}</th>
          <th className="w-(--labels-column)">{messages.issue.labels}</th>
          <th className="w-(--dependency-column) text-right">{messages.issue.dependencyCount}</th>
          {unblocks && (
            <th
              className="w-(--unblocks-column) text-right"
              data-tooltip={messages.focus.bottlenecks.unblocksHint}
              aria-description={messages.focus.bottlenecks.unblocksHint}
            >
              {messages.issueTable.unblocks}
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {(tree ? visibleTreeRows(rows, expanded) : rows).map((row) => (
          <IssueRow
            key={row.issue.id}
            issue={row.issue}
            outline={
              tree && {
                depth: row.depth,
                childCount: row.childCount,
                expanded: expanded.has(row.issue.id),
                onToggle: () => {
                  setExpanded(toggled(expanded, row.issue.id));
                },
              }
            }
            issueHref={issueHref}
            titleOf={(id) => titles.get(id)}
            gateTitles={gateTitles}
            waiters={waiters?.get(row.issue.id) ?? 0}
            unblocks={unblocks && (unblocks.get(row.issue.id) ?? 0)}
            writes={writes}
            epicOrderHref={epicOrderHref}
            epicProgress={epicProgress}
            searchHits={searchHits?.get(row.issue.id)}
            searchTerm={searchTerm}
            ancestorEpic={epicAncestors?.[row.issue.id]}
          />
        ))}
      </tbody>
    </IssueDataTable>
  );
});

const NO_CHILDREN: ChildProgress = { closed: 0, inProgress: 0, total: 0 };

/** tree로 그릴 때 제목 칸의 들여쓰기와 접기 버튼을 정합니다. */
type RowOutline = {
  depth: number;
  childCount: number;
  expanded: boolean;
  onToggle: () => void;
};

type RowProps = {
  issue: Issue;
  outline?: RowOutline | undefined;
  issueHref: IssueHref;
  /** 막고 있는 이슈의 제목을 표에서 찾습니다. */
  titleOf: (issueId: string) => string | undefined;
  gateTitles: GateTitles;
  waiters: number;
  /** undefined이면 닫으면 바로 풀리는 수 열을 그리지 않습니다. */
  unblocks: number | undefined;
  writes: IssueWrites;
  epicOrderHref: ((epicId: string) => string) | undefined;
  epicProgress: ReadonlyMap<string, ChildProgress> | undefined;
  searchHits: readonly IssueTextHit[] | undefined;
  searchTerm: string | undefined;
  ancestorEpic: Pick<Issue, "id" | "title"> | undefined;
};

function IssueRow({
  issue,
  outline,
  issueHref,
  titleOf,
  gateTitles,
  waiters,
  unblocks,
  writes,
  epicOrderHref,
  epicProgress,
  searchHits,
  searchTerm,
  ancestorEpic,
}: RowProps) {
  const { update, changeStatus } = issueEdits(writes, issue.id);
  const href = issueHref(issue.id);
  const messages = useMessages();
  const dependencyDescription =
    epicOrderHref && issue.issueType === "epic"
      ? undefined
      : messages.issueTable.dependencyCounts(issue.dependencyCount, issue.dependentCount);
  const unblocksDescription =
    unblocks === undefined ? undefined : messages.focus.bottlenecks.unblocks(unblocks);
  return (
    <tr className="group hover:bg-base-200/60">
      <td>
        <CopyIssueIdButton issueId={issue.id} short className="rounded text-xs text-emphasis-65" />
      </td>
      <td className="text-sm @max-[34rem]:hidden">
        <IssueTypeTag issueType={issue.issueType} />
      </td>
      <td>
        <TitleOutline issueId={issue.id} outline={outline}>
          <span className="mr-2 text-sm @min-[34rem]:hidden">
            <IssueTypeTag issueType={issue.issueType} />
          </span>
          <Link
            className="font-medium wrap-anywhere decoration-base-content/30 underline-offset-4 hover:underline"
            href={href}
            scroll={false}
          >
            {issue.title || messages.common.untitled}
          </Link>
          <HumanDecisionChip issue={issue} className="ml-2" />
          <WaiterCount count={waiters} className="ml-2" />
          {epicProgress && issue.issueType === "epic" ? (
            <span className="ml-2 inline-flex items-center gap-1.5 align-middle">
              <EpicProgress
                epicId={issue.id}
                {...(epicProgress.get(issue.id) ?? NO_CHILDREN)}
                barClassName="w-16"
              />
            </span>
          ) : (
            outline &&
            outline.childCount > 0 && (
              <span className="ml-2 in-[:lang(ko)]:inline-block font-mono text-xs text-emphasis-65 tabular-nums">
                {messages.issueTable.childCount(outline.childCount)}
              </span>
            )
          )}
          <span className="mt-1 flex min-w-0 flex-col gap-1 empty:hidden">
            {ancestorEpic && (
              <EpicMembershipLink href={issueHref(ancestorEpic.id)} title={ancestorEpic.title} />
            )}
            {issue.blockedBy && (
              <BlockerLine
                issueId={issue.id}
                blockedBy={issue.blockedBy}
                titleOf={titleOf}
                gateTitles={gateTitles}
                issueHref={issueHref}
              />
            )}
            <DeferralLine issue={issue} />
            <SearchHitLines hits={searchHits} term={searchTerm ?? ""} />
          </span>
        </TitleOutline>
      </td>
      <td>
        <StatusSelect
          aria-label={messages.issueTable.statusOf(issue.id)}
          value={issue.status}
          issueType={issue.issueType}
          onChange={(status) => changeStatus(status, statusPrompts)}
        />
      </td>
      <td>
        <PrioritySelect
          aria-label={messages.issueTable.priorityOf(issue.id)}
          value={issue.priority}
          onChange={(priority) => update({ priority })}
        />
      </td>
      <LabelCell labels={issue.labels} />
      {epicOrderHref && issue.issueType === "epic" ? (
        <td className="text-right">
          <Link
            className="btn btn-ghost btn-xs rounded-full whitespace-nowrap"
            href={epicOrderHref(issue.id)}
          >
            {messages.graph.epicOrder}
          </Link>
        </td>
      ) : (
        <td
          className={`text-right font-mono text-xs tabular-nums ${issue.dependencyCount + issue.dependentCount === 0 ? "text-emphasis-65" : ""}`}
          data-tooltip={dependencyDescription}
          aria-description={dependencyDescription}
        >
          {issue.dependencyCount} / {issue.dependentCount}
        </td>
      )}
      {unblocks !== undefined && (
        <td
          className={`text-right font-mono text-xs tabular-nums ${unblocks === 0 ? "text-emphasis-65" : ""}`}
          data-tooltip={unblocksDescription}
          aria-description={unblocksDescription}
        >
          {unblocks}
        </td>
      )}
    </tr>
  );
}

/**
 * 첫 라벨만 칩으로 보이고 나머지는 +N으로 줄이며, 칸에 마우스를 올리면 모든 라벨 이름을 보입니다.
 */
function LabelCell({ labels }: { labels: readonly string[] }) {
  const messages = useMessages();
  const shown = visibleLabels(labels);
  const [first] = shown;
  if (first === undefined) {
    return (
      <td>
        <span className="text-sm text-emphasis-65">{messages.common.none}</span>
      </td>
    );
  }
  const description = shown.join(", ");
  return (
    <td data-tooltip={description} aria-description={description}>
      <div className="flex items-center gap-1">
        {/* 칩은 기본으로 줄어들지 않으므로, 긴 라벨 이름이 +N을 칸 밖으로 밀지 않게 칩만 줄여 말줄임으로 보입니다. */}
        <LabelChip label={first} className="block min-w-0 shrink truncate leading-5" />
        {shown.length > 1 && (
          <span className="shrink-0 text-xs text-emphasis-65 tabular-nums">
            +{shown.length - 1}
          </span>
        )}
      </div>
    </td>
  );
}

/**
 * 하위 행은 상위 행의 접기 버튼 아래에서 짧게 꺾인 선을 그어 상위 행에 잇습니다.
 * 깊이마다 접기 버튼과 같은 폭의 칸을 하나씩 두고, 하위가 없는 행은 버튼 자리에 점을 찍어 같은 깊이의 제목이 한 줄에 맞춰집니다.
 */
function TitleOutline({
  issueId,
  outline,
  children,
}: {
  issueId: string;
  outline: RowOutline | undefined;
  children: ReactNode;
}) {
  const messages = useMessages();
  if (!outline) return children;
  return (
    <div className="flex items-start gap-1">
      {Array.from({ length: Math.max(outline.depth - 1, 0) }, (_, level) => (
        <span key={level} className="w-6 shrink-0" aria-hidden="true" />
      ))}
      {outline.depth > 0 && (
        <span
          className="-mt-2 ml-3 h-[1.0625rem] w-3 shrink-0 rounded-bl border-b border-l border-base-content/15"
          aria-hidden="true"
        />
      )}
      {outline.childCount > 0 ? (
        <button
          type="button"
          className="btn btn-ghost btn-xs btn-square -my-0.5 shrink-0 text-emphasis-50"
          aria-expanded={outline.expanded}
          aria-label={messages.issueTable.toggleChildren(issueId, outline.expanded)}
          onClick={outline.onToggle}
        >
          <ChevronRightIcon
            width={14}
            height={14}
            className={`transition-transform ${outline.expanded ? "rotate-90" : ""}`}
          />
        </button>
      ) : (
        <span className="-ml-1 flex w-7 shrink-0 justify-center pl-1" aria-hidden="true">
          {outline.depth > 0 && (
            <span className="mt-[7px] size-1.5 rounded-full bg-base-content/30" />
          )}
        </span>
      )}
      <div className="min-w-0">{children}</div>
    </div>
  );
}
