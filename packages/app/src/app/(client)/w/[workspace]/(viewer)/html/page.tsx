import type { Metadata } from "next";
import { Suspense } from "react";
import { LocalHtmlScreen } from "@/client/ui/screens/localHtml/LocalHtmlScreen";
import { ViewerHeader } from "@/client/ui/shell/ViewerHeader";
import { LOCAL_HTML_QUERY } from "@/shared/contract/localFiles";
import { viewerTitle } from "../viewerTitle";

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/w/[workspace]/html">): Promise<Metadata> {
  return viewerTitle((await params).workspace, (await searchParams)[LOCAL_HTML_QUERY.path]);
}

export default function LocalHtmlPage() {
  return (
    <>
      <ViewerHeader viewer="html" />
      <Suspense>
        <LocalHtmlScreen />
      </Suspense>
    </>
  );
}
