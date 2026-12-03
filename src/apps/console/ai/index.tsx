import { Banner, Button, Input, LayerCard, Text } from "@cloudflare/kumo";
import { Badge } from "../../../shared/components/Badge";
import { ScopedTable as Table } from "../../../shared/components/ScopedTable";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { aiApi, type AiKey, type AiKeyCreateResult } from "../../../shared/api/ai";
import { getApiMessage } from "../../../shared/api/request";
import { ConfirmAction } from "../../../shared/components/ConfirmAction";
import { Dialog } from "../../../shared/components/Dialog";
import { MetricGrid } from "../../../shared/components/MetricGrid";
import { PageHeader } from "../../../shared/components/PageHeader";
import { PageState } from "../../../shared/components/PageState";
import { Tabs } from "../../../shared/components/Tabs";

const sections = [
  { value: "models", label: "模型广场", href: "/console/ai/models" },
  { value: "tokens", label: "令牌管理", href: "/console/ai/tokens" },
  { value: "config", label: "模型配置", href: "/console/ai/config" },
  { value: "dashboard", label: "数据看板", href: "/console/ai/dashboard" },
  { value: "logs", label: "请求日志", href: "/console/ai/logs" },
];

export function AiConsole() {
  const location = useLocation();
  const navigate = useNavigate();
  const current = sections.find(section => location.pathname.startsWith(section.href))?.value ?? "models";
  return (
    <div className="grid gap-6">
      <PageHeader title="边缘 AI" description="模型广场、令牌、模型配置、用量与请求日志。调用地址与 OpenAI SDK 兼容。" />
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

function formatTokens(value: number): string {
  if (!value) return "0";
  if (value >= 100_000_000) return `${(value / 100_000_000).toFixed(2)} 亿`;
  if (value >= 10_000) return `${(value / 10_000).toFixed(2)} 万`;
  return String(value);
}

function ModelsSection() {
  const query = useQuery({ queryKey: ["ai", "catalog"], queryFn: aiApi.catalog });
  const [keyword, setKeyword] = useState("");
  const rows = (query.data ?? []).filter(model =>
    !keyword.trim() || model.publicName.includes(keyword.trim()) || model.modelId.includes(keyword.trim()));
  return (
    <LayerCard>
      <LayerCard.Secondary>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>可用模型</span>
          <Input label="搜索模型" value={keyword} onChange={event => setKeyword(event.target.value)} />
        </div>
      </LayerCard.Secondary>
      <LayerCard.Primary className="grid gap-4">
        <Text variant="secondary">这里只展示当前套餐范围内、可用的模型；调用时 model 使用「调用名称」。</Text>
        <PageState loading={query.isLoading} error={query.error ? getApiMessage(query.error) : null} empty={!query.isLoading && rows.length === 0} emptyTitle="暂无可调用模型" emptyDescription="请联系管理员开通套餐或配置模型。">
          <div className="overflow-x-auto">
            <Table>
              <Table.Header variant="compact">
                <Table.Row>
                  <Table.Head>调用名称</Table.Head>
                  <Table.Head>模型</Table.Head>
                  <Table.Head>类型</Table.Head>
                  <Table.Head>上游标识</Table.Head>
                  <Table.Head>状态</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {rows.map(model => (
                  <Table.Row key={model.modelId}>
                    <Table.Cell><code>{model.publicName || model.modelId}</code></Table.Cell>
                    <Table.Cell>{model.name || model.modelId}</Table.Cell>
                    <Table.Cell>{model.application || "text"}</Table.Cell>
                    <Table.Cell><span className="text-kumo-subtle">{model.modelId}</span></Table.Cell>
                    <Table.Cell>{model.trial ? <Badge variant="warning">试用</Badge> : <Badge variant="success">正式</Badge>}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </div>
        </PageState>
      </LayerCard.Primary>
    </LayerCard>
  );
}

function TokensSection() {
  const client = useQueryClient();
  const keys = useQuery({ queryKey: ["ai", "keys"], queryFn: aiApi.keys });
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [allowlist, setAllowlist] = useState("");
  const [created, setCreated] = useState<AiKeyCreateResult | null>(null);
  const refresh = () => client.invalidateQueries({ queryKey: ["ai"] });
  const create = useMutation({
    mutationFn: () => aiApi.createKey({ name: name.trim() || "默认令牌", ipAllowlist: allowlist.split(/[\s,，;；]+/).filter(Boolean) }),
    onSuccess: async result => { setCreated(result); setOpen(false); setName(""); setAllowlist(""); await refresh(); },
  });
  const toggle = useMutation({ mutationFn: (key: AiKey) => aiApi.updateKey(key.id, { status: key.status === 1 ? 0 : 1 }), onSuccess: refresh });
  const remove = useMutation({ mutationFn: (id: string) => aiApi.deleteKey(id), onSuccess: refresh });

  return (
    <LayerCard>
      <LayerCard.Secondary>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>API 令牌</span>
          <Button disabled={create.isPending} onClick={() => { create.reset(); setOpen(true); }}>创建令牌</Button>
        </div>
      </LayerCard.Secondary>
      <LayerCard.Primary className="grid gap-4">
        <Text variant="secondary">令牌只在创建时显示一次；停用后立即无法调用。</Text>
        {toggle.error ? <Banner variant="error" title={getApiMessage(toggle.error)} /> : null}
        {remove.error ? <Banner variant="error" title={getApiMessage(remove.error)} /> : null}
        <PageState loading={keys.isLoading} error={keys.error ? getApiMessage(keys.error) : null} empty={!keys.isLoading && !keys.data?.length} emptyTitle="还没有令牌" emptyDescription="点击右上角创建第一个令牌。">
          <div className="overflow-x-auto">
            <Table>
              <Table.Header variant="compact">
                <Table.Row>
                  <Table.Head>名称</Table.Head>
                  <Table.Head>令牌</Table.Head>
                  <Table.Head>状态</Table.Head>
                  <Table.Head>过期</Table.Head>
                  <Table.Head>最近调用</Table.Head>
                  <Table.Head>操作</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {keys.data?.map(key => (
                  <Table.Row key={key.id}>
                    <Table.Cell>{key.name}</Table.Cell>
                    <Table.Cell><code>{key.keyPrefix}…</code></Table.Cell>
                    <Table.Cell>{key.status === 1 ? <Badge variant="success">启用</Badge> : <Badge>停用</Badge>}</Table.Cell>
                    <Table.Cell>{key.expiresAt ? new Date(key.expiresAt).toLocaleDateString("zh-CN") : "—"}</Table.Cell>
                    <Table.Cell>{key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleString("zh-CN") : "—"}</Table.Cell>
                    <Table.Cell>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" loading={toggle.isPending} onClick={() => toggle.mutate(key)}>{key.status === 1 ? "停用" : "启用"}</Button>
                        <ConfirmAction title="删除令牌" description="删除后立即失效，上游令牌同步删除，不可恢复。" loading={remove.isPending} onConfirm={() => remove.mutate(key.id)}>删除</ConfirmAction>
                      </div>
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </div>
        </PageState>
      </LayerCard.Primary>

      <Dialog.Root open={open} onOpenChange={value => { if (!create.isPending) { setOpen(value); if (!value) create.reset(); } }}>
        <Dialog className="grid gap-4 p-8">
          <Dialog.Title>创建 API 令牌</Dialog.Title>
          <Dialog.Description>默认有效期一年；IP 白名单留空表示不限制来源。</Dialog.Description>
          <Input label="名称" value={name} maxLength={32} onChange={event => setName(event.target.value)} />
          <Input label="IP 白名单（可选，逗号分隔 CIDR）" value={allowlist} placeholder="1.2.3.4/32, 10.0.0.0/8" onChange={event => setAllowlist(event.target.value)} />
          {create.error ? <Banner variant="error" title={getApiMessage(create.error)} /> : null}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={create.isPending} onClick={() => setOpen(false)}>取消</Button>
            <Button loading={create.isPending} onClick={() => create.mutate()}>创建</Button>
          </div>
        </Dialog>
      </Dialog.Root>

      <Dialog.Root open={Boolean(created)} onOpenChange={value => { if (!value) setCreated(null); }}>
        <Dialog className="grid gap-4 p-8">
          <Dialog.Title>令牌已创建</Dialog.Title>
          <Dialog.Description>明文只显示这一次，请立即复制保存。</Dialog.Description>
          <pre className="overflow-x-auto rounded-md bg-kumo-base p-4 text-base"><code>{created?.plaintext}</code></pre>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => { if (created) void navigator.clipboard?.writeText(created.plaintext); }}>复制</Button>
            <Button onClick={() => setCreated(null)}>我已保存</Button>
          </div>
        </Dialog>
      </Dialog.Root>
    </LayerCard>
  );
}

function ConfigSection() {
  const account = useQuery({ queryKey: ["ai", "account"], queryFn: aiApi.account });
  const models = useQuery({ queryKey: ["ai", "catalog"], queryFn: aiApi.catalog });
  const endpoint = `${window.location.origin}/v1`;
  const example = `curl ${endpoint}/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer sk-ddy-..." \\
  -d '{"model":"${models.data?.[0]?.publicName ?? "gpt-4o-mini"}","stream":true,
       "messages":[{"role":"user","content":"你好"}]}'`;
  return (
    <div className="grid gap-6">
      <LayerCard>
        <LayerCard.Secondary>当前套餐</LayerCard.Secondary>
        <LayerCard.Primary className="grid gap-3">
          <PageState loading={account.isLoading} error={account.error ? getApiMessage(account.error) : null}>
            <div className="grid gap-2 text-base">
              <div>套餐：<strong>{account.data?.planName || "—"}</strong></div>
              <div>月额度：{account.data?.quotaMonth ? `${formatTokens(account.data.quotaMonth)} tokens` : "不限"}</div>
              <div>本月已用：{formatTokens(account.data?.quotaUsed ?? 0)} tokens</div>
              <div>账期：{account.data?.period}，重置：{account.data?.resetAt ? new Date(account.data.resetAt).toLocaleDateString("zh-CN") : "—"}</div>
            </div>
          </PageState>
        </LayerCard.Primary>
      </LayerCard>
      <LayerCard>
        <LayerCard.Secondary>调用配置</LayerCard.Secondary>
        <LayerCard.Primary className="grid gap-3">
          <div>Base URL：<code>{endpoint}</code></div>
          <div>鉴权：<code>Authorization: Bearer &lt;令牌&gt;</code></div>
          <div>协议：OpenAI 兼容（/chat/completions、/models）</div>
          <pre className="overflow-x-auto rounded-md bg-kumo-base p-4 text-base"><code>{example}</code></pre>
        </LayerCard.Primary>
      </LayerCard>
    </div>
  );
}

function DashboardSection() {
  const account = useQuery({ queryKey: ["ai", "account"], queryFn: aiApi.account });
  const usage = useQuery({ queryKey: ["ai", "usage"], queryFn: () => aiApi.usage({}) });
  const overview = account.data;
  return (
    <div className="grid gap-6">
      <PageState loading={account.isLoading} error={account.error ? getApiMessage(account.error) : null}>
        {overview ? <MetricGrid metrics={[
          { label: "本月 Token", value: formatTokens(overview.monthTokens), hint: `额度 ${overview.quotaMonth ? formatTokens(overview.quotaMonth) : "不限"}` },
          { label: "今日 Token", value: formatTokens(overview.todayTokens), hint: `令牌 ${overview.keys} 个` },
          { label: "本月费用", value: `¥${Number(overview.monthCost).toFixed(2)}`, hint: "套餐内不额外计费" },
          { label: "额度重置", value: overview.resetAt ? new Date(overview.resetAt).toLocaleDateString("zh-CN") : "—", hint: overview.period },
        ]} /> : null}
      </PageState>
      <LayerCard>
        <LayerCard.Secondary>近 30 天用量</LayerCard.Secondary>
        <LayerCard.Primary className="grid gap-4">
          <PageState loading={usage.isLoading} error={usage.error ? getApiMessage(usage.error) : null} empty={!usage.isLoading && !usage.data?.trend.length} emptyTitle="暂无调用记录">
            <div className="overflow-x-auto">
              <Table>
                <Table.Header variant="compact"><Table.Row><Table.Head>日期</Table.Head><Table.Head>请求</Table.Head><Table.Head>Token</Table.Head></Table.Row></Table.Header>
                <Table.Body>
                  {[...(usage.data?.trend ?? [])].reverse().slice(0, 14).map(row => (
                    <Table.Row key={row.day}><Table.Cell>{row.day}</Table.Cell><Table.Cell>{row.requests}</Table.Cell><Table.Cell>{formatTokens(row.tokens)}</Table.Cell></Table.Row>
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

function LogsSection() {
  const [page, setPage] = useState(1);
  const logs = useQuery({ queryKey: ["ai", "logs", page], queryFn: () => aiApi.logs(page) });
  return (
    <LayerCard>
      <LayerCard.Secondary>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>请求日志</span>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>上一页</Button>
            <Button variant="secondary" disabled={!logs.data || page * 20 >= logs.data.total} onClick={() => setPage(page + 1)}>下一页</Button>
          </div>
        </div>
      </LayerCard.Secondary>
      <LayerCard.Primary className="grid gap-4">
        <PageState loading={logs.isLoading} error={logs.error ? getApiMessage(logs.error) : null} empty={!logs.isLoading && !logs.data?.list.length} emptyTitle="暂无请求">
          <div className="overflow-x-auto">
            <Table>
              <Table.Header variant="compact">
                <Table.Row>
                  <Table.Head>时间</Table.Head><Table.Head>模型</Table.Head><Table.Head>状态</Table.Head>
                  <Table.Head>Token</Table.Head><Table.Head>耗时</Table.Head><Table.Head>来源</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {logs.data?.list.map(item => (
                  <Table.Row key={item.id}>
                    <Table.Cell>{new Date(item.createdAt).toLocaleString("zh-CN")}</Table.Cell>
                    <Table.Cell>{item.model}</Table.Cell>
                    <Table.Cell>{item.statusCode >= 400 ? <Badge variant="error">{item.statusCode}</Badge> : <Badge variant="success">{item.statusCode}</Badge>}</Table.Cell>
                    <Table.Cell>{formatTokens(item.totalTokens)}</Table.Cell>
                    <Table.Cell>{item.durationMs} ms</Table.Cell>
                    <Table.Cell>{item.usageSource === "upstream" ? "上游" : item.usageSource === "estimated" ? "估算" : "—"}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </div>
          <Text variant="secondary">共 {logs.data?.total ?? 0} 条，第 {page} 页。</Text>
        </PageState>
      </LayerCard.Primary>
    </LayerCard>
  );
}
