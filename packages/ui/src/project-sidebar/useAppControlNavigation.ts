import { useEffect, useLayoutEffect, useRef } from "react";
import { useOptionalPlatform } from "@/hooks/usePlatform.js";
import type {
  AppNavigationHandler,
  ProjectSidebarProps,
  ProjectTaskNavigation,
  ProjectTree,
} from "@/project-sidebar/contract.js";

/** 桌面只登记既有导航 owner；手机共享目录/事件不会因此接收桌面导航。 */
export function useAppControlNavigation(
  props: Pick<ProjectSidebarProps, "isDesktop" | "isWebRemoteControl">,
  tree: ProjectTree,
  navigate: ProjectTaskNavigation,
  loading: boolean,
): void {
  const platform = useOptionalPlatform();
  const latest = useRef({ tree, navigate });
  useLayoutEffect(() => {
    latest.current = { tree, navigate };
  });
  useEffect(() => {
    // 冷启动时空目录无法判断链接目标，首次读取结束后再登记导航能力。
    if (
      loading ||
      !props.isDesktop ||
      props.isWebRemoteControl ||
      !platform?.onAppControlNavigation
    )
      return;
    const lifetime = new AbortController();
    const handler: AppNavigationHandler = async (target, signal) => {
      const activeSignal = AbortSignal.any([signal, lifetime.signal]);
      if (activeSignal.aborted)
        return { status: "unavailable", reason: "project.navigation-cancelled" };
      const { tree, navigate } = latest.current;
      const task = tree.tasks.find(
        (task) =>
          task.taskId === target.taskId &&
          (task.workspaceIdentity || task.workspacePath) ===
            (target.workspaceIdentity || target.workspacePath),
      );
      if (!task) return { status: "unavailable", reason: "project.task-not-found" };
      const result = await navigate(
        target.workspacePath,
        target.taskId,
        target.workspaceIdentity,
        undefined,
        task.unreadAt,
        { signal: activeSignal },
      );
      return activeSignal.aborted
        ? { status: "unavailable", reason: "project.navigation-cancelled" }
        : result;
    };
    const unregister = platform.onAppControlNavigation(handler);
    return () => {
      lifetime.abort();
      unregister();
    };
  }, [loading, platform, props.isDesktop, props.isWebRemoteControl]);
}
