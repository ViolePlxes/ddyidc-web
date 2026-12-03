import { Badge, Banner, Button, Input, LayerCard, Switch, Text } from "@cloudflare/kumo";
import { ScopedTable as Table } from "../../../shared/components/ScopedTable";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { aiAdminApi, type AiPlan, type AiReconcileResult, type AiSettings } from "../../../shared/api/ai";
import { getApiMessage } from "../../../shared/api/request";
import { ConfirmAction } from "../../../shared/components/ConfirmAction";
import { Dialog } from "../../../shared/components/Dialog";
import { PageHeader } from "../../../shared/components/PageHeader";
import { PageState } from "../../../shared/components/PageState";
import { Tabs } from "../../../shared/components/Tabs";

function accountBadge(status: number) {
  if (status === 1) return <Badge variant="success">正常</Badge>;
  if (status === 2) return <Badge variant="warning">欠费停用</Badge>;
  if (status === 3) return <Badge variant="error">手动停用</Badge>;
  return <Badge>未开通</Badge>;
}

function formatTokens(value: number): string {
  if (!value) return "0";
  if (value >= 100_000_000) return `${(value / 100_000_000).toFixed(2)} 亿`;
  if (value >= 10_000) return `${(value / 10_000).toFixed(2)} 万`;
  return String(value);
}

export function AiAdmin() {
  const [tab, setTab] = useState("accounts");
  return (
    <div className="grid gap-6">
      <PageHeader title="AI 服务管理" description="开通客户、配置上游与套餐、对账并对账单发起扣款。" />
      <Tabs
        tabs={[
          { value: "accounts", label: "客户账户" },
          { value: "plans", label: "套餐" },
          { value: "settings", label: "接入设置" },
          { value: "billing", label: "对账与账单" },
        ]}
        value={tab}
        onValueChange={setTab}
      />
      {tab === "accounts" ? <AccountsTab /> : null}
      {tab === "plans" ? <PlansTab /> : null}
      {tab === "settings" ? <SettingsTab /> : null}
      {tab === "billing" ? <BillingTab /> : null}
    </div>
  );
}

function AccountsTab() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["admin", "ai", "accounts"], queryFn: () => aiAdminApi.accounts(1) });
  const plans = useQuery({ queryKey: ["admin", "ai", "plans"], queryFn: aiAdminApi.plans });
  const refresh = () => client.invalidateQueries({ queryKey: ["admin", "ai"] });

  const [open, setOpen] = useState(false);
  const [uid, setUid] = useState("");
  const [planId, setPlanId] = useState("");
  const [quotaMonth, setQuotaMonth] = useState("");
  const [note, setNote] = useState("");

  const openAccount = useMutation({
    mutationFn: () =>
      aiAdminApi.openAccount({
        uid: Number(uid),
        planId: Number(planId),
        quotaMonth: quotaMonth.trim() ? Number(quotaMonth) : null,
        note: note.trim(),
      }),
    onSuccess: async () => {
      setOpen(false);
      setUid("");
      setQuotaMonth("");
      setNote("");
      await refresh();
    },
  });
  const update = useMutation({
    mutationFn: (input: { uid: string; body: { status?: number; quotaMonth?: number } }) => aiAdminApi.updateAccount(input.uid, input.body),
    onSuccess: refresh,
  });
  const reset = useMutation({ mutationFn: (id: string) => aiAdminApi.resetAccount(id), onSuccess: refresh });
  const close = useMutation({ mutationFn: (id: string) => aiAdminApi.closeAccount(id), onSuccess: refresh });

  return (
    <LayerCard>
      <LayerCard.Secondary>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>客户账户</span>
          <Button onClick={() => { openAccount.reset(); setOpen(true); }}>开通客户</Button>
        </div>
      </LayerCard.Secondary>
      <LayerCard.Primary className="grid gap-4">
        {update.error ? <Banner variant="error" title={getApiMessage(update.error)} /> : null}
        {reset.error ? <Banner variant="error" title={getApiMessage(reset.error)} /> : null}
        {close.error ? <Banner variant="error" title={getApiMessage(close.error)} /> : null}
        <PageState loading={query.isLoading} error={query.error ? getApiMessage(query.error) : null} empty={!query.isLoading && !query.data?.list.length} emptyTitle="还没有开通任何客户">
          <div className="overflow-x-auto">
            <Table tableId="apps/admin/ai/index.tsx:1">
              <Table.Header variant="compact">
                <Table.Row>
                  <Table.Head>客户 ID</Table.Head>
                  <Table.Head>套餐</Table.Head>
                  <Table.Head>本月 / 额度</Table.Head>
                  <Table.Head>Key</Table.Head>
                  <Table.Head>状态</Table.Head>
                  <Table.Head>操作</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {query.data?.list.map(account => (
                  <Table.Row key={account.id}>
                    <Table.Cell>{account.uid}</Table.Cell>
                    <Table.Cell>{account.planName || "—"}</Table.Cell>
                    <Table.Cell>{formatTokens(account.quotaUsed)} / {account.quotaMonth ? formatTokens(account.quotaMonth) : "不限"}</Table.Cell>
                    <Table.Cell>{account.keyCount}</Table.Cell>
                    <Table.Cell>{accountBadge(account.status)}</Table.Cell>
                    <Table.Cell>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" loading={reset.isPending} onClick={() => reset.mutate(account.uid)}>重置额度</Button>
                        {account.status === 1 ? (
                          <Button variant="secondary" loading={update.isPending} onClick={() => update.mutate({ uid: account.uid, body: { status: 3 } })}>停用</Button>
                        ) : (
                          <Button variant="secondary" loading={update.isPending} onClick={() => update.mutate({ uid: account.uid, body: { status: 1 } })}>恢复</Button>
                        )}
                        <ConfirmAction title="关闭 AI 服务" description="关闭后立即停止上游 Key，历史账单与用量保留，可重新开通。" loading={close.isPending} onConfirm={() => close.mutate(account.uid)}>关闭</ConfirmAction>
                      </div>
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </div>
        </PageState>
      </LayerCard.Primary>

      <Dialog.Root open={open} onOpenChange={value => { if (!openAccount.isPending) { setOpen(value); if (!value) openAccount.reset(); } }}>
        <Dialog className="grid gap-4 p-8">
          <Dialog.Title>为客户开通 AI 服务</Dialog.Title>
          <Dialog.Description>开通会同时创建上游 Key 与月度限额，返回的 Key 明文只显示一次。</Dialog.Description>
          <Input label="客户 ID" type="number" value={uid} onChange={event => setUid(event.target.value)} />
          <div className="grid gap-2">
            <span className="text-base text-kumo-subtle">套餐</span>
            <div className="flex flex-wrap gap-2">
              {plans.data?.map(plan => (
                <Button key={plan.id} variant={planId === plan.id ? "primary" : "secondary"} aria-pressed={planId === plan.id} onClick={() => setPlanId(plan.id)}>{plan.name}</Button>
              ))}
              {!plans.data?.length ? <Text variant="secondary">请先在「套餐」里创建套餐</Text> : null}
            </div>
          </div>
          <Input label="月度额度覆盖（可选，留空用套餐额度）" type="number" value={quotaMonth} onChange={event => setQuotaMonth(event.target.value)} />
          <Input label="备注（可选）" value={note} onChange={event => setNote(event.target.value)} />
          {openAccount.error ? <Banner variant="error" title={getApiMessage(openAccount.error)} /> : null}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={openAccount.isPending} onClick={() => setOpen(false)}>取消</Button>
            <Button loading={openAccount.isPending} disabled={!uid || !planId} onClick={() => openAccount.mutate()}>开通</Button>
          </div>
        </Dialog>
      </Dialog.Root>
    </LayerCard>
  );
}

function PlansTab() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["admin", "ai", "plans"], queryFn: aiAdminApi.plans });
  const [editing, setEditing] = useState<Partial<AiPlan> | null>(null);
  const [name, setName] = useState("");
  const [monthlyTokens, setMonthlyTokens] = useState("0");
  const [price, setPrice] = useState("0");
  const [overPrice, setOverPrice] = useState("0");
  const [scope, setScope] = useState("");
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    if (!editing) return;
    setName(editing.name ?? "");
    setMonthlyTokens(String(editing.monthlyTokens ?? 0));
    setPrice(String(editing.price ?? "0"));
    setOverPrice(String(editing.overPricePer1k ?? "0"));
    setScope((editing.modelScope ?? []).join(","));
    setEnabled(editing.status ?? true);
  }, [editing]);

  const save = useMutation({
    mutationFn: () =>
      aiAdminApi.savePlan({
        id: editing?.id,
        name: name.trim(),
        monthlyTokens: Number(monthlyTokens) || 0,
        price: price.trim() || "0",
        overPricePer1k: overPrice.trim() || "0",
        modelScope: scope.split(/[\s,，]+/).map(item => item.trim()).filter(Boolean),
        status: enabled,
        sort: editing?.sort ?? 0,
      }),
    onSuccess: async () => {
      setEditing(null);
      await client.invalidateQueries({ queryKey: ["admin", "ai", "plans"] });
      await client.invalidateQueries({ queryKey: ["ai", "plans"] });
    },
  });
  const remove = useMutation({ mutationFn: (id: string) => aiAdminApi.deletePlan(id), onSuccess: () => client.invalidateQueries({ queryKey: ["admin", "ai", "plans"] }) });

  return (
    <LayerCard>
      <LayerCard.Secondary>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>套餐</span>
          <Button onClick={() => { save.reset(); setEditing({}); }}>新建套餐</Button>
        </div>
      </LayerCard.Secondary>
      <LayerCard.Primary className="grid gap-4">
        {remove.error ? <Banner variant="error" title={getApiMessage(remove.error)} /> : null}
        <PageState loading={query.isLoading} error={query.error ? getApiMessage(query.error) : null} empty={!query.isLoading && !query.data?.length} emptyTitle="还没有套餐">
          <div className="overflow-x-auto">
            <Table tableId="apps/admin/ai/index.tsx:2">
              <Table.Header variant="compact">
                <Table.Row>
                  <Table.Head>名称</Table.Head>
                  <Table.Head>月额度</Table.Head>
                  <Table.Head>月费</Table.Head>
                  <Table.Head>超额 / 1k tokens</Table.Head>
                  <Table.Head>模型范围</Table.Head>
                  <Table.Head>状态</Table.Head>
                  <Table.Head>操作</Table.Head>
                </Table.Row>
              </Table.Header>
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
                        <ConfirmAction title="删除套餐" description="仍有账户使用的套餐无法删除，请先迁移。" loading={remove.isPending} onConfirm={() => remove.mutate(plan.id)}>删除</ConfirmAction>
                      </div>
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </div>
        </PageState>
      </LayerCard.Primary>

      <Dialog.Root open={Boolean(editing)} onOpenChange={value => { if (!save.isPending) { if (!value) setEditing(null); } }}>
        <Dialog className="grid gap-4 p-8">
          <Dialog.Title>{editing?.id ? "编辑套餐" : "新建套餐"}</Dialog.Title>
          <Input label="名称" value={name} onChange={event => setName(event.target.value)} />
          <Input label="每月 token 额度（0 表示不限）" type="number" value={monthlyTokens} onChange={event => setMonthlyTokens(event.target.value)} />
          <Input label="月费（元）" type="number" step="0.01" value={price} onChange={event => setPrice(event.target.value)} />
          <Input label="超额单价（元 / 1k tokens）" type="number" step="0.000001" value={overPrice} onChange={event => setOverPrice(event.target.value)} />
          <Input label="模型范围（上游 modelId，逗号分隔，留空表示全部）" value={scope} onChange={event => setScope(event.target.value)} />
          <div className="flex flex-wrap gap-4"><Switch label="上架" checked={enabled} onCheckedChange={setEnabled} /></div>
          {save.error ? <Banner variant="error" title={getApiMessage(save.error)} /> : null}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={save.isPending} onClick={() => setEditing(null)}>取消</Button>
            <Button loading={save.isPending} disabled={!name.trim()} onClick={() => save.mutate()}>保存</Button>
          </div>
        </Dialog>
      </Dialog.Root>
    </LayerCard>
  );
}

function SettingsTab() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["admin", "ai", "settings"], queryFn: aiAdminApi.settings });
  const [form, setForm] = useState<Partial<AiSettings>>({});
  const [ak, setAk] = useState("");
  const [sk, setSk] = useState("");
  const [modelMap, setModelMap] = useState("{}");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!query.data) return;
    setForm(query.data);
    setModelMap(JSON.stringify(query.data.modelMap ?? {}, null, 2));
  }, [query.data]);

  const patch = <K extends keyof AiSettings>(key: K, value: AiSettings[K]) =>
    setForm(current => ({ ...current, [key]: value }));
  const save = useMutation({
    mutationFn: () => {
      let modelMapValue: Record<string, string>;
      try {
        modelMapValue = JSON.parse(modelMap || "{}") as Record<string, string>;
      } catch {
        throw new Error("模型映射不是合法 JSON");
      }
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
        modelMap: modelMapValue,
      };
      if (ak.trim() || sk.trim()) {
        payload.ak = ak.trim();
        payload.sk = sk.trim();
      }
      return aiAdminApi.saveSettings(payload);
    },
    onSuccess: async () => {
      setAk("");
      setSk("");
      setNotice("设置已保存");
      setError(null);
      await client.invalidateQueries({ queryKey: ["admin", "ai"] });
      await client.invalidateQueries({ queryKey: ["public", "ai", "available"] });
    },
    onError: err => {
      setNotice(null);
      setError(getApiMessage(err));
    },
  });

  return (
    <LayerCard>
      <LayerCard.Secondary>接入设置</LayerCard.Secondary>
      <LayerCard.Primary className="grid gap-4">
        <PageState loading={query.isLoading} error={query.error ? getApiMessage(query.error) : null}>
          <div className="grid gap-4 md:grid-cols-2">
            <Input label="上游管理 API" value={form.upstreamBaseUrl ?? ""} onChange={event => patch("upstreamBaseUrl", event.target.value)} />
            <Input label="推理入口 Base URL" placeholder="https://api.edgecloudapp.com/v2/llm" value={form.inferBaseUrl ?? ""} onChange={event => patch("inferBaseUrl", event.target.value)} />
            <Input label="推理路径" placeholder="/openai/chat/completions" value={form.inferPath ?? ""} onChange={event => patch("inferPath", event.target.value)} />
            <Input label="鉴权头" value={form.inferAuthHeader ?? "Authorization"} onChange={event => patch("inferAuthHeader", event.target.value)} />
            <Input label="鉴权前缀" value={form.inferAuthPrefix ?? "Bearer "} onChange={event => patch("inferAuthPrefix", event.target.value)} />
            <Input label="上游 QPS（1-100）" type="number" value={String(form.upstreamQps ?? 1)} onChange={event => patch("upstreamQps", Number(event.target.value))} />
            <Input label="加价倍率（0.1-100）" value={form.markup ?? "1.0000"} onChange={event => patch("markup", event.target.value)} />
            <Input label="日志保留天数" type="number" value={String(form.logRetentionDays ?? 90)} onChange={event => patch("logRetentionDays", Number(event.target.value))} />
            <Input label="新 AccessKey（留空不修改）" type="password" value={ak} onChange={event => setAk(event.target.value)} placeholder={form.akMasked || "未配置"} autoComplete="off" />
            <Input label="新 SecretKey（留空不修改）" type="password" value={sk} onChange={event => setSk(event.target.value)} placeholder={form.hasCredentials ? "已配置" : "未配置"} autoComplete="off" />
          </div>
          <div className="flex flex-wrap gap-6">
            <Switch label="启用 AI 服务" checked={Boolean(form.enabled)} onCheckedChange={value => patch("enabled", value)} />
            <Switch label="允许超额计费" checked={Boolean(form.overageEnabled)} onCheckedChange={value => patch("overageEnabled", value)} />
          </div>
          <label className="grid gap-2">
            <span className="text-base text-kumo-subtle">模型映射（客户模型名 → 上游 modelId）</span>
            <textarea className="min-h-32 w-full rounded-md border border-kumo-line bg-kumo-base p-3 font-mono text-base" value={modelMap} onChange={event => setModelMap(event.target.value)} spellCheck={false} />
          </label>
          <Text variant="secondary">未配置推理入口时 /v1 调用返回 503；签名与 Key 管理不受影响。</Text>
          {notice ? <Banner title={notice} /> : null}
          {error ? <Banner variant="error" title={error} /> : null}
          <div><Button loading={save.isPending} onClick={() => save.mutate()}>保存设置</Button></div>
        </PageState>
      </LayerCard.Primary>
    </LayerCard>
  );
}

function BillingTab() {
  const client = useQueryClient();
  const [uid, setUid] = useState("");
  const [result, setResult] = useState<AiReconcileResult | null>(null);
  const bills = useQuery({ queryKey: ["admin", "ai", "bills", uid], queryFn: () => aiAdminApi.bills(uid ? { uid } : {}) });
  const reconcile = useMutation({ mutationFn: aiAdminApi.reconcile, onSuccess: setResult });
  const charge = useMutation({ mutationFn: (id: string) => aiAdminApi.chargeBill(id), onSuccess: () => client.invalidateQueries({ queryKey: ["admin", "ai", "bills"] }) });

  return (
    <div className="grid gap-6">
      <LayerCard>
        <LayerCard.Secondary>上游对账</LayerCard.Secondary>
        <LayerCard.Primary className="grid gap-4">
          <Text variant="secondary">拉取上游全量 Key 与本地比对：上游有本地无说明有人绕过平台建 Key，本地有上游无说明 Key 已失效。</Text>
          <div><Button loading={reconcile.isPending} onClick={() => reconcile.mutate()}>立即对账</Button></div>
          {reconcile.error ? <Banner variant="error" title={getApiMessage(reconcile.error)} /> : null}
          {result ? (
            <div className="grid gap-2">
              <Text>上游 {result.upstreamTotal} 个 / 本地 {result.localTotal} 个，结果：{result.status === "ok" ? "一致" : "存在差异"}</Text>
              {result.upstreamOnly.length ? <Banner title={`上游多出 ${result.upstreamOnly.length} 个 Key`} description={result.upstreamOnly.map(item => `${item.name ?? ""} ${item.upstreamKeyId ?? ""}${item.managed ? "" : "（非平台创建）"}`).join("；")} /> : null}
              {result.localOnly.length ? <Banner variant="alert" title={`本地多出 ${result.localOnly.length} 个 Key`} description={result.localOnly.map(item => `${item.name ?? ""}（客户 ${item.uid ?? ""}）`).join("；")} /> : null}
            </div>
          ) : null}
        </LayerCard.Primary>
      </LayerCard>

      <LayerCard>
        <LayerCard.Secondary>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>账单</span>
            <div className="flex items-center gap-2">
              <Input label="客户 ID（可选）" value={uid} onChange={event => setUid(event.target.value.replace(/[^0-9]/g, ""))} />
            </div>
          </div>
        </LayerCard.Secondary>
        <LayerCard.Primary className="grid gap-4">
          {charge.error ? <Banner variant="error" title={getApiMessage(charge.error)} /> : null}
          <PageState loading={bills.isLoading} error={bills.error ? getApiMessage(bills.error) : null} empty={!bills.isLoading && !bills.data?.length} emptyTitle="暂无账单">
            <div className="overflow-x-auto">
              <Table tableId="apps/admin/ai/index.tsx:3">
                <Table.Header variant="compact">
                  <Table.Row>
                    <Table.Head>客户</Table.Head>
                    <Table.Head>账期</Table.Head>
                    <Table.Head>类型</Table.Head>
                    <Table.Head>金额</Table.Head>
                    <Table.Head>状态</Table.Head>
                    <Table.Head>操作</Table.Head>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {bills.data?.map(bill => (
                    <Table.Row key={bill.id}>
                      <Table.Cell>{bill.uid}</Table.Cell>
                      <Table.Cell>{bill.period}</Table.Cell>
                      <Table.Cell>{bill.billType === "plan" ? "套餐月费" : "超额用量"}</Table.Cell>
                      <Table.Cell>¥{Number(bill.amount).toFixed(2)}</Table.Cell>
                      <Table.Cell>{bill.status === "charged" ? <Badge variant="success">已扣款</Badge> : bill.status === "failed" ? <Badge variant="error">扣款失败</Badge> : <Badge variant="warning">待扣款</Badge>}</Table.Cell>
                      <Table.Cell>
                        <Button variant="secondary" disabled={bill.status === "charged"} loading={charge.isPending} onClick={() => charge.mutate(bill.id)}>重试扣款</Button>
                      </Table.Cell>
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
