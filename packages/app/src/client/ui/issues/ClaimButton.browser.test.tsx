import { beforeEach, expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { useIssueWrites } from "@/client/modules/issues/application/useIssueWrites";
import { koMessages as messages } from "@/client/modules/locale/domain/koMessages";
import { LocaleProvider } from "@/client/ui/locale/LocaleProvider";
import { claimIssueAction } from "@/server/web/issues/issueActions";
import { issue } from "@/shared/domain/issues/issueFixture.testkit";
import { ClaimButton } from "./ClaimButton";
import { WriteErrorAlert } from "./WriteErrorAlert";

vi.mock("@/server/web/issues/issueActions", async (importOriginal) => ({
  // 화면이 함께 쓰는 issueEdits가 이 module의 다른 Server Action도 import하므로, 원본을 그대로 둔 채 바꿉니다.
  ...(await importOriginal<object>()),
  claimIssueAction: vi.fn<typeof claimIssueAction>(),
}));

const BLOCKED_REASON =
  "cannot claim blocked issue: desk-1 is blocked by [desk-2] (use --force to override)";
const CLAIMED_REASON = "Error updating desk-1: issue already claimed by other";

beforeEach(() => {
  vi.restoreAllMocks();
  vi.mocked(claimIssueAction).mockReset();
});

/** 실제 useIssueWrites를 써서, 쓰기가 남기고 지운 오류가 그대로 alert에 나타나게 합니다. */
function ClaimFixture() {
  const writes = useIssueWrites();
  return (
    <LocaleProvider locale="ko">
      <WriteErrorAlert writes={writes} />
      <ClaimButton issue={issue("desk-1")} writes={writes} />
    </LocaleProvider>
  );
}

async function claim() {
  const screen = await render(<ClaimFixture />);
  const button = screen.getByRole("button", { name: messages.claim.label });
  await button.click();
  // 쓰기가 끝나면 button이 다시 활성화됩니다.
  await expect.element(button).toBeEnabled();
  return screen;
}

test("막힌 이슈의 가져가기를 확인 창에서 취소하면 다시 요청하지 않고 alert도 남지 않는다", async () => {
  vi.mocked(claimIssueAction).mockResolvedValue({
    ok: false,
    claimBlocked: true,
    error: BLOCKED_REASON,
  });
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);

  const screen = await claim();

  await expect
    .poll(() => confirm.mock.calls)
    .toEqual([
      [
        `닫히지 않은 선행 이슈가 있어 bd가 가져가기를 거부했습니다.\n\n${BLOCKED_REASON}\n\n그래도 가져갈까요?`,
      ],
    ]);
  await expect.poll(() => screen.getByRole("alert").query()).toBeNull();
  expect(claimIssueAction).toHaveBeenCalledOnce();
});

test("확인 창이 열린 동안 다른 사람이 가져가 강제 요청도 거부되면, 다시 묻지 않고 bd의 사유를 alert로 보인다", async () => {
  vi.mocked(claimIssueAction)
    .mockResolvedValueOnce({ ok: false, claimBlocked: true, error: BLOCKED_REASON })
    .mockResolvedValueOnce({ ok: false, error: CLAIMED_REASON });
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);

  const screen = await claim();

  await expect.element(screen.getByRole("alert").getByText(CLAIMED_REASON)).toBeVisible();
  expect(confirm).toHaveBeenCalledOnce();
  expect(vi.mocked(claimIssueAction).mock.calls.map(([, , force]) => force)).toEqual([false, true]);
});
