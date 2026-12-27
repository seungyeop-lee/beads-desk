import { handleLocalHtmlAddress } from "@/server/web/localFiles/localHtmlRouteApi";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return handleLocalHtmlAddress(request);
}
