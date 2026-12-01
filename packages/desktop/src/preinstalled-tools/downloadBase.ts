import { ZCODE_PRODUCT_FLAVOR, type ZCodeProductFlavor } from "@zcode/shared";

export const PREINSTALLED_TOOLS_CDN_BASE_URL_ENV = "ZCODE_PREINSTALLED_TOOLS_CDN_BASE_URL";
const UPSTREAM_PREINSTALLED_TOOLS_CDN_BASE_URL = "https://cdn-zcode.z.ai/zcode/preinstalled-tools";

/**
 * Ordered download bases for preinstalled tools; an explicit override wins.
 * Enntity fork: upstream's default is the vendor CDN, which this fork never contacts, so
 * without an operator-supplied mirror there is no base and no tool gets a download target.
 */
export function resolvePreinstalledToolsDownloadBaseUrls(
  env: Record<string, string | undefined> = process.env,
  productFlavor: ZCodeProductFlavor = ZCODE_PRODUCT_FLAVOR,
): string[] {
  const override = env[PREINSTALLED_TOOLS_CDN_BASE_URL_ENV]
    ?.split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (override?.length) return override;
  return productFlavor === "enntity" ? [] : [UPSTREAM_PREINSTALLED_TOOLS_CDN_BASE_URL];
}
