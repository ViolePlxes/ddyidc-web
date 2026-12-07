import { ScopedTable as Table } from '../../../shared/components/ScopedTable';
import { Dialog } from '../../../shared/components/Dialog';
import { Banner, Button, Input, LayerCard } from '@cloudflare/kumo';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { adminRequest, type ApiEnvelope, getApiMessage } from '../../../shared/api/request';
import { PageState } from '../../../shared/components/PageState';

interface ReconcileException {
  id: string;
  runId: string;
  channel: string;
  kind: string;
  outTradeNo: string;
  channelTradeNo: string;
  localAmount: number;
  channelAmount: number;
  localStatus: string;
  channelStatus: string;
  status: string;
  note: string;
  createdAt: string;
}

interface ReconcilePage {
  items: ReconcileException[];
  total: number;
  page: number;
  pageSize: number;
}

const kinds: Record<string, string> = {
  local_only: '本地有渠道无',
  channel_only: '渠道有本地无',
  amount_mismatch: '金额不一致',
  status_mismatch: '状态不一致',
  payment_without_order: '支付已成功订单未支付',
  order_without_payment: '订单已支付无渠道流水',
  order_without_bill: '已支付但无账单行',
};

const channels: Record<string, string> = { wechat: '微信支付', alipay: '支付宝', local: '本地巡检' };

function money(cents: number) {
  return `¥${(cents / 100).toFixed(2)}`;
}

export function AdminFinanceReconcile() {
  const [runId, setRunId] = useState('');
  const [status, setStatus] = useState<'open' | 'resolved'>('open');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ReconcileException>();
  const [note, setNote] = useState('');
  const client = useQueryClient();

  const query = useQuery({
    queryKey: ['admin', 'finance-reconcile', runId, status, page],
    queryFn: async () =>
      (
        await adminRequest.get<ApiEnvelope<ReconcilePage>>('/finance/reconcile/exceptions', {
          params: { runId: runId.trim(), status, page, pageSize: 50 },
        })
      ).data.data,
  });

  const resolve = useMutation({
    mutationFn: async () => {
      if (!selected || !note.trim()) throw new Error('请填写处理说明');
      await adminRequest.post(`/finance/reconcile/exceptions/${selected.id}/resolve`, { note: note.trim() });
    },
    onSuccess: async () => {
      setSelected(undefined);
      setNote('');
      await client.invalidateQueries({ queryKey: ['admin', 'finance-reconcile'] });
    },
  });

  const rows = query.data?.items ?? [];
  const total = query.data?.total ?? 0;

  return (
    <LayerCard>
      <LayerCard.Secondary>
        <h2>财务对账</h2>
      </LayerCard.Secondary>
      <LayerCard.Primary className="grid gap-4">
        <p>渠道对账单与本地支付流水比对，以及每日本地一致性巡检发现的差异都在这里。销账会记录操作人和说明，不会修改任何订单或支付数据。</p>
        <div className="flex flex-wrap items-end gap-3">
          <Input label="批次号" value={runId} maxLength={40} placeholder="留空查看全部批次" onChange={event => { setRunId(event.target.value); setPage(1); }} />
          <Button variant={status === 'open' ? 'primary' : 'secondary'} onClick={() => { setStatus('open'); setPage(1); }}>待处理</Button>
          <Button variant={status === 'resolved' ? 'primary' : 'secondary'} onClick={() => { setStatus('resolved'); setPage(1); }}>已处理</Button>
        </div>
        {resolve.error ? <Banner variant="error" title="销账失败" description={getApiMessage(resolve.error)} /> : null}
        <PageState
          loading={query.isLoading}
          error={query.error ? getApiMessage(query.error) : null}
          empty={!query.isLoading && !query.error && rows.length === 0}
          emptyTitle="没有对账差异"
          emptyDescription="当前筛选条件下没有待处理的差异。"
        >
          <Table tableId="apps/admin/views/FinanceReconcile.tsx:1">
            <Table.Header>
              <Table.Row>
                {['差异类型', '批次 / 渠道', '交易号', '本地金额', '渠道金额', '状态', '时间', '操作'].map(label => (
                  <Table.Head key={label}>{label}</Table.Head>
                ))}
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {rows.map(row => (
                <Table.Row key={row.id}>
                  <Table.Cell><span className="text-sm">{kinds[row.kind] ?? row.kind}</span></Table.Cell>
                  <Table.Cell>
                    <div className="text-sm">{channels[row.channel] ?? row.channel}</div>
                    <div className="text-sm text-kumo-subtle">{row.runId}</div>
                  </Table.Cell>
                  <Table.Cell>
                    <div className="break-all text-sm">{row.outTradeNo || '—'}</div>
                    {row.channelTradeNo ? <div className="break-all text-sm text-kumo-subtle">{row.channelTradeNo}</div> : null}
                  </Table.Cell>
                  <Table.Cell>{money(row.localAmount)}</Table.Cell>
                  <Table.Cell>{money(row.channelAmount)}</Table.Cell>
                  <Table.Cell>
                    <div className="text-sm">{row.localStatus || '—'} / {row.channelStatus || '—'}</div>
                    {row.note ? <div className="text-sm text-kumo-subtle">{row.note}</div> : null}
                  </Table.Cell>
                  <Table.Cell>{row.createdAt.replace('T', ' ').slice(0, 19)}</Table.Cell>
                  <Table.Cell>
                    <Button
                      variant="secondary"
                      disabled={row.status !== 'open'}
                      onClick={() => { resolve.reset(); setNote(''); setSelected(row); }}
                    >
                      标记已处理
                    </Button>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
          {total > 50 ? (
            <div className="flex items-center justify-end gap-2">
              <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(value => Math.max(1, value - 1))}>上一页</Button>
              <span className="text-sm text-kumo-subtle">第 {page} 页 / 共 {Math.ceil(total / 50)} 页</span>
              <Button variant="secondary" disabled={page * 50 >= total} onClick={() => setPage(value => value + 1)}>下一页</Button>
            </div>
          ) : null}
        </PageState>
      </LayerCard.Primary>
      <Dialog.Root open={Boolean(selected)} onOpenChange={open => { if (!open && !resolve.isPending) setSelected(undefined); }}>
        <Dialog className="grid gap-4 p-8"><Dialog.Title>标记对账差异已处理</Dialog.Title>
        <div className="grid gap-3">
          <p className="text-sm text-kumo-subtle">
            {selected ? `${kinds[selected.kind] ?? selected.kind} · 交易号 ${selected.outTradeNo} · 本地 ${money(selected.localAmount)} / 渠道 ${money(selected.channelAmount)}` : ''}
          </p>
          <Input label="处理说明" value={note} maxLength={200} onChange={event => setNote(event.target.value)} />
          {resolve.error ? <Banner variant="error" title="销账失败" description={getApiMessage(resolve.error)} /> : null}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setSelected(undefined)}>取消</Button>
            <Button disabled={!note.trim() || resolve.isPending} onClick={() => resolve.mutate()}>确认处理</Button>
          </div>
        </div>
        </Dialog>
      </Dialog.Root>
    </LayerCard>
  );
}
