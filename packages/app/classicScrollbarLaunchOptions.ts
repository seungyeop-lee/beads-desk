import { chromium } from "@playwright/test";

const DISABLE_FEATURES = "--disable-features=";

/**
 * 스크롤바가 항상 보이고 자리를 차지하도록 chromium을 띄우는 Playwright launch 옵션입니다.
 * Playwright의 기본 headless 실행은 스크롤바를 숨기고, macOS는 시스템 설정과 연결된 마우스에 따라 스크롤바를 내용 위에 겹쳐 표시합니다.
 * 컴포넌트 테스트와 e2e는 이 옵션으로 띄워, 실행하는 컴퓨터의 설정과 관계없이 스크롤바가 자리를 차지하는 브라우저와 같은 배치를 검사합니다.
 */
export async function classicScrollbarLaunchOptions() {
  // chromium은 `--disable-features`를 여러 번 받으면 마지막 값만 적용합니다. `OverlayScrollbar`만 넘기면 Playwright가 끄는 기능이 다시 켜집니다.
  // Playwright에는 이 목록을 읽는 API가 없어, 브라우저를 한 번 띄웠다 닫으며(약 0.1초) 기본 인자에서 읽습니다.
  const server = await chromium.launchServer();
  const defaultArgs = server.process().spawnargs;
  await server.close();
  const disabledByPlaywright = defaultArgs
    .filter((arg) => arg.startsWith(DISABLE_FEATURES))
    .map((arg) => arg.slice(DISABLE_FEATURES.length));
  return {
    ignoreDefaultArgs: ["--hide-scrollbars"],
    args: [DISABLE_FEATURES + [...disabledByPlaywright, "OverlayScrollbar"].join(",")],
  };
}
