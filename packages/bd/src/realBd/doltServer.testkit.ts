import { once } from "node:events";
import { writeFile } from "node:fs/promises";
import { createServer, type AddressInfo } from "node:net";
import { join } from "node:path";

export function metadataPath(workspace: string): string {
  return join(workspace, ".beads", "metadata.json");
}

/** workspace가 이 포트의 Dolt 서버를 쓰게 합니다. host와 포트를 직접 적으므로 bd가 이미 실행 중인 다른 Dolt 서버를 찾지 않습니다. */
export async function pointToServer(
  workspace: string,
  metadata: Record<string, unknown>,
  port: number,
): Promise<void> {
  await writeFile(
    metadataPath(workspace),
    JSON.stringify({
      ...metadata,
      dolt_mode: "server",
      dolt_server_host: "127.0.0.1",
      dolt_server_port: port,
      dolt_server_user: "root",
    }),
  );
  // 이 파일이 없으면 bd가 metadata.json에 적힌 포트를 읽으며 거절 문장 앞에 경고를 붙입니다.
  await writeFile(join(workspace, ".beads", "dolt-server.port"), String(port));
}

export async function freePort(): Promise<number> {
  const probe = createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address() as AddressInfo;
  probe.close();
  await once(probe, "close");
  return port;
}
