import type { OnBeforeRequestListenerDetails, WebRequest } from "electron";
import { isBlockedVendorUrl } from "@zcode/shared";

type RequestSource = Pick<WebRequest, "onBeforeRequest">;
const ALL_REQUEST_URLS = ["http://*/*", "https://*/*", "ws://*/*", "wss://*/*"];

/**
 * Enntity fork: Electron keeps only the last onBeforeRequest listener per session, so the
 * vendor block and any read-only observer must be the same listener. Redirects pass through
 * it again. Blocked requests never leave, so observers are not told about them.
 */
export function installVendorRequestBlock(
  source: RequestSource,
  observe?: (details: OnBeforeRequestListenerDetails) => void,
): void {
  source.onBeforeRequest({ urls: ALL_REQUEST_URLS }, (details, callback) => {
    const blocked = isBlockedVendorUrl(details.url);
    callback(blocked ? { cancel: true } : {});
    if (!blocked) observe?.(details);
  });
}
