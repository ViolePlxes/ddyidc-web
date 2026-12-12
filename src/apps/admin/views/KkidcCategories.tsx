import { Banner, Button, Input } from "@cloudflare/kumo";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { adminRequest, type ApiEnvelope, getApiMessage } from "../../../shared/api/request";
import { PageState } from "../../../shared/components/PageState";

interface CategoryRow {
  cpuModelId: number;
  name: string;
  description: string;
  badgeText: string;
  badgeVariant: string;
  sort: number;
}

interface CategoryPayload {
  items: CategoryRow[];
  models: Array<{ cpuModelId: number; name: string }>;
}

type EditableRow = CategoryRow & { modelName: string };

// 可拆卸：机型分类可视化维护（对应后端 internal/product/modelcategory）。
// 内嵌在「商品管理 → 分组」的编辑区，只对 kkidc 供应商的分组渲染。
export function AdminKkidcCategories({ supplierId, groupId }: { supplierId: string; groupId?: string }) {
  const client = useQueryClient();
  const [rows, setRows] = useState<EditableRow[]>([]);

  const categories = useQuery({
    queryKey: ["admin", "model-categories", supplierId, groupId ?? ""],
    enabled: Boolean(supplierId),
    queryFn: async () =>
      (await adminRequest.get<ApiEnvelope<CategoryPayload>>(
        `/suppliers/${supplierId}/model-categories${groupId ? `?groupId=${groupId}` : ""}`,
      )).data.data,
  });

  // 机型清单来自三处并集：后台返回的清单、已保存的分类、以及当前在售商品快照。
  // 只靠后台清单时，若它只认识某一个商品的机型（例如只有 Xeon Gold #7），其余机型就配不到。
  const catalogModels = useQuery({
    queryKey: ["admin", "catalog-models"],
    staleTime: 60_000,
    queryFn: async () => {
      const found = new Map<number, string>();
      for (let page = 1; page <= 6; page += 1) {
        const response = await fetch(`/api/v1/products?pageSize=100&page=${page}`, { credentials: "same-origin" });
        if (!response.ok) break;
        const payload = await response.json() as { data?: { items?: Array<{ catalogSpec?: { modelId?: number; processorModel?: string } }> } };
        const items = payload.data?.items ?? [];
        if (!items.length) break;
        for (const item of items) {
          const spec = item.catalogSpec;
          if (!spec || typeof spec.modelId !== "number" || spec.modelId <= 0) continue;
          const label = (spec.processorModel ?? "").trim();
          if (!found.has(spec.modelId) || (label && !found.get(spec.modelId))) found.set(spec.modelId, label);
        }
        if (items.length < 100) break;
      }
      return Array.from(found.entries()).map(([cpuModelId, name]) => ({ cpuModelId, name }));
    },
  });

  useEffect(() => {
    if (!categories.data) return;
    const saved = new Map(categories.data.items.map((item) => [String(item.cpuModelId), item]));
    const merged = new Map<string, { cpuModelId: number; name: string }>();
    for (const model of categories.data.models) merged.set(String(model.cpuModelId), model);
    const catalogFallback = categories.data.models.length === 0;
    for (const model of catalogFallback ? catalogModels.data ?? [] : []) {
      const key = String(model.cpuModelId);
      const existing = merged.get(key);
      if (!existing || (!existing.name.trim() && model.name)) merged.set(key, model);
    }
    // 分组范围内只保留该分组在售机型：已保存但本分组没有的机型不掺进来
    for (const item of categories.data.models.length === 0 ? categories.data.items : []) {
      const key = String(item.cpuModelId);
      if (!merged.has(key)) merged.set(key, { cpuModelId: item.cpuModelId, name: item.name || `机型 ${item.cpuModelId}` });
    }
    const models = Array.from(merged.values()).sort((left, right) => left.cpuModelId - right.cpuModelId);
    setRows(models.map((model) => {
      const item = saved.get(String(model.cpuModelId));
      return {
        cpuModelId: model.cpuModelId,
        modelName: model.name,
        name: item?.name ?? "",
        description: item?.description ?? "",
        badgeText: item?.badgeText ?? "",
        badgeVariant: item?.badgeVariant ?? "error",
        sort: item?.sort ?? 0,
      };
    }));
  }, [categories.data, catalogModels.data]);

  const save = useMutation({
    mutationFn: async () => {
      const items = rows.map((row) => ({
        cpuModelId: row.cpuModelId,
        name: row.name.trim(),
        description: row.description.trim(),
        badgeText: row.badgeText.trim(),
        badgeVariant: row.badgeVariant,
        sort: row.sort,
      }));
      await adminRequest.put(`/suppliers/${supplierId}/model-categories`, { items });
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["admin", "model-categories", supplierId] });
      await client.invalidateQueries({ queryKey: ["products"] });
    },
  });

  const update = (index: number, patch: Partial<EditableRow>) =>
    setRows((current) => current.map((row, position) => (position === index ? { ...row, ...patch } : row)));

  return (
    <div className="grid gap-4">
      <p className="text-sm text-kumo-subtle">分类只用于本站展示（订购页机型卡片上的标题、说明与热门角标），不会写回上游。留空表示该机型不分类。</p>
      {save.error ? <Banner variant="error" title="保存失败" description={getApiMessage(save.error)} /> : null}
      <PageState
        loading={categories.isLoading}
        error={categories.error ? getApiMessage(categories.error) : null}
        empty={Boolean(supplierId) && !categories.isLoading && rows.length === 0}
        emptyTitle="上游未返回机型"
        emptyDescription="先在供应商管理里同步一次商品信息再回来配置。"
      >
        <div className="grid gap-3">
          {rows.map((row, index) => (
            <div key={row.cpuModelId} className="grid gap-2 rounded-md border border-kumo-line p-3 sm:grid-cols-2">
              <span className="text-sm text-kumo-subtle sm:col-span-2">{row.modelName} · #{row.cpuModelId}</span>
              <Input label="分类名称" value={row.name} maxLength={16} placeholder="如 企业型" onChange={(event) => update(index, { name: event.target.value })} />
              <Input label="角标文字" value={row.badgeText} maxLength={16} placeholder="如 hot，可留空" onChange={(event) => update(index, { badgeText: event.target.value })} />
              <Input label="描述" value={row.description} maxLength={128} placeholder="订购页显示的一句话说明" onChange={(event) => update(index, { description: event.target.value })} />
              <Input label="排序" type="number" value={String(row.sort)} onChange={(event) => update(index, { sort: Number(event.target.value) || 0 })} />
            </div>
          ))}
        </div>
        <div className="flex justify-end pt-2">
          <Button variant="primary" loading={save.isPending} onClick={() => save.mutate()}>保存分类</Button>
        </div>
      </PageState>
    </div>
  );
}
