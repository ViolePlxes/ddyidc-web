import { LayerCard } from "@cloudflare/kumo";
import { Badge } from "../../../shared/components/Badge";
import { ScopedTable as Table } from "../../../shared/components/ScopedTable";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import { aiAdminApi } from "../../../shared/api/ai";
import { getApiMessage } from "../../../shared/api/request";
import { MetricGrid } from "../../../shared/components/MetricGrid";
import { PageHeader } from "../../../shared/components/PageHeader";
import { PageState } from "../../../shared/components/PageState";
import { Tabs } from "../../../shared/components/Tabs";
import { formatTokens } from "./shared";
import { ModelsSection } from "./models";
import { TokensSection } from "./tokens";
import { ConfigSection } from "./config";
import { LogsSection } from "./logs";

const sections = [
  { value: "models", label: "模型广场", href: "/admin/ai/models" },
  { value: "tokens", label: "令牌管理", href: "/admin/ai/tokens" },
  { value: "config", label: "模型配置", href: "/admin/ai/config" },
  { value: "dashboard", label: "数据看板", href: "/admin/ai/dashboard" },
  { value: "logs", label: "请求日志", href: "/admin/ai/logs" },
];

export function AiAdmin() {
  const location = useLocation();
  const navigate = useNavigate();
  const current = sections.find(section => location.pathname.endsWith(section.href))?.value
    ?? sections.find(section => location.pathname.includes(section.href))?.value
    ?? "dashboard";
  return (
    <div className="grid gap-6">
      <PageHeader title="边缘 AI 管理" description="网宿边缘 AI 网关的模型、令牌、配置、用量与请求日志。" />
      <Tabs variant="segmented" tabs={sections.map(({ value, label }) => ({ value, label }))} value={current} onValueChange={value => {
        const target = sections.find(section => section.value === value);
        if (target) navigate(target.href);
      }} />
      {current === "models" ? <ModelsSection /> : null}
      {current === "tokens" ? <TokensSection /> : null}
      {current === "config" ? <ConfigSection /> : null}
      {current === "dashboard" ? <DashboardSection /> : null}
      {current === "logs" ? <LogsSection /> : null}
    </div>
  );
}

function DashboardSection() {
  const overview = useQuery({ queryKey: ["admin", "ai", "overview"], queryFn: aiAdminApi.overview });
  const usage = useQuery({ queryKey: ["admin", "ai", "usage"], queryFn: () => aiAdminApi.usage({}) });
  const accounts = useQuery({ queryKey: ["admin", "ai", "accounts"], queryFn: () => aiAdminApi.accounts(1) });
  const data = overview.data;
  return (
    <div className="grid gap-6">
      <PageState loading={overview.isLoading} error={overview.error ? getApiMessage(overview.error) : null}>
        {data ? <MetricGrid metrics={[
          { label: "已开通客户", value: `${data.activeAccounts}/${data.accounts}`, hint: `令牌 ${data.keys} 个` },
          { label: "今日请求", value: String(data.todayRequests), hint: `${formatTokens(data.todayTokens)} tokens` },
          { label: "本月 Token", value: formatTokens(data.monthTokens), hint: `${data.monthRequests} 次请求` },
          { label: "本月账单", value: `¥${Number(data.monthBilled).toFixed(2)}`, hint: `待扣款 ${data.pendingBills} 笔` },
        ]} /> : null}
      </PageState>
      <LayerCard>
        <LayerCard.Secondary>近 30 天用量</LayerCard.Secondary>
        <LayerCard.Primary className="grid gap-4">
          <PageState loading={usage.isLoading} error={usage.error ? getApiMessage(usage.error) : null} empty={!usage.isLoading && !usage.data?.trend.length} emptyTitle="暂无调用">
            <div className="overflow-x-auto">
              <Table tableId="apps/admin/ai/index.tsx:1">
                <Table.Header variant="compact"><Table.Row><Table.Head>日期</Table.Head><Table.Head>请求</Table.Head><Table.Head>Token</Table.Head><Table.Head>计费</Table.Head></Table.Row></Table.Header>
                <Table.Body>
                  {[...(usage.data?.trend ?? [])].reverse().map(row => (
                    <Table.Row key={row.day}><Table.Cell>{row.day}</Table.Cell><Table.Cell>{row.requests}</Table.Cell><Table.Cell>{formatTokens(row.tokens)}</Table.Cell><Table.Cell>¥{Number(row.billed).toFixed(2)}</Table.Cell></Table.Row>
                  ))}
                </Table.Body>
              </Table>
            </div>
          </PageState>
        </LayerCard.Primary>
      </LayerCard>
      <LayerCard>
        <LayerCard.Secondary>客户用量排行（本月）</LayerCard.Secondary>
        <LayerCard.Primary className="grid gap-3">
          <PageState loading={accounts.isLoading} error={accounts.error ? getApiMessage(accounts.error) : null} empty={!accounts.isLoading && !accounts.data?.list.length} emptyTitle="还没有开通客户">
            <div className="overflow-x-auto">
              <Table tableId="apps/admin/ai/index.tsx:2">
                <Table.Header variant="compact"><Table.Row><Table.Head>客户</Table.Head><Table.Head>套餐</Table.Head><Table.Head>本月 Token</Table.Head><Table.Head>额度</Table.Head><Table.Head>状态</Table.Head></Table.Row></Table.Header>
                <Table.Body>
                  {[...(accounts.data?.list ?? [])].sort((a, b) => b.monthUsed - a.monthUsed).slice(0, 10).map(account => (
                    <Table.Row key={account.uid}>
                      <Table.Cell>{account.uid}</Table.Cell>
                      <Table.Cell>{account.planName || "—"}</Table.Cell>
                      <Table.Cell>{formatTokens(account.monthUsed)}</Table.Cell>
                      <Table.Cell>{account.quotaMonth ? formatTokens(account.quotaMonth) : "不限"}</Table.Cell>
                      <Table.Cell>{account.status === 1 ? <Badge variant="success">正常</Badge> : account.status === 2 ? <Badge variant="warning">欠费</Badge> : <Badge>停用</Badge>}</Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table>
            </div>
          </PageState>
        </LayerCard.Primary>
      </LayerCard>
    </div>
  );
}
