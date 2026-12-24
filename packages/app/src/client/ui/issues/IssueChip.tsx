import type { HTMLAttributes } from "react";
import { useMessages } from "@/client/ui/locale/LocaleProvider";
import { nameTone, priorityLabel, priorityTone, statusLabel, statusTone } from "./issueLabels";

type IssueChipProps = HTMLAttributes<HTMLSpanElement> & {
  /** 칩의 색입니다. 주지 않으면 색 없이 보입니다. */
  tone?: string;
  size?: "sm" | "md";
  /** 놓인 자리보다 긴 글자를 칩 안에서 줄을 바꿔 모두 보입니다. */
  wrap?: boolean;
};

/** 이슈의 상태, 우선순위, 라벨을 보이는 칩의 공통 모양입니다. 규격이 한 곳에서 유지되므로 화면마다 어긋나지 않습니다. */
export function IssueChip({
  tone = "",
  size = "sm",
  wrap = false,
  className = "",
  children,
  ...rest
}: IssueChipProps) {
  const smallSize = `${wrap ? "min-h-5" : "h-5"} px-2 text-[11px]`;
  return (
    <span
      className={`chip ${wrap ? "chip-wrap" : ""} ${size === "sm" ? smallSize : ""} ${tone} ${className}`}
      {...rest}
    >
      {children}
    </span>
  );
}

/** 우선순위를 P{번호} {이름}으로 보입니다. */
export function PriorityChip({ priority }: { priority: number }) {
  const messages = useMessages();
  return (
    <IssueChip tone={priorityTone(priority)}>
      P{priority} {priorityLabel(messages, priority)}
    </IssueChip>
  );
}

/** 상태를 보입니다. 목록에 없는 상태는 원래 이름 그대로 보입니다. */
export function StatusChip({
  status,
  size,
  className,
}: {
  status: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const messages = useMessages();
  return (
    <IssueChip tone={statusTone(status)} size={size} className={className}>
      {statusLabel(messages, status)}
    </IssueChip>
  );
}

/** 라벨을 보입니다. 같은 라벨은 어디서나 같은 색으로 보입니다. */
export function LabelChip({
  label,
  wrap,
  className,
}: {
  label: string;
  wrap?: boolean;
  className?: string;
}) {
  return (
    <IssueChip tone={nameTone(label)} wrap={wrap} className={className}>
      {label}
    </IssueChip>
  );
}
