import { Banner } from "@cloudflare/kumo";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { probeAi } from "../api/ai";
import { PageState } from "../components/PageState";

export function useAiAvailability(scope: "public" | "admin") {
  return useQuery({ queryKey: [scope, "ai", "available"], queryFn: () => probeAi(scope), staleTime: 60_000, retry: false });
}

/** 模块开关关闭时保留入口但给出说明；管理端始终可见（便于先配置再启用）。 */
export function AiGate({ scope, children }: { scope: "public" | "admin"; children: ReactNode }) {
  const query = useAiAvailability(scope);
  if (query.isLoading) return <PageState loading><span /></PageState>;
  if (query.error) {
    return (
      <>
        <Banner variant="error" title="AI 服务状态读取失败" description="请稍后重试；如持续失败请联系管理员。" />
        {scope === "admin" ? children : null}
      </>
    );
  }
  if (!query.data?.enabled) {
    return (
      <>
        <Banner title="AI 服务暂未开放" description={scope === "admin" ? "模块当前关闭，可在此完成凭据与模型配置后启用。" : "服务正在配置，开放后可在此创建 Key 并调用模型。"} />
        {scope === "admin" ? children : null}
      </>
    );
  }
  return <>{children}</>;
}
