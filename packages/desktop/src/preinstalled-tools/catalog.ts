import { readFile } from "node:fs/promises";
import {
  resolvePreinstalledToolsCatalog,
  type PreinstalledToolConfiguration,
} from "@zcode/shared/preinstalled-tools";
import preinstalledToolCatalog from "@desktop/preinstalled-tools/catalog.json" with { type: "json" };
import {
  PREINSTALLED_TOOLS_CDN_BASE_URL_ENV,
  resolvePreinstalledToolsDownloadBaseUrls,
} from "@desktop/preinstalled-tools/downloadBase.js";

declare const __ZCODE_PREINSTALL_TEST_BUILD__: boolean;

/**
 * Main 只装配构建配置；Host 无需等待本次读取或工具初始化。
 * 返回 null 表示清单不可用：工具归属未知，预装进程不得按 catalog 回收任何入口或目录。
 * 修复原因：此前任何装配失败都在 Main 变成空列表，预装进程把它当作全部工具移出 catalog，
 * 撤销入口并删除已安装资源（含 Python 附加区）。
 */
export async function loadPreinstalledToolsCatalog(logger: {
  error(...args: unknown[]): void;
}): Promise<PreinstalledToolConfiguration[] | null> {
  try {
    const catalog: unknown =
      __ZCODE_PREINSTALL_TEST_BUILD__ && process.env.ZCODE_E2E_PREINSTALLED_TOOLS_CATALOG
        ? JSON.parse(await readFile(process.env.ZCODE_E2E_PREINSTALLED_TOOLS_CATALOG, "utf8"))
        : preinstalledToolCatalog;
    const downloadBaseUrls = resolvePreinstalledToolsDownloadBaseUrls();
    const { tools, downloadBaseUrlsError } = resolvePreinstalledToolsCatalog(
      catalog,
      process.platform,
      process.arch,
      downloadBaseUrls,
    );
    // Enntity fork: no configured base is the normal state (tools have no target), not an error.
    if (downloadBaseUrlsError && downloadBaseUrls.length)
      logger.error(
        `[preinstalled-tools] invalid ${PREINSTALLED_TOOLS_CDN_BASE_URL_ENV}; all tools have no target`,
        downloadBaseUrlsError,
      );
    return tools;
  } catch (error) {
    logger.error("[preinstalled-tools] invalid static target configuration", error);
    return null;
  }
}
