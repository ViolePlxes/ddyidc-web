import { Badge, Banner, Button, Input, LayerCard, Table, Text } from "@cloudflare/kumo";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { aiApi, type AiKey, type AiKeyCreateResult } from "../../../shared/api/ai";
import { getApiMessage } from "../../../shared/api/request";
import { ConfirmAction } from "../../../shared/components/ConfirmAction";
import { Dialog } from "../../../shared/components/Dialog";
import { MetricGrid } from "../../../shared/components/MetricGrid";
import { PageHeader } from "../../../shared/components/PageHeader";
import { PageState } from "../../../shared/components/PageState";

const keyPrefix = "sk-ddy-";

function formatTokens(value: number): string {
  if (!value) return "0";
  if (value >= 100_000_000) return `${(value / 100_000_000).toFixed(2)} 亿`;
  if (value >= 10_000) return `${(value / 10_000).toFixed(2)} 万`;
  return String(value);
}

function dateText(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("zh-CN");
}

function parseAllowlist(raw: string): string[] {
  return raw.split(/[\s,，;；]+/).map(item => item.trim()).filter(Boolean);
}

export function AiConsole() {
  const client = useQueryClient();
  const status = useQuery({ queryKey: ["ai", "status"], queryFn: aiApi.status });
  const account = useQuery({ queryKey: ["ai", "account"], queryFn: aiApi.account });
  const keys = useQuery({ queryKey: ["ai", "keys"], queryFn: aiApi.keys });
  const usage = useQuery({ queryKey: ["ai", "usage"], queryFn: () => aiApi.usage({}) });
  const bills = useQuery({ queryKey: ["ai", "bills"], queryFn: aiApi.bills });

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [allowlist, setAllowlist] = useState("");
  const [created, setCreated] = useState<AiKeyCreateResult | null>(null);

  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["ai", "account"] }),
      client.invalidateQueries({ queryKey: ["ai", "keys"] }),
      client.invalidateQueries({ queryKey: ["ai", "usage"] }),
      client.invalidateQueries({ queryKey: ["ai", "bills"] }),
    ]);
  };
  const create = useMutation({
    mutationFn: () => aiApi.createKey({ name: name.trim() || "默认 Key", ipAllowlist: parseAllowlist(allowlist) }),
    onSuccess: async result => {
      setCreated(result);
      setCreateOpen(false);
      setName("");
      setAllowlist("");
      await refresh();
    },
  });
  const toggle = useMutation({
    mutationFn: (key: AiKey) => aiApi.updateKey(key.id, { status: key.status === 1 ? 0 : 1 }),
    onSuccess: refresh,
  });
  const remove = useMutation({ mutationFn: (id: string) => aiApi.deleteKey(id), onSuccess: refresh });

  const overview = account.data;
  const enabled = status.data?.enabled;
  const curlExample = `curl ${window.location.origin}/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${keyPrefix}..." \\
  -d '{"model":"${"gpt-4o-mini"}","stream":true,
       "messages":[{"role":"user","content":"你好"}]}'`;

  return (
    <div className="grid gap-6">
      <PageHeader
        title="AI 服务"
        description="创建 API Key，按 OpenAI 兼容协议调用模型；用量按 token 计量，套餐内不额外计费。"
        actions={<Button disabled={!enabled || create.isPending} onClick={() => { create.reset(); setCreateOpen(true); }}>新建 API Key</Button>}
      />
      {!status.isLoading && !enabled ? (
        <Banner title="服务暂未开放" description="AI 服务正在配置，管理员启用后即可在这里创建 Key。" />
      ) : null}
      {status.data && enabled && !status.data.inferConfigured ? (
        <Banner variant="alert" title="推理入口尚未配置" description="Key 可以正常创建，但调用会返回 503，请等待管理员补齐推理入口。" />
      ) : null}

      <PageState loading={account.isLoading} error={account.error ? getApiMessage(account.error) : null}>
        {overview ? (
          <MetricGrid
            metrics={[
              { label: "当前套餐", value: overview.planName || "未开通", hint: `账期 ${overview.period || "—"}` },
              { label: "本月已用", value: `${formatTokens(overview.monthTokens)} tokens`, hint: `额度 ${overview.quotaMonth ? formatTokens(overview.quotaMonth) : "不限"}` },
              { label: "今日用量", value: `${formatTokens(overview.todayTokens)} tokens`, hint: `Key 数量 ${overview.keys}` },
              { label: "额度重置", value: dateText(overview.resetAt), hint: overview.status === 1 ? "服务正常" : "服务受限" },
            ]}
          />
        ) : null}
      </PageState>

      <LayerCard>
        <LayerCard.Secondary>API Key</LayerCard.Secondary>
        <LayerCard.Primary className="grid gap-4">
          <Text variant="secondary">明文只在创建时显示一次；停用后所有调用立即返回 401。</Text>
          <PageState loading={keys.isLoading} error={keys.error ? getApiMessage(keys.error) : null} empty={!keys.isLoading && !keys.data?.length} emptyTitle="还没有 API Key" emptyDescription="点击右上角「新建 API Key」开始接入。">
            <div className="overflow-x-auto">
              <Table>
                <Table.Header variant="compact">
                  <Table.Row>
                    <Table.Head>名称</Table.Head>
                    <Table.Head>Key</Table.Head>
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
                      <Table.Cell>{dateText(key.expiresAt)}</Table.Cell>
                      <Table.Cell>{key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleString("zh-CN") : "—"}</Table.Cell>
                      <Table.Cell>
                        <div className="flex flex-wrap gap-2">
                          <Button variant="secondary" loading={toggle.isPending} onClick={() => toggle.mutate(key)}>{key.status === 1 ? "停用" : "启用"}</Button>
                          <ConfirmAction title="删除 API Key" description="删除后该 Key 立即失效，上游 Key 也会同步删除，且不可恢复。" loading={remove.isPending} onConfirm={() => remove.mutate(key.id)}>删除</ConfirmAction>
                        </div>
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table>
            </div>
          </PageState>
          {toggle.error ? <Banner variant="error" title={getApiMessage(toggle.error)} /> : null}
          {remove.error ? <Banner variant="error" title={getApiMessage(remove.error)} /> : null}
        </LayerCard.Primary>
      </LayerCard>

      <LayerCard>
        <LayerCard.Secondary>用量（近 30 天）</LayerCard.Secondary>
        <LayerCard.Primary className="grid gap-4">
          <PageState loading={usage.isLoading} error={usage.error ? getApiMessage(usage.error) : null} empty={!usage.isLoading && !usage.data?.trend.length} emptyTitle="暂无调用记录">
            <div className="overflow-x-auto">
              <Table>
                <Table.Header variant="compact">
                  <Table.Row>
                    <Table.Head>日期</Table.Head>
                    <Table.Head>请求数</Table.Head>
                    <Table.Head>Token</Table.Head>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {[...(usage.data?.trend ?? [])].reverse().slice(0, 14).map(row => (
                    <Table.Row key={row.day}>
                      <Table.Cell>{row.day}</Table.Cell>
                      <Table.Cell>{row.requests}</Table.Cell>
                      <Table.Cell>{formatTokens(row.tokens)}</Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table>
            </div>
            <Text variant="secondary">区间 {usage.data?.from} 至 {usage.data?.to}，合计 {formatTokens(usage.data?.totalTokens ?? 0)} tokens / {usage.data?.totalRequests ?? 0} 次请求。</Text>
          </PageState>
        </LayerCard.Primary>
      </LayerCard>

      <LayerCard>
        <LayerCard.Secondary>账单</LayerCard.Secondary>
        <LayerCard.Primary className="grid gap-4">
          <PageState loading={bills.isLoading} error={bills.error ? getApiMessage(bills.error) : null} empty={!bills.isLoading && !bills.data?.length} emptyTitle="暂无账单" emptyDescription="套餐费与超额用量按月结算。">
            <div className="overflow-x-auto">
              <Table>
                <Table.Header variant="compact">
                  <Table.Row>
                    <Table.Head>账期</Table.Head>
                    <Table.Head>类型</Table.Head>
                    <Table.Head>用量</Table.Head>
                    <Table.Head>金额</Table.Head>
                    <Table.Head>状态</Table.Head>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {bills.data?.map(bill => (
                    <Table.Row key={bill.id}>
                      <Table.Cell>{bill.period}</Table.Cell>
                      <Table.Cell>{bill.billType === "plan" ? "套餐月费" : "超额用量"}</Table.Cell>
                      <Table.Cell>{bill.tokens ? `${formatTokens(bill.tokens)} tokens` : "—"}</Table.Cell>
                      <Table.Cell>¥{Number(bill.amount).toFixed(2)}</Table.Cell>
                      <Table.Cell>{bill.status === "charged" ? <Badge variant="success">已扣款</Badge> : bill.status === "failed" ? <Badge variant="error">扣款失败</Badge> : <Badge variant="warning">待扣款</Badge>}</Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table>
            </div>
          </PageState>
        </LayerCard.Primary>
      </LayerCard>

      <LayerCard>
        <LayerCard.Secondary>接入示例</LayerCard.Secondary>
        <LayerCard.Primary className="grid gap-3">
          <Text variant="secondary">与 OpenAI SDK 兼容：把 baseURL 指向本站，Authorization 使用你的 Key。</Text>
          <pre className="overflow-x-auto rounded-md bg-kumo-base p-4 text-base leading-relaxed"><code>{curlExample}</code></pre>
        </LayerCard.Primary>
      </LayerCard>

      <Dialog.Root open={createOpen} onOpenChange={value => { if (!create.isPending) { setCreateOpen(value); if (!value) create.reset(); } }}>
        <Dialog className="grid gap-4 p-8">
          <Dialog.Title>新建 API Key</Dialog.Title>
          <Dialog.Description>默认有效期一年；IP 白名单留空表示不限制来源。</Dialog.Description>
          <Input label="名称" value={name} maxLength={32} placeholder="例如 生产环境" onChange={event => setName(event.target.value)} />
          <Input label="IP 白名单（可选，逗号分隔 CIDR）" value={allowlist} placeholder="1.2.3.4/32, 10.0.0.0/8" onChange={event => setAllowlist(event.target.value)} />
          {create.error ? <Banner variant="error" title={getApiMessage(create.error)} /> : null}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={create.isPending} onClick={() => setCreateOpen(false)}>取消</Button>
            <Button loading={create.isPending} onClick={() => create.mutate()}>创建</Button>
          </div>
        </Dialog>
      </Dialog.Root>

      <Dialog.Root open={Boolean(created)} onOpenChange={value => { if (!value) setCreated(null); }}>
        <Dialog className="grid gap-4 p-8">
          <Dialog.Title>Key 已创建</Dialog.Title>
          <Dialog.Description>明文只显示这一次，请立即复制保存。关闭后无法再次查看。</Dialog.Description>
          <pre className="overflow-x-auto rounded-md bg-kumo-base p-4 text-base"><code>{created?.plaintext}</code></pre>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => { if (created) void navigator.clipboard?.writeText(created.plaintext); }}>复制</Button>
            <Button onClick={() => setCreated(null)}>我已保存</Button>
          </div>
        </Dialog>
      </Dialog.Root>
    </div>
  );
}
