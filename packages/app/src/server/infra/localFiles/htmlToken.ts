import { randomUUID } from "node:crypto";
import { globalState } from "@/server/infra/globalState/globalState";

const HTML_TOKENS = Symbol.for("beads-desk.htmlTokens");

/** 주소 발급과 파일 응답이 서로 다른 route이므로 같은 서버에서 workspace별로 공유합니다. */
export function htmlToken(workspaceRoot: string): string {
  const tokens = globalState(HTML_TOKENS, () => new Map<string, string>());
  const current = tokens.get(workspaceRoot);
  if (current) return current;
  const token = randomUUID();
  tokens.set(workspaceRoot, token);
  return token;
}
