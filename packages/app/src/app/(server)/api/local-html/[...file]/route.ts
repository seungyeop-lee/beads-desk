import { handleLocalHtmlRequest } from "@/server/web/localFiles/localHtmlRouteApi";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: RouteContext<"/api/local-html/[...file]">) {
  return handleLocalHtmlRequest(request, (await context.params).file);
}
