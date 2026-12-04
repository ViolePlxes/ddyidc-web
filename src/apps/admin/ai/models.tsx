import { Banner, Button, Input, LayerCard, Select, Text } from "@cloudflare/kumo";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { aiAdminApi, type AiCatalogModel } from "../../../shared/api/ai";
import { getApiMessage } from "../../../shared/api/request";
import { AiModelCard } from "../../../shared/components/AiModelCard";
import { AiModelDetail } from "../../../shared/components/AiModelDetail";
import { AiModelFilterBar, emptyAiModelFilters, type AiModelFilters } from "../../../shared/components/AiModelFilterBar";
import {
  capabilitiesOf,
  contextBucketOf,
  descriptionOf,
  sortModelsForPlaza,
  statsOf,
  tagsOf,
  vendorIcon,
  vendorKey,
  vendorOf,
  type PlazaSort,
} from "../../../shared/components/aiModelMeta";
import { Dialog } from "../../../shared/components/Dialog";
import { PageState } from "../../../shared/components/PageState";

interface SpecDraft {
  model: AiCatalogModel;
  context: string;
  output: string;
}

export function ModelsSection() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["admin", "ai", "models"], queryFn: aiAdminApi.models });
  const [filters, setFilters] = useState<AiModelFilters>(emptyAiModelFilters);
  const [applied, setApplied] = useState<AiModelFilters>(emptyAiModelFilters);
  const [sort, setSort] = useState<PlazaSort>("newest");
  const [notice, setNotice] = useState<string | null>(null);
  const [spec, setSpec] = useState<SpecDraft | null>(null);
  const [detail, setDetail] = useState<AiCatalogModel | null>(null);
  const sync = useMutation({
    mutationFn: aiAdminApi.syncModels,
    onSuccess: async result => {
      setNotice(`已同步 ${result.count} 个模型（${new Date(result.syncedAt).toLocaleString("zh-CN")}）`);
      await client.invalidateQueries({ queryKey: ["admin", "ai"] });
      await client.invalidateQueries({ queryKey: ["ai", "catalog"] });
    },
    onError: () => setNotice(null),
  });
  const saveSpec = useMutation({
    mutationFn: (draft: SpecDraft) => aiAdminApi.saveModelMeta(draft.model.modelId, { contextWindow: draft.context.trim(), maxOutput: draft.output.trim() }),
    onSuccess: async () => {
      setNotice("模型规格已保存（手动值不会被同步覆盖）");
      setSpec(null);
      await client.invalidateQueries({ queryKey: ["admin", "ai", "models"] });
      await client.invalidateQueries({ queryKey: ["ai", "catalog"] });
    },
  });
  const models = query.data?.list ?? [];
  const vendors = useMemo(() => {
    const seen = new Map<string, string>();
    for (const model of models) seen.set(vendorKey(model.modelId), vendorOf(model.modelId));
    return [...seen.entries()].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, "zh-CN"));
  }, [models]);
  const rows = useMemo(() => {
    const keyword = applied.keyword.trim().toLowerCase();
    const filtered = models.filter(model => {
      if (applied.vendor !== "all" && vendorKey(model.modelId) !== applied.vendor) return false;
      if (applied.application !== "all" && model.application !== applied.application) return false;
      if (applied.capability !== "all" && !capabilitiesOf(model).includes(applied.capability)) return false;
      if (applied.context !== "all" && contextBucketOf(model) !== applied.context) return false;
      if (!keyword) return true;
      return model.modelId.toLowerCase().includes(keyword) || model.name.toLowerCase().includes(keyword) || model.publicName.toLowerCase().includes(keyword);
    });
    return sortModelsForPlaza(filtered, sort);
  }, [models, applied, sort]);
  const mappedTotal = models.filter(model => model.mapped).length;
  const syncedAt = query.data?.syncedAt;
  return (
    <LayerCard>
      <LayerCard.Secondary>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>模型广场 · 本地目录 {models.length} 个，已映射 {mappedTotal} 个</span>
          <Button variant="secondary" loading={sync.isPending} onClick={() => { setNotice(null); sync.mutate(); }}>同步模型目录</Button>
        </div>
      </LayerCard.Secondary>
      <LayerCard.Primary className="grid gap-4">
        <Text variant="secondary">
          目录保存在本地，客户访问不会触发上游调用；上下文与最大输出优先使用官方种子，管理端「规格」保存后以手动值为准。
          {syncedAt ? `上次同步：${new Date(syncedAt).toLocaleString("zh-CN")}。` : "尚未同步过。"}
        </Text>
        {notice ? <Banner title={notice} /> : null}
        {sync.error ? <Banner variant="error" title={getApiMessage(sync.error)} /> : null}
        {saveSpec.error ? <Banner variant="error" title={getApiMessage(saveSpec.error)} /> : null}
        <AiModelFilterBar
          filters={filters}
          vendors={vendors}
          onChange={setFilters}
          onSearch={() => setApplied(filters)}
          onReset={() => { setFilters(emptyAiModelFilters); setApplied(emptyAiModelFilters); }}
          extra={
            <div className="w-36">
              <Select label="排序" value={sort} onValueChange={value => setSort((value ?? "newest") as PlazaSort)} items={{ newest: "最新优先", vendor: "按厂商", name: "按名称" }} />
            </div>
          }
        />
        <PageState loading={query.isLoading} error={query.error ? getApiMessage(query.error) : null} empty={!query.isLoading && rows.length === 0} emptyTitle="没有匹配的模型" emptyDescription="调整筛选条件或先同步模型目录。">
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(315px,1fr))] max-sm:[grid-template-columns:1fr]">
            {rows.map(model => (
              <AiModelCard
                key={model.modelId}
                title={model.name || model.modelId}
                subtitle={model.modelId}
                description={descriptionOf(model)}
                iconSrc={vendorIcon(model.modelId)}
                tags={tagsOf(model, model.publicName)}
                stats={statsOf(model)}
                onDetails={() => setDetail(model)}
                badge={<Button variant="ghost" onClick={() => setSpec({ model, context: model.contextWindow ?? "", output: model.maxOutput ?? "" })}>规格</Button>}
              />
            ))}
          </div>
          <Text variant="secondary">共 {rows.length} 个模型。</Text>
        </PageState>
      </LayerCard.Primary>

      <Dialog.Root open={Boolean(spec)} onOpenChange={value => { if (!saveSpec.isPending && !value) setSpec(null); }}>
        <Dialog className="grid gap-4 p-8">
          <Dialog.Title>模型规格</Dialog.Title>
          <Dialog.Description>{spec?.model.modelId} · 留空则卡片不显示该项；手动保存后不会被同步覆盖。</Dialog.Description>
          <Input label="上下文长度" value={spec?.context ?? ""} placeholder="例如 128K / 1M" onChange={event => setSpec(current => current ? { ...current, context: event.target.value } : current)} />
          <Input label="最大输出" value={spec?.output ?? ""} placeholder="例如 16K / 64K" onChange={event => setSpec(current => current ? { ...current, output: event.target.value } : current)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={saveSpec.isPending} onClick={() => setSpec(null)}>取消</Button>
            <Button loading={saveSpec.isPending} onClick={() => { if (spec) saveSpec.mutate(spec); }}>保存</Button>
          </div>
        </Dialog>
      </Dialog.Root>
      <AiModelDetail model={detail} onOpenChange={open => { if (!open) setDetail(null); }} />
    </LayerCard>
  );
}
