import { Banner, LayerCard, Select, Text } from "@cloudflare/kumo";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { aiApi, type AiCatalogModel } from "../../../shared/api/ai";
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
import { PageState } from "../../../shared/components/PageState";

export function ModelsSection() {
  const query = useQuery({ queryKey: ["ai", "catalog"], queryFn: aiApi.catalog });
  const account = useQuery({ queryKey: ["ai", "account"], queryFn: aiApi.account, retry: false });
  const [filters, setFilters] = useState<AiModelFilters>(emptyAiModelFilters);
  const [applied, setApplied] = useState<AiModelFilters>(emptyAiModelFilters);
  const [sort, setSort] = useState<PlazaSort>("newest");
  const [detail, setDetail] = useState<AiCatalogModel | null>(null);
  const notOpened = account.isError;
  const models = query.data ?? [];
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
      return model.publicName.toLowerCase().includes(keyword) || model.name.toLowerCase().includes(keyword) || model.modelId.toLowerCase().includes(keyword);
    });
    return sortModelsForPlaza(filtered, sort);
  }, [models, applied, sort]);
  return (
    <LayerCard>
      <LayerCard.Secondary>
        <span>模型广场 · 共 {models.length} 个模型，可调用 {models.filter(model => model.mapped).length} 个</span>
      </LayerCard.Secondary>
      <LayerCard.Primary className="grid gap-4">
        <Text variant="secondary">调用时 model 使用「调用名称」；地址为本站 <code>/v1/chat/completions</code>，鉴权用「令牌管理」里创建的密钥。</Text>
        {notOpened ? <Banner variant="alert" title="尚未开通边缘 AI" description="模型可以浏览；创建令牌和调用前请联系管理员开通套餐。" /> : null}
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
        <PageState loading={query.isLoading} error={query.error ? getApiMessage(query.error) : null} empty={!query.isLoading && rows.length === 0} emptyTitle="没有匹配的模型" emptyDescription="调整筛选条件，或联系管理员开通套餐/配置模型映射。">
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(315px,1fr))] max-sm:[grid-template-columns:1fr]">
            {rows.map(model => (
              <AiModelCard
                key={model.modelId}
                title={model.name || model.modelId}
                subtitle={model.mapped ? (model.publicName || model.modelId) : model.modelId}
                description={descriptionOf(model)}
                iconSrc={vendorIcon(model.modelId)}
                tags={[
                  ...tagsOf(model, model.mapped ? model.publicName : ""),
                  ...(model.mapped ? [] : ["未开放调用"]),
                  ...(model.mapped && !model.inPlan ? ["套餐外"] : []),
                ]}
                stats={statsOf(model)}
                onDetails={() => setDetail(model)}
              />
            ))}
          </div>
          <Text variant="secondary">共 {rows.length} 个模型。</Text>
        </PageState>
      </LayerCard.Primary>
      <AiModelDetail model={detail} onOpenChange={open => { if (!open) setDetail(null); }} />
    </LayerCard>
  );
}
