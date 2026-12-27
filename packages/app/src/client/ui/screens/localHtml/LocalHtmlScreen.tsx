"use client";

import { useSearchParams } from "next/navigation";
import { useLocalHtmlAddress } from "@/client/modules/localFiles/application/useLocalHtmlAddress";
import { useWorkspaceSlug } from "@/client/ui/address/workspaceAddress";
import { ErrorAlert } from "@/client/ui/designSystem/ErrorAlert";
import { ScreenFrame } from "@/client/ui/designSystem/ScreenFrame";
import { ScreenHeader } from "@/client/ui/designSystem/ScreenHeader";
import { useMessages } from "@/client/ui/locale/LocaleProvider";
import { LOCAL_HTML_QUERY, LOCAL_HTML_SANDBOX, localFileUrl } from "@/shared/contract/localFiles";
import { pathName } from "@/shared/domain/localFiles/localPaths";

export function LocalHtmlScreen() {
  const path = useSearchParams().get(LOCAL_HTML_QUERY.path) ?? "";
  const url = localFileUrl(path, useWorkspaceSlug());
  const address = useLocalHtmlAddress(url);
  const messages = useMessages();
  const name = pathName(path);
  return (
    <ScreenFrame variant="panes">
      <ScreenHeader title={name} loading={address.status === "loading"}>
        {address.status === "loaded" && (
          <a className="btn btn-ghost btn-sm" href={address.src} target="_blank" rel="noreferrer">
            {messages.localHtml.openPage}
          </a>
        )}
        <a className="btn btn-ghost btn-sm" href={url} target="_blank">
          {messages.localText.openRaw}
        </a>
      </ScreenHeader>
      {address.status === "failed" && (
        <ErrorAlert>{messages.localText.loadFailed(address.error)}</ErrorAlert>
      )}
      {address.status === "loaded" && (
        <iframe
          title={name}
          sandbox={LOCAL_HTML_SANDBOX}
          src={address.src}
          className="local-html-frame min-h-0 grow basis-0"
        />
      )}
    </ScreenFrame>
  );
}
