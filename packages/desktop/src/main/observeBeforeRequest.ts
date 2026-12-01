import type { WebRequest, OnBeforeRequestListenerDetails } from "electron";
import { installVendorRequestBlock } from "./vendorRequestBlock.js";

type Observer = (details: OnBeforeRequestListenerDetails) => void;
type RequestSource = Pick<WebRequest, "onBeforeRequest">;
const sources = new WeakMap<RequestSource, Map<Observer, { urls: string[]; patterns: RegExp[] }>>();

/** Electron 同一事件只保留最后一个 listener，观测者必须共用这个只读分发入口。 */
export function subscribeBeforeRequest(
  source: RequestSource,
  urls: string[],
  observer: Observer,
): () => void {
  let observers = sources.get(source);
  if (!observers) {
    observers = new Map();
    sources.set(source, observers);
  }
  const entries = observers;
  const update = () => {
    // Enntity fork: this dispatcher is the session's only listener, so it carries the vendor
    // block and hands it back (never `null`) when the last observer leaves.
    if (!entries.size) {
      installVendorRequestBlock(source);
      sources.delete(source);
      return;
    }
    installVendorRequestBlock(source, (details) => {
      for (const [listener, entry] of entries) {
        try {
          if (entry.patterns.some((pattern) => pattern.test(details.url))) listener(details);
        } catch {
          /* 观测错误不得阻断网络或其他观测者 */
        }
      }
    });
  };
  const patterns = urls.map(
    (pattern) =>
      new RegExp(
        `^${pattern
          .split("*")
          .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
          .join(".*")}$`,
      ),
  );
  entries.set(observer, { urls, patterns });
  update();
  return () => {
    entries.delete(observer);
    update();
  };
}
