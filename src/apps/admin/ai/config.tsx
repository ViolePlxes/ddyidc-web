import { Banner, Button, Input, LayerCard, Switch, Text } from "@cloudflare/kumo";
import { Badge } from "../../../shared/components/Badge";
import { ScopedTable as Table } from "../../../shared/components/ScopedTable";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { aiAdminApi, type AiPlan, type AiSettings } from "../../../shared/api/ai";
import { getApiMessage } from "../../../shared/api/request";
import { ConfirmAction } from "../../../shared/components/ConfirmAction";
import { Dialog } from "../../../shared/components/Dialog";
import { PageState } from "../../../shared/components/PageState";
import { Tabs } from "../../../shared/components/Tabs";
import { formatTokens } from "./shared";

export function ConfigSection() {
  return (
    <div className="grid gap-6">
      <ConnectionCard />
      <MappingCard />
      <PlansCard />
      <ExamplesCard />
    </div>
  );
}

function ConnectionCard() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["admin", "ai", "settings"], queryFn: aiAdminApi.settings });
  const [form, setForm] = useState<Partial<AiSettings>>({});
  const [ak, setAk] = useState("");
  const [sk, setSk] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => { if (query.data) setForm(query.data); }, [query.data]);
  const patch = <K extends keyof AiSettings>(key: K, value: AiSettings[K]) => setForm(current => ({ ...current, [key]: value }));
  const save = useMutation({
    mutationFn: () => {
      const payload: Record<string, unknown> = {
        enabled: form.enabled,
        upstreamBaseUrl: form.upstreamBaseUrl,
        inferBaseUrl: form.inferBaseUrl,
        inferPath: form.inferPath,
        inferAuthHeader: form.inferAuthHeader,
        inferAuthPrefix: form.inferAuthPrefix,
        upstreamQps: Number(form.upstreamQps) || 1,
        requestTimeoutMs: Number(form.requestTimeoutMs) || 60000,
        streamIdleTimeoutMs: Number(form.streamIdleTimeoutMs) || 60000,
        markup: form.markup ?? "1.0000",
        overageEnabled: Boolean(form.overageEnabled),
        logRetentionDays: Number(form.logRetentionDays) || 90,
      };
      if (ak.trim() || sk.trim()) { payload.ak = ak.trim(); payload.sk = sk.trim(); }
      return aiAdminApi.saveSettings(payload);
    },
    onSuccess: async () => { setAk(""); setSk(""); setNotice("接入设置已保存"); await client.invalidateQueries({ queryKey: ["admin", "ai"] }); await client.invalidateQueries({ queryKey: ["public", "ai", "available"] }); },
    onError: () => setNotice(null),
  });
  return (
    <LayerCard>
      <LayerCard.Secondary>接入信息</LayerCard.Secondary>
      <LayerCard.Primary className="grid gap-4">
        <PageState loading={query.isLoading} error={query.error ? getApiMessage(query.error) : null}>
          <div className="grid gap-4 md:grid-cols-2">
            <Input label="上游管理 API" value={form.upstreamBaseUrl ?? ""} onChange={event => patch("upstreamBaseUrl", event.target.value)} />
            <Input label="推理入口 Base URL" value={form.inferBaseUrl ?? ""} onChange={event => patch("inferBaseUrl", event.target.value)} />
            <Input label="推理路径" value={form.inferPath ?? ""} onChange={event => patch("inferPath", event.target.value)} />
            <Input label="鉴权头" value={form.inferAuthHeader ?? "Authorization"} onChange={event => patch("inferAuthHeader", event.target.value)} />
            <Input label="鉴权前缀" value={form.inferAuthPrefix ?? "Bearer "} onChange={event => patch("inferAuthPrefix", event.target.value)} />
            <Input label="上游 QPS" type="number" value={String(form.upstreamQps ?? 1)} onChange={event => patch("upstreamQps", Number(event.target.value))} />
            <Input label="加价倍率" value={form.markup ?? "1.0000"} onChange={event => patch("markup", event.target.value)} />
            <Input label="日志保留天数" type="number" value={String(form.logRetentionDays ?? 90)} onChange={event => patch("logRetentionDays", Number(event.target.value))} />
            <Input label="新 AccessKey（留空不修改）" type="password" value={ak} onChange={event => setAk(event.target.value)} placeholder={form.akMasked || "未配置"} autoComplete="off" />
            <Input label="新 SecretKey（留空不修改）" type="password" value={sk} onChange={event => setSk(event.target.value)} placeholder={form.hasCredentials ? "已配置" : "未配置"} autoComplete="off" />
          </div>
          <div className="flex flex-wrap gap-6">
            <Switch label="启用边缘 AI" checked={Boolean(form.enabled)} onCheckedChange={value => patch("enabled", value)} />
            <Switch label="允许超额计费" checked={Boolean(form.overageEnabled)} onCheckedChange={value => patch("overageEnabled", value)} />
          </div>
          {notice ? <Banner title={notice} /> : null}
          {save.error ? <Banner variant="error" title={getApiMessage(save.error)} /> : null}
          <div><Button loading={save.isPending} onClick={() => save.mutate()}>保存接入设置</Button></div>
        </PageState>
      </LayerCard.Primary>
    </LayerCard>
  );
}

function MappingCard() {
  const client = useQueryClient();
  const settings = useQuery({ queryKey: ["admin", "ai", "settings"], queryFn: aiAdminApi.settings });
  const models = useQuery({ queryKey: ["admin", "ai", "models"], queryFn: aiAdminApi.models });
  const [rows, setRows] = useState<Array<{ publicName: string; modelId: string }>>([]);
  const [draftPublic, setDraftPublic] = useState("");
  const [draftModel, setDraftModel] = useState("");
  useEffect(() => {
    if (settings.data) setRows(Object.entries(settings.data.modelMap ?? {}).map(([publicName, modelId]) => ({ publicName, modelId })));
  }, [settings.data]);
  const save = useMutation({
    mutationFn: () => aiAdminApi.saveSettings({ modelMap: Object.fromEntries(rows.filter(row => row.publicName.trim() && row.modelId.trim()).map(row => [row.publicName.trim(), row.modelId.trim()])) }),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ["admin", "ai"] }); await client.invalidateQueries({ queryKey: ["ai", "catalog"] }); },
  });
  const upstream = models.data?.list ?? [];
  return (
    <LayerCard>
      <LayerCard.Secondary>模型映射（客户调用名称 → 上游模型标识）</LayerCard.Secondary>
      <LayerCard.Primary className="grid gap-4">
        <Text variant="secondary">只有已映射的模型才会出现在客户的模型广场；套餐的模型范围按上游标识填写。</Text>
        <div className="overflow-x-auto">
          <Table tableId="apps/admin/ai/config.tsx:1">
            <Table.Header variant="compact"><Table.Row><Table.Head>客户调用名称</Table.Head><Table.Head>上游模型</Table.Head><Table.Head>操作</Table.Head></Table.Row></Table.Header>
            <Table.Body>
              {rows.map((row, index) => (
                <Table.Row key={`${row.publicName}:${index}`}>
                  <Table.Cell><Input value={row.publicName} onChange={event => setRows(rows.map((item, position) => position === index ? { ...item, publicName: event.target.value } : item))} /></Table.Cell>
                  <Table.Cell>
                    <select className="w-full rounded-md border border-kumo-line bg-kumo-base p-2 text-base" value={row.modelId} onChange={event => setRows(rows.map((item, position) => position === index ? { ...item, modelId: event.target.value } : item))}>
                      {!upstream.some(model => model.modelId === row.modelId) ? <option value={row.modelId}>{row.modelId}</option> : null}
                      {upstream.map(model => <option key={model.modelId} value={model.modelId}>{model.modelId} · {model.name}</option>)}
                    </select>
                  </Table.Cell>
                  <Table.Cell><Button variant="secondary" onClick={() => setRows(rows.filter((_, position) => position !== index))}>移除</Button></Table.Cell>
                </Table.Row>
              ))}
              {rows.length === 0 ? <Table.Row><Table.Cell colSpan={3}>还没有映射</Table.Cell></Table.Row> : null}
            </Table.Body>
          </Table>
        </div>
        <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <Input label="客户调用名称" value={draftPublic} onChange={event => setDraftPublic(event.target.value)} placeholder="例如 gpt-4o-mini" />
          <Input label="上游模型标识" value={draftModel} onChange={event => setDraftModel(event.target.value)} placeholder="例如 gpt-4o-mini" />
          <div className="flex items-end"><Button variant="secondary" disabled={!draftPublic.trim() || !draftModel.trim()} onClick={() => { setRows([...rows, { publicName: draftPublic.trim(), modelId: draftModel.trim() }]); setDraftPublic(""); setDraftModel(""); }}>添加</Button></div>
        </div>
        {save.error ? <Banner variant="error" title={getApiMessage(save.error)} /> : null}
        <div><Button loading={save.isPending} onClick={() => save.mutate()}>保存模型映射</Button></div>
      </LayerCard.Primary>
    </LayerCard>
  );
}

function PlansCard() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["admin", "ai", "plans"], queryFn: aiAdminApi.plans });
  const models = useQuery({ queryKey: ["admin", "ai", "models"], queryFn: aiAdminApi.models });
  const [editing, setEditing] = useState<Partial<AiPlan> | null>(null);
  const [name, setName] = useState("");
  const [monthlyTokens, setMonthlyTokens] = useState("0");
  const [price, setPrice] = useState("0");
  const [overPrice, setOverPrice] = useState("0");
  const [scope, setScope] = useState("");
  const [enabled, setEnabled] = useState(true);
  useEffect(() => {
    if (!editing) return;
    setName(editing.name ?? ""); setMonthlyTokens(String(editing.monthlyTokens ?? 0)); setPrice(String(editing.price ?? "0"));
    setOverPrice(String(editing.overPricePer1k ?? "0")); setScope((editing.modelScope ?? []).join(",")); setEnabled(editing.status ?? true);
  }, [editing]);
  const save = useMutation({
    mutationFn: () => aiAdminApi.savePlan({ id: editing?.id, name: name.trim(), monthlyTokens: Number(monthlyTokens) || 0, price: price.trim() || "0", overPricePer1k: overPrice.trim() || "0", modelScope: scope.split(/[\s,，]+/).filter(Boolean), status: enabled, sort: editing?.sort ?? 0 }),
    onSuccess: async () => { setEditing(null); await client.invalidateQueries({ queryKey: ["admin", "ai", "plans"] }); },
  });
  const remove = useMutation({ mutationFn: (id: string) => aiAdminApi.deletePlan(id), onSuccess: () => client.invalidateQueries({ queryKey: ["admin", "ai", "plans"] }) });
  return (
    <LayerCard>
      <LayerCard.Secondary>
        <div className="flex flex-wrap items-center justify-between gap-3"><span>套餐与限额</span><Button onClick={() => { save.reset(); setEditing({}); }}>新建套餐</Button></div>
      </LayerCard.Secondary>
      <LayerCard.Primary className="grid gap-4">
        {remove.error ? <Banner variant="error" title={getApiMessage(remove.error)} /> : null}
        <PageState loading={query.isLoading} error={query.error ? getApiMessage(query.error) : null} empty={!query.isLoading && !query.data?.length} emptyTitle="还没有套餐">
          <div className="overflow-x-auto">
            <Table tableId="apps/admin/ai/config.tsx:2">
              <Table.Header variant="compact"><Table.Row><Table.Head>名称</Table.Head><Table.Head>月额度</Table.Head><Table.Head>月费</Table.Head><Table.Head>超额/1k</Table.Head><Table.Head>模型范围</Table.Head><Table.Head>状态</Table.Head><Table.Head>操作</Table.Head></Table.Row></Table.Header>
              <Table.Body>
                {query.data?.map(plan => (
                  <Table.Row key={plan.id}>
                    <Table.Cell>{plan.name}</Table.Cell>
                    <Table.Cell>{plan.monthlyTokens ? formatTokens(plan.monthlyTokens) : "不限"}</Table.Cell>
                    <Table.Cell>¥{Number(plan.price).toFixed(2)}</Table.Cell>
                    <Table.Cell>¥{Number(plan.overPricePer1k).toFixed(6)}</Table.Cell>
                    <Table.Cell>{plan.modelScope?.length ? plan.modelScope.join(", ") : "全部"}</Table.Cell>
                    <Table.Cell>{plan.status ? <Badge variant="success">上架</Badge> : <Badge>下架</Badge>}</Table.Cell>
                    <Table.Cell>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" onClick={() => { save.reset(); setEditing(plan); }}>编辑</Button>
                        <ConfirmAction title="删除套餐" description="仍有账户使用的套餐无法删除。" loading={remove.isPending} onConfirm={() => remove.mutate(plan.id)}>删除</ConfirmAction>
                      </div>
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </div>
        </PageState>
      </LayerCard.Primary>
      <Dialog.Root open={Boolean(editing)} onOpenChange={value => { if (!save.isPending && !value) setEditing(null); }}>
        <Dialog className="grid gap-4 p-8">
          <Dialog.Title>{editing?.id ? "编辑套餐" : "新建套餐"}</Dialog.Title>
          <Input label="名称" value={name} onChange={event => setName(event.target.value)} />
          <Input label="每月 token 额度（0 表示不限）" type="number" value={monthlyTokens} onChange={event => setMonthlyTokens(event.target.value)} />
          <Input label="月费（元）" type="number" step="0.01" value={price} onChange={event => setPrice(event.target.value)} />
          <Input label="超额单价（元 / 1k tokens）" type="number" step="0.000001" value={overPrice} onChange={event => setOverPrice(event.target.value)} />
          <Input label="模型范围（上游标识，逗号分隔，留空表示全部）" value={scope} onChange={event => setScope(event.target.value)} placeholder={(models.data?.list ?? []).slice(0, 3).map(model => model.modelId).join(",")} />
          <div className="flex flex-wrap gap-4"><Switch label="上架" checked={enabled} onCheckedChange={setEnabled} /></div>
          {save.error ? <Banner variant="error" title={getApiMessage(save.error)} /> : null}
          <div className="flex justify-end gap-2"><Button variant="secondary" disabled={save.isPending} onClick={() => setEditing(null)}>取消</Button><Button loading={save.isPending} disabled={!name.trim()} onClick={() => save.mutate()}>保存</Button></div>
        </Dialog>
      </Dialog.Root>
    </LayerCard>
  );
}

function ExamplesCard() {
  const settings = useQuery({ queryKey: ["admin", "ai", "settings"], queryFn: aiAdminApi.settings });
  const [protocol, setProtocol] = useState("openai");
  const base = settings.data?.inferBaseUrl || "https://your-gateway.example.com/v2/llm";
  const examples: Record<string, string> = {
    openai: `curl -X POST "${base}/openai/chat/completions" \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer \${AIGATEWAY_TOKEN}" \\\n  -d '{"model":"\${MODEL_ID}","messages":[{"role":"system","content":"You are a helpful assistant."},{"role":"user","content":"Hello!"}]}'`,
    compat: `curl -X POST "${base}/chat/completions" \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer \${AIGATEWAY_TOKEN}" \\\n  -d '{"model":"\${MODEL_ID}","messages":[{"role":"system","content":"You are a helpful assistant."},{"role":"user","content":"Hello!"}]}'`,
    anthropic: `curl -X POST "${base}/anthropic/messages" \\\n  -H "Content-Type: application/json" \\\n  -H "anthropic-version: 2023-06-01" \\\n  -H "X-Api-Key: \${AIGATEWAY_TOKEN}" \\\n  -d '{"model":"\${MODEL_ID}","max_tokens":1024,"messages":[{"role":"user","content":"Hello, world"}]}'`,
  };
  return (
    <LayerCard>
      <LayerCard.Secondary>API 示例</LayerCard.Secondary>
      <LayerCard.Primary className="grid gap-3">
        <Tabs variant="segmented" tabs={[{ value: "openai", label: "OpenAI 协议" }, { value: "compat", label: "OpenAI 兼容模式" }, { value: "anthropic", label: "Anthropic 协议" }]} value={protocol} onValueChange={setProtocol} />
        <pre className="overflow-x-auto rounded-md bg-kumo-base p-4 text-base"><code>{examples[protocol]}</code></pre>
      </LayerCard.Primary>
    </LayerCard>
  );
}
