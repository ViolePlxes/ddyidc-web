import { Banner, Button, Input, LayerCard, Text } from "@cloudflare/kumo";
import { Badge } from "../../../shared/components/Badge";
import { ScopedTable as Table } from "../../../shared/components/ScopedTable";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { aiAdminApi, type AiKey } from "../../../shared/api/ai";
import { getApiMessage } from "../../../shared/api/request";
import { ConfirmAction } from "../../../shared/components/ConfirmAction";
import { Dialog } from "../../../shared/components/Dialog";
import { PageState } from "../../../shared/components/PageState";
import { accountBadge, dateText, formatTokens } from "./shared";

export function TokensSection() {
  const client = useQueryClient();
  const accounts = useQuery({ queryKey: ["admin", "ai", "accounts"], queryFn: () => aiAdminApi.accounts(1) });
  const plans = useQuery({ queryKey: ["admin", "ai", "plans"], queryFn: aiAdminApi.plans });
  const [uid, setUid] = useState("");
  const [openAccount, setOpenAccount] = useState(false);
  const [newUid, setNewUid] = useState("");
  const [planId, setPlanId] = useState("");
  const [quotaMonth, setQuotaMonth] = useState("");
  const [note, setNote] = useState("");
  const [openKey, setOpenKey] = useState(false);
  const [keyName, setKeyName] = useState("");
  const [plaintext, setPlaintext] = useState("");

  const selected = uid.trim();
  const keys = useQuery({ queryKey: ["admin", "ai", "keys", selected], queryFn: () => aiAdminApi.keys(selected), enabled: Boolean(selected) });
  const refresh = () => client.invalidateQueries({ queryKey: ["admin", "ai"] });

  const open = useMutation({
    mutationFn: () => aiAdminApi.openAccount({ uid: Number(newUid), planId: Number(planId), quotaMonth: quotaMonth.trim() ? Number(quotaMonth) : null, note: note.trim() }),
    onSuccess: async result => {
      setOpenAccount(false);
      setNewUid(""); setQuotaMonth(""); setNote("");
      setPlaintext(result.key?.plaintext ?? "");
      setUid(result.account.uid);
      await refresh();
    },
  });
  const createKey = useMutation({
    mutationFn: () => aiAdminApi.createKey({ uid: selected, name: keyName.trim() || "默认令牌" }),
    onSuccess: async result => { setOpenKey(false); setKeyName(""); setPlaintext(result.plaintext); await refresh(); },
  });
  const toggle = useMutation({ mutationFn: (key: AiKey) => aiAdminApi.updateKey(selected, key.id, { status: key.status === 1 ? 0 : 1 }), onSuccess: refresh });
  const remove = useMutation({ mutationFn: (key: AiKey) => aiAdminApi.deleteKey(selected, key.id), onSuccess: refresh });

  return (
    <div className="grid gap-6">
      <LayerCard>
        <LayerCard.Secondary>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>客户账户</span>
            <Button onClick={() => { open.reset(); setOpenAccount(true); }}>开通客户</Button>
          </div>
        </LayerCard.Secondary>
        <LayerCard.Primary className="grid gap-4">
          <PageState loading={accounts.isLoading} error={accounts.error ? getApiMessage(accounts.error) : null} empty={!accounts.isLoading && !accounts.data?.list.length} emptyTitle="还没有开通任何客户">
            <div className="overflow-x-auto">
              <Table tableId="apps/admin/ai/tokens.tsx:1">
                <Table.Header variant="compact">
                  <Table.Row><Table.Head>客户</Table.Head><Table.Head>套餐</Table.Head><Table.Head>本月/额度</Table.Head><Table.Head>令牌</Table.Head><Table.Head>状态</Table.Head><Table.Head>操作</Table.Head></Table.Row>
                </Table.Header>
                <Table.Body>
                  {accounts.data?.list.map(account => (
                    <Table.Row key={account.uid}>
                      <Table.Cell>{account.uid}</Table.Cell>
                      <Table.Cell>{account.planName || "—"}</Table.Cell>
                      <Table.Cell>{formatTokens(account.quotaUsed)} / {account.quotaMonth ? formatTokens(account.quotaMonth) : "不限"}</Table.Cell>
                      <Table.Cell>{account.keyCount}</Table.Cell>
                      <Table.Cell>{accountBadge(account.status)}</Table.Cell>
                      <Table.Cell><Button variant="secondary" onClick={() => setUid(account.uid)}>管理令牌</Button></Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table>
            </div>
          </PageState>
        </LayerCard.Primary>
      </LayerCard>

      <LayerCard>
        <LayerCard.Secondary>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>令牌管理{selected ? ` · 客户 ${selected}` : ""}</span>
            <Button variant="secondary" disabled={!selected} onClick={() => { createKey.reset(); setOpenKey(true); }}>创建令牌</Button>
          </div>
        </LayerCard.Secondary>
        <LayerCard.Primary className="grid gap-4">
          <Input label="按客户 ID 查询" value={uid} onChange={event => setUid(event.target.value.replace(/[^0-9]/g, ""))} placeholder="选择上方客户或直接输入客户 ID" />
          {toggle.error ? <Banner variant="error" title={getApiMessage(toggle.error)} /> : null}
          {remove.error ? <Banner variant="error" title={getApiMessage(remove.error)} /> : null}
          {!selected ? <Text variant="secondary">先选择客户，再查看或创建令牌。</Text> : (
            <PageState loading={keys.isLoading} error={keys.error ? getApiMessage(keys.error) : null} empty={!keys.isLoading && !keys.data?.length} emptyTitle="该客户还没有令牌">
              <div className="overflow-x-auto">
                <Table tableId="apps/admin/ai/tokens.tsx:2">
                  <Table.Header variant="compact">
                    <Table.Row><Table.Head>名称</Table.Head><Table.Head>令牌</Table.Head><Table.Head>状态</Table.Head><Table.Head>过期</Table.Head><Table.Head>最近调用</Table.Head><Table.Head>操作</Table.Head></Table.Row>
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
                            <ConfirmAction title="删除令牌" description="删除后立即失效，上游令牌同步删除。" loading={remove.isPending} onConfirm={() => remove.mutate(key)}>删除</ConfirmAction>
                          </div>
                        </Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table>
              </div>
            </PageState>
          )}
        </LayerCard.Primary>
      </LayerCard>

      <Dialog.Root open={openAccount} onOpenChange={value => { if (!open.isPending) { setOpenAccount(value); if (!value) open.reset(); } }}>
        <Dialog className="grid gap-4 p-8">
          <Dialog.Title>为客户开通边缘 AI</Dialog.Title>
          <Dialog.Description>会同时创建上游令牌与月度限额，令牌明文只显示一次。</Dialog.Description>
          <Input label="客户 ID" type="number" value={newUid} onChange={event => setNewUid(event.target.value)} />
          <div className="grid gap-2">
            <span className="text-base text-kumo-subtle">套餐</span>
            <div className="flex flex-wrap gap-2">
              {plans.data?.map(plan => (
                <Button key={plan.id} variant={planId === plan.id ? "primary" : "secondary"} aria-pressed={planId === plan.id} onClick={() => setPlanId(plan.id)}>{plan.name}</Button>
              ))}
              {!plans.data?.length ? <Text variant="secondary">请先在「模型配置」里创建套餐</Text> : null}
            </div>
          </div>
          <Input label="额度覆盖（可选）" type="number" value={quotaMonth} onChange={event => setQuotaMonth(event.target.value)} />
          <Input label="备注（可选）" value={note} onChange={event => setNote(event.target.value)} />
          {open.error ? <Banner variant="error" title={getApiMessage(open.error)} /> : null}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={open.isPending} onClick={() => setOpenAccount(false)}>取消</Button>
            <Button loading={open.isPending} disabled={!newUid || !planId} onClick={() => open.mutate()}>开通</Button>
          </div>
        </Dialog>
      </Dialog.Root>

      <Dialog.Root open={openKey} onOpenChange={value => { if (!createKey.isPending) { setOpenKey(value); if (!value) createKey.reset(); } }}>
        <Dialog className="grid gap-4 p-8">
          <Dialog.Title>为客户创建令牌</Dialog.Title>
          <Dialog.Description>令牌默认一年有效，明文只显示一次。</Dialog.Description>
          <Input label="名称" value={keyName} onChange={event => setKeyName(event.target.value)} />
          {createKey.error ? <Banner variant="error" title={getApiMessage(createKey.error)} /> : null}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={createKey.isPending} onClick={() => setOpenKey(false)}>取消</Button>
            <Button loading={createKey.isPending} onClick={() => createKey.mutate()}>创建</Button>
          </div>
        </Dialog>
      </Dialog.Root>

      <Dialog.Root open={Boolean(plaintext)} onOpenChange={value => { if (!value) setPlaintext(""); }}>
        <Dialog className="grid gap-4 p-8">
          <Dialog.Title>令牌明文（仅显示一次）</Dialog.Title>
          <pre className="overflow-x-auto rounded-md bg-kumo-base p-4 text-base"><code>{plaintext}</code></pre>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => void navigator.clipboard?.writeText(plaintext)}>复制</Button>
            <Button onClick={() => setPlaintext("")}>我已保存</Button>
          </div>
        </Dialog>
      </Dialog.Root>
    </div>
  );
}
