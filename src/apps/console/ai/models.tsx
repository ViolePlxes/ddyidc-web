import { Banner, Input, LayerCard, Text } from "@cloudflare/kumo";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { aiApi } from "../../../shared/api/ai";
import { getApiMessage } from "../../../shared/api/request";
import { AiModelCard } from "../../../shared/components/AiModelCard";
import { applicationOf, descriptionOf, tagsOf, vendorIcon } from "../../../shared/components/aiModelMeta";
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
  const notOpened = account.isError;
  const rows = useMemo(() => {
    const text = keyword.trim().toLowerCase();
    return (query.data ?? []).filter(model => {
      if (kind !== "all" && model.application !== kind) return false;
      if (!text) return true;
      return model.publicName.toLowerCase().includes(text) || model.name.toLowerCase().includes(text);
    });
  }, [query.data, keyword, kind]);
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
        <Tabs variant="segmented" tabs={kinds} value={kind} onValueChange={setKind} />
        <PageState loading={query.isLoading} error={query.error ? getApiMessage(query.error) : null} empty={!query.isLoading && rows.length === 0} emptyTitle="暂无可调用模型" emptyDescription="请联系管理员开通套餐或配置模型映射。">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map(model => (
              <AiModelCard
                key={model.modelId}
                title={model.name || model.modelId}
                subtitle={model.mapped ? (model.publicName || model.modelId) : model.modelId}
                copyLabel={model.mapped ? "复制调用名称" : "复制模型标识"}
                description={descriptionOf(model)}
                iconSrc={vendorIcon(model.modelId)}
                tags={[
                  ...tagsOf(model, model.mapped ? model.publicName : ""),
                  ...(model.mapped ? [] : ["未开放调用"]),
                  ...(model.mapped && !model.inPlan ? ["套餐外"] : []),
                ]}
                footer={[
                  { label: "调用名称", value: model.mapped ? (model.publicName || model.modelId) : "未开放" },
                  { label: "类型", value: applicationOf(model.application) },
                  { label: "状态", value: model.trial ? "试用" : "正式" },
                ]}
              />
            ))}
          </div>
          <Text variant="secondary">共 {rows.length} 个模型。</Text>
        </PageState>
      </LayerCard.Primary>
    </LayerCard>
  );
}
