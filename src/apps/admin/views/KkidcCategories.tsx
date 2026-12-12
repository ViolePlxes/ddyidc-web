// === 可拆卸：机型分类可视化维护（对应后端 internal/product/modelcategory）===
// 只列出 kkidc 供应商；删除本文件、AdminApp 里的路由/导航与后端 modelcategory 包即可卸载。
import { Banner, Button, Input, LayerCard, Select } from "@cloudflare/kumo";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { adminRequest, type ApiEnvelope, getApiMessage } from "../../../shared/api/request";
import { upstreamAdminApi, type UpstreamSupplier } from "../../../shared/api/upstreamAdmin";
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

export function AdminKkidcCategories() {
  const client = useQueryClient();
  const [supplierId, setSupplierId] = useState("");
  const [rows, setRows] = useState<EditableRow[]>([]);

  const suppliers = useQuery({ queryKey: ["admin", "upstream-suppliers"], queryFn: () => upstreamAdminApi.suppliers() });
  const kkidc = useMemo<UpstreamSupplier[]>(() => (suppliers.data ?? []).filter((item) => item.type === "kkidc"), [suppliers.data]);

  useEffect(() => {
    if (!supplierId && kkidc.length === 1) setSupplierId(kkidc[0]?.id ?? "");
  }, [kkidc, supplierId]);

  const categories = useQuery({
    queryKey: ["admin", "model-categories", supplierId],
    enabled: Boolean(supplierId),
    queryFn: async () =>
      (await adminRequest.get<ApiEnvelope<CategoryPayload>>(`/suppliers/${supplierId}/model-categories`)).data.data,
  });

  useEffect(() => {
    if (!categories.data) return;
    const saved = new Map(categories.data.items.map((item) => [String(item.cpuModelId), item]));
    const models = categories.data.models.length
      ? categories.data.models
      : categories.data.items.map((item) => ({ cpuModelId: item.cpuModelId, name: `机型 ${item.cpuModelId}` }));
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
  }, [categories.data]);

  const save = useMutation({
    mutationFn: async () => {
      const items = rows.map((row) => ({
        cpuModelId: row.cpuModelId,
        name: row.name.trim(),
        description: row.description.trim(),
        badgeText: row.badgeText.trim(),
        badgeVariant: row.badgeVariant.trim(),
        sort: row.sort,
      }));
      await adminRequest.put(`/suppliers/${supplierId}/model-categories`, { items });
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["admin", "model-categories", supplierId] });
    },
  });

  const update = (index: number, patch: Partial<EditableRow>) =>
    setRows((current) => current.map((row, position) => (position === index ? { ...row, ...patch } : row)));

  const options = Object.fromEntries(kkidc.map((item) => [item.id, `${item.name} · ${item.type}`]));

  return (
    <LayerCard>
      <LayerCard.Secondary><h2>kkidc 专属分类</h2></LayerCard.Secondary>
      <LayerCard.Primary className="grid gap-4">
        <p>分类只用于本站展示（订购页机型后面的标签与描述），不会写回上游。留空分类名称表示该机型暂不分类。</p>
        {kkidc.length === 0 ? <Banner title="没有 kkidc 供应商" description="该功能只对 kkidc 供应商开放。" /> : null}
        {kkidc.length > 0 ? (
          <Select label="kkidc 供应商" value={supplierId} items={options} onValueChange={(next) => next && setSupplierId(next)} />
        ) : null}
        {save.error ? <Banner variant="error" title="保存失败" description={getApiMessage(save.error)} /> : null}
        <PageState
          loading={suppliers.isLoading || categories.isLoading}
          error={suppliers.error ? getApiMessage(suppliers.error) : categories.error ? getApiMessage(categories.error) : null}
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
          <div className="flex justify-end">
            <Button loading={save.isPending} disabled={!supplierId || rows.length === 0} onClick={() => save.mutate()}>保存分类</Button>
          </div>
        </PageState>
      </LayerCard.Primary>
    </LayerCard>
  );
}
// === 可拆卸：机型分类可视化维护 END ===
