import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * 테스트와 테스트가 실행하는 bd, git, dolt에 빈 HOME을 줍니다.
 * bd는 HOME 아래의 사용자 설정에 `dolt.shared-server`가 켜져 있으면 새 workspace의 DB도 사용자의 shared server에 만듭니다.
 */
export default async function isolateHome(): Promise<() => Promise<void>> {
  const home = await mkdtemp(join(tmpdir(), "beads-desk-real-bd-home-"));
  process.env.HOME = home;
  process.env.XDG_CONFIG_HOME = join(home, ".config");
  return () => rm(home, { recursive: true, force: true, maxRetries: 5 });
}
