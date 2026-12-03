import { Input, LayerCard, Text } from "@cloudflare/kumo";
import { Badge } from "../../../shared/components/Badge";
import { ScopedTable as Table } from "../../../shared/components/ScopedTable";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { aiAdminApi } from "../../../shared/api/ai";
import { getApiMessage } from "../../../shared/api/request";
import { PageState } from "../../../shared/components/PageState";

export function ModelsSection() {
  const query = useQuery({ queryKey: ["admin", "ai", "models"], queryFn: aiAdminApi.models });
  const [keyword, setKeyword] = useState("");
  const rows = (query.data ?? []).filter(model =>
    !keyword.trim() || model.modelId.includes(keyword.trim()) || model.name.includes(keyword.trim()) || model.publicName.includes(keyword.trim()));
  const mapped = (query.data ?? []).filter(model => model.mapped).length;
  return (
    <LayerCard>
      <LayerCard.Secondary>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>上游可用模型 · 已映射 {mapped}</span>
          <Input label="搜索模型" value={keyword} onChange={event => setKeyword(event.target.value)} />
        </div>
      </LayerCard.Secondary>
      <LayerCard.Primary className="grid gap-4">
        <Text variant="secondary">模型来自网宿边缘 AI 网关；在「模型配置」里把上游标识映射为客户调用名称，模型才会出现在客户的模型广场。</Text>
        <PageState loading={query.isLoading} error={query.error ? getApiMessage(query.error) : null} empty={!query.isLoading && rows.length === 0} emptyTitle="上游没有返回模型">
          <div className="overflow-x-auto">
            <Table tableId="apps/admin/ai/models.tsx:1">
              <Table.Header variant="compact">
                <Table.Row>
                  <Table.Head>模型名称</Table.Head>
                  <Table.Head>上游标识</Table.Head>
                  <Table.Head>类型</Table.Head>
                  <Table.Head>试用</Table.Head>
                  <Table.Head>调用名称</Table.Head>
                  <Table.Head>映射</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {rows.map(model => (
                  <Table.Row key={model.modelId}>
                    <Table.Cell>{model.name || model.modelId}</Table.Cell>
                    <Table.Cell><code>{model.modelId}</code></Table.Cell>
                    <Table.Cell>{model.application || "text"}</Table.Cell>
                    <Table.Cell>{model.trial ? <Badge variant="warning">试用</Badge> : <Badge variant="success">正式</Badge>}</Table.Cell>
                    <Table.Cell>{model.publicName || <span className="text-kumo-subtle">未映射</span>}</Table.Cell>
                    <Table.Cell>{model.mapped ? <Badge variant="success">已映射</Badge> : <Badge>—</Badge>}</Table.Cell>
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
