import { useMessages } from "@/client/ui/locale/LocaleProvider";

/**
 * 이 이슈가 닫히기를 기다리는 이슈 수(대기 수)를 텍스트로 보입니다. 0이면 그리지 않습니다.
 * 한국어 화면에서는 어절 단위 줄바꿈(base.css) 때문에 앞에 붙은 제목의 마지막 어절과 한 어절로 묶이므로, inline-block으로 두어
 * 제목과 이 표시 사이에서 줄을 바꿀 수 있게 합니다.
 * 지금 화면의 행 전체가 링크라 링크를 중첩할 수 없으므로, 이 표시는 어느 화면에서도 링크로 만들지 않습니다.
 */
export function WaiterCount({ count, className = "" }: { count: number; className?: string }) {
  const messages = useMessages();
  if (count === 0) return null;
  const description = messages.issue.waitersHint(count);
  return (
    <span
      className={`shrink-0 in-[:lang(ko)]:inline-block font-mono text-xs text-emphasis-65 tabular-nums ${className}`}
      data-tooltip={description}
      aria-description={description}
    >
      {messages.issue.waiters(count)}
    </span>
  );
}
