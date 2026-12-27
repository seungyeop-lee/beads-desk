import { useEffect, useState } from "react";
import {
  type LocalHtmlAddress,
  readLocalHtmlAddress,
} from "@/client/infra/localFiles/localFileApiClient";

export function useLocalHtmlAddress(url: string): LocalHtmlAddress | { status: "loading" } {
  const [loaded, setLoaded] = useState<{ url: string; address: LocalHtmlAddress } | null>(null);
  useEffect(() => {
    let active = true;
    void readLocalHtmlAddress(url).then((address) => {
      if (active) setLoaded({ url, address });
    });
    return () => {
      active = false;
    };
  }, [url]);
  return loaded?.url === url ? loaded.address : { status: "loading" };
}
