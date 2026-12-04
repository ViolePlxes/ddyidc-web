import { Banner, Input, LayerCard, Select, Text } from "@cloudflare/kumo";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { aiApi, type AiCatalogModel } from "../../../shared/api/ai";
import { getApiMessage } from "../../../shared/api/request";
import { AiModelCard } from "../../../shared/components/AiModelCard";
import { AiModelDetail } from "../../../shared/components/AiModelDetail";
import { descriptionOf, sortModelsForPlaza, statsOf, tagsOf, vendorIcon, type PlazaSort } from "../../../shared/components/aiModelMeta";
import { PageState } from "../../../shared/components/PageState";
import { Tabs } from "../../../shared/components/Tabs";

const kinds = [
  { value: "all", label: "全部" },
  { value: "text", label: "文本" },
  { value: "image", label: "图像" },
  { value: "video", label: "视频" },
  { value: "audio", label: "音频" },
  { value: "vector", label: "向量" },
];

export function ModelsSection() {
  const query = useQuery({ queryKey: ["ai", "catalog"], queryFn: aiApi.catalog });
  const account = useQuery({ queryKey: ["ai", "account"], queryFn: aiApi.account, retry: false });
  const [keyword, setKeyword] = useState("");
  const [kind, setKind] = useState("all");
  const [sort, setSort] = useState<PlazaSort>("newest");
  const [detail, setDetail] = useState<AiCatalogModel | null>(null);
  const notOpened = account.isError;
  const rows = useMemo(() => {
    const text = keyword.trim().toLowerCase();
    const filtered = (query.data ?? []).filter(model => {
      if (kind !== "all" && model.application !== kind) return false;
      if (!text) return true;
      return model.publicName.toLowerCase().includes(text) || model.name.toLowerCase().includes(text);
    });
    return sortModelsForPlaza(filtered, sort);
  }, [query.data, keyword, kind, sort]);
  return (
    <LayerCard>
      <LayerCard.Secondary>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>模型广场 · 共 {query.data?.length ?? 0} 个模型，可调用 {(query.data ?? []).filter(model => model.mapped).length} 个</span>
          <Input label="搜索模型" value={keyword} onChange={event => setKeyword(event.target.value)} />
        </div>
      </LayerCard.Secondary>
      <LayerCard.Primary className="grid gap-4">
        <Text variant="secondary">调用时 model 使用「调用名称」；地址为本站 <code>/v1/chat/completions</code>，鉴权用「令牌管理」里创建的密钥。</Text>
        {notOpened ? <Banner variant="alert" title="尚未开通边缘 AI" description="模型可以浏览；创建令牌和调用前请联系管理员开通套餐。" /> : null}
        <div className="flex flex-wrap items-center gap-3">
          <Tabs variant="segmented" tabs={kinds} value={kind} onValueChange={setKind} />
          <Select label="排序" value={sort} onValueChange={value => setSort((value ?? "newest") as PlazaSort)} items={{ newest: "最新优先", vendor: "按厂商", name: "按名称" }} />
        </div>
        <PageState loading={query.isLoading} error={query.error ? getApiMessage(query.error) : null} empty={!query.isLoading && rows.length === 0} emptyTitle="暂无可调用模型" emptyDescription="请联系管理员开通套餐或配置模型映射。">
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,315px)] justify-center max-sm:[grid-template-columns:1fr]">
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