import { Button, Input, LayerCard, Text } from "@cloudflare/kumo";
import { Badge } from "../../../shared/components/Badge";
import { ScopedTable as Table } from "../../../shared/components/ScopedTable";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { aiAdminApi } from "../../../shared/api/ai";
import { getApiMessage } from "../../../shared/api/request";
import { PageState } from "../../../shared/components/PageState";
import { formatTokens } from "./shared";

export function LogsSection() {
  const [uid, setUid] = useState("");
  const [model, setModel] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["admin", "ai", "logs", uid, model, status, page],
    queryFn: () => aiAdminApi.logs({ uid: uid.trim() || undefined, model: model.trim() || undefined, status: status ? Number(status) : undefined, page }),
  });
  const filter = () => setPage(1);
  return (
    <LayerCard>
      <LayerCard.Secondary>请求日志</LayerCard.Secondary>
      <LayerCard.Primary className="grid gap-4">
        <div className="grid gap-3 md:grid-cols-4">
          <Input label="客户 ID" value={uid} onChange={event => setUid(event.target.value.replace(/[^0-9]/g, ""))} onKeyDown={event => { if (event.key === "Enter") filter(); }} />
          <Input label="模型" value={model} onChange={event => setModel(event.target.value)} placeholder="客户调用名称" onKeyDown={event => { if (event.key === "Enter") filter(); }} />
          <Input label="状态码" value={status} onChange={event => setStatus(event.target.value.replace(/[^0-9]/g, ""))} placeholder="如 200 / 429" onKeyDown={event => { if (event.key === "Enter") filter(); }} />
          <div className="flex items-end gap-2"><Button variant="secondary" onClick={filter}>查询</Button><Button variant="secondary" onClick={() => { setUid(""); setModel(""); setStatus(""); setPage(1); }}>重置</Button></div>
        </div>
        <PageState loading={query.isLoading} error={query.error ? getApiMessage(query.error) : null} empty={!query.isLoading && !query.data?.list.length} emptyTitle="没有匹配的请求">
          <div className="overflow-x-auto">
            <Table tableId="apps/admin/ai/logs.tsx:1">
              <Table.Header variant="compact">
                <Table.Row>
                  <Table.Head>时间</Table.Head><Table.Head>客户</Table.Head><Table.Head>模型</Table.Head><Table.Head>上游模型</Table.Head>
                  <Table.Head>状态</Table.Head><Table.Head>Token</Table.Head><Table.Head>耗时</Table.Head><Table.Head>计费</Table.Head><Table.Head>来源</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {query.data?.list.map(item => (
                  <Table.Row key={item.id}>
                    <Table.Cell>{new Date(item.createdAt).toLocaleString("zh-CN")}</Table.Cell>
                    <Table.Cell>{item.uid}</Table.Cell>
                    <Table.Cell>{item.model}</Table.Cell>
                    <Table.Cell>{item.upstreamModel}</Table.Cell>
                    <Table.Cell>{item.statusCode >= 400 ? <Badge variant="error">{item.statusCode}</Badge> : <Badge variant="success">{item.statusCode}</Badge>}</Table.Cell>
                    <Table.Cell>{formatTokens(item.totalTokens)}</Table.Cell>
                    <Table.Cell>{item.durationMs} ms</Table.Cell>
                    <Table.Cell>¥{Number(item.billed).toFixed(2)}</Table.Cell>
                    <Table.Cell>{item.usageSource === "upstream" ? "上游" : item.usageSource === "estimated" ? "估算" : "—"}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Text variant="secondary">共 {query.data?.total ?? 0} 条，第 {page} 页。</Text>
            <div className="flex gap-2">
              <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>上一页</Button>
              <Button variant="secondary" disabled={!query.data || page * 20 >= query.data.total} onClick={() => setPage(page + 1)}>下一页</Button>
            </div>
          </div>
        </PageState>
      </LayerCard.Primary>
    </LayerCard>
  );
}
