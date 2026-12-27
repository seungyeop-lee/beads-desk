import { extname } from "node:path";
import { htmlToken } from "@/server/infra/localFiles/htmlToken";
import {
  checkLocalFile,
  readLocalFile,
  type Unopened,
} from "@/server/infra/localFiles/readLocalFile";
import { findWorkspace } from "@/server/infra/runtime/serverRuntime";
import { isCrossSiteRequest } from "@/server/web/http/crossSiteRequest";
import { requestWorkspace } from "@/server/web/http/requestWorkspace";
import { serverMessages } from "@/server/web/locale/serverMessages";
import { LOCAL_HTML_PATH, LOCAL_HTML_SANDBOX } from "@/shared/contract/localFiles";
import { htmlFilePath, htmlFileSegments } from "./htmlFilePath";
import { IMAGE_TYPES, VIDEO_TYPES, requestedPath, videoResponse } from "./localFilesRouteApi";

const HTML = "text/html; charset=utf-8";
const TYPES: Record<string, string> = {
  ".html": HTML,
  ".htm": HTML,
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ...IMAGE_TYPES,
};

function htmlPolicy(request: Request, token: string) {
  // 'self'는 앱 API에도 이미지나 스크립트를 요청할 수 있게 합니다. proxy가 검사한 Host와 전용 경로만 허용합니다.
  const host = request.headers.get("host") ?? new URL(request.url).host;
  const resources = `http://${host}${LOCAL_HTML_PATH}/${token}/`;
  return [
    `sandbox ${LOCAL_HTML_SANDBOX}`,
    "default-src https:",
    `script-src ${resources} https: 'unsafe-inline'`,
    `style-src ${resources} https: 'unsafe-inline'`,
    `img-src ${resources} https: data: blob:`,
    `media-src ${resources} https: data: blob:`,
    "font-src https: data:",
    "object-src 'none'",
    "form-action 'none'",
  ].join("; ");
}

function respond(
  body: BodyInit | null,
  status: number,
  headers: Record<string, string> = {},
  policy = "sandbox; default-src 'none'",
) {
  return new Response(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "text/plain; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Cross-Origin-Resource-Policy": "cross-origin",
      ...headers,
      "Content-Security-Policy": policy,
    },
  });
}

type Messages = Awaited<ReturnType<typeof serverMessages>>;

function unopened(status: Unopened["status"], messages: Messages) {
  return status === 403
    ? respond(messages.localFileForbidden, 403)
    : respond(messages.localFileNotFound, 404);
}

function renderUrl(token: string, slug: string, path: string) {
  return `${LOCAL_HTML_PATH}/${[token, slug, ...htmlFileSegments(path)].map(encodeURIComponent).join("/")}`;
}

/** iframe의 로드 결과는 앱에서 읽을 수 없으므로 열기 전에 주소 또는 오류 문구를 받습니다. */
export async function handleLocalHtmlAddress(request: Request): Promise<Response> {
  const messages = await serverMessages();
  if (isCrossSiteRequest(request)) return unopened(403, messages);
  const { workspace, slug } = requestWorkspace(request);
  if (!workspace) return respond(messages.unknownWorkspace(slug), 404);
  const path = requestedPath(request);
  if (!path || TYPES[extname(path).toLowerCase()] !== HTML)
    return respond(messages.invalidRequest, 400);
  const status = await checkLocalFile(workspace.root, path);
  if (status !== 200) return unopened(status, messages);
  return respond(renderUrl(htmlToken(workspace.root), slug, path), 200);
}

export async function handleLocalHtmlRequest(
  request: Request,
  [token, slug, ...segments]: string[],
): Promise<Response> {
  const messages = await serverMessages();
  const workspace = slug && findWorkspace(slug);
  if (!token || !workspace) return unopened(403, messages);
  const current = htmlToken(workspace.root);
  const path = htmlFilePath(segments);
  if (!path) return unopened(403, messages);
  const ext = extname(path).toLowerCase();
  const type = TYPES[ext];
  if (token !== current) {
    // 격리된 문서에서 링크를 누르면 단독 탭의 새로고침도 cross-site로 표시됩니다.
    const site = request.headers.get("Sec-Fetch-Site");
    if (
      type !== HTML ||
      (site !== "same-origin" && site !== "none" && site !== "cross-site") ||
      request.headers.get("Sec-Fetch-Mode") !== "navigate" ||
      request.headers.get("Sec-Fetch-Dest") !== "document"
    )
      return unopened(403, messages);
    const status = await checkLocalFile(workspace.root, path);
    if (status !== 200) return unopened(status, messages);
    return respond(null, 302, {
      Location: renderUrl(current, workspace.slug, path) + new URL(request.url).search,
    });
  }
  const video = VIDEO_TYPES[ext];
  if (video)
    return videoResponse(
      request,
      workspace.root,
      path,
      video,
      (status) => unopened(status, messages),
      respond,
    );
  // 일반 파일은 링크로 이동했을 때만 글자로 보여 주고, 스크립트나 스타일로는 불러오지 않습니다.
  if (!type && request.headers.get("Sec-Fetch-Mode") !== "navigate") return unopened(403, messages);
  const file = await readLocalFile(workspace.root, path);
  if (file.status !== 200) return unopened(file.status, messages);
  return respond(
    file.contents,
    200,
    type ? { "Content-Type": type } : {},
    type === HTML ? htmlPolicy(request, current) : undefined,
  );
}
