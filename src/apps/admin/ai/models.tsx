import { Button, Input, LayerCard, Text } from "@cloudflare/kumo";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { aiAdminApi } from "../../../shared/api/ai";
import { getApiMessage } from "../../../shared/api/request";
import { AiModelCard } from "../../../shared/components/AiModelCard";
import { applicationOf, descriptionOf, tagsOf } from "../../../shared/components/aiModelMeta";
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
const mappings = [
  { value: "all", label: "全部模型" },
  { value: "mapped", label: "已映射" },
  { value: "unmapped", label: "未映射" },
];

export function ModelsSection() {
  const navigate = useNavigate();
  const query = useQuery({ queryKey: ["admin", "ai", "models"], queryFn: aiAdminApi.models });
  const [keyword, setKeyword] = useState("");
  const [kind, setKind] = useState("all");
  const [mapping, setMapping] = useState("all");
  const rows = useMemo(() => {
    const text = keyword.trim().toLowerCase();
    return (query.data ?? []).filter(model => {
      if (kind !== "all" && model.application !== kind) return false;
      if (mapping === "mapped" && !model.mapped) return false;
      if (mapping === "unmapped" && model.mapped) return false;
      if (!text) return true;
      return model.modelId.toLowerCase().includes(text) || model.name.toLowerCase().includes(text) || model.publicName.toLowerCase().includes(text);
    });
  }, [query.data, keyword, kind, mapping]);
  const mappedTotal = (query.data ?? []).filter(model => model.mapped).length;
  return (
    <LayerCard>
      <LayerCard.Secondary>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>模型广场 · 上游 {query.data?.length ?? 0} 个模型，已映射 {mappedTotal} 个</span>
          <Input label="搜索模型" value={keyword} onChange={event => setKeyword(event.target.value)} />
        </div>
      </LayerCard.Secondary>
      <LayerCard.Primary className="grid gap-4">
        <Text variant="secondary">数据来自网宿 OpenAPI `GET /api/v2/ai/models`。模型需要在「模型配置」里映射为客户调用名称，才会出现在客户的模型广场。</Text>
        <div className="flex flex-wrap items-center gap-3">
          <Tabs variant="segmented" tabs={kinds} value={kind} onValueChange={setKind} />
          <Tabs variant="segmented" tabs={mappings} value={mapping} onValueChange={setMapping} />
        </div>
        <PageState loading={query.isLoading} error={query.error ? getApiMessage(query.error) : null} empty={!query.isLoading && rows.length === 0} emptyTitle="没有匹配的模型">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map(model => (
              <AiModelCard
                key={model.modelId}
                title={model.name || model.modelId}
                subtitle={model.modelId}
                copyLabel="复制模型标识"
                description={descriptionOf(model)}
                tags={tagsOf(model, model.publicName)}
                badge={model.mapped ? <Button variant="ghost" onClick={() => navigate("/admin/ai/config")}>已映射</Button> : null}
                footer={[
                  { label: "调用名称", value: model.publicName || "未映射" },
                  { label: "类型", value: applicationOf(model.application) },
                  { label: "状态", value: model.trial ? "试用" : "正式" },
                ]}
                action={<Button variant="secondary" onClick={() => navigate("/admin/ai/config")}>{model.mapped ? "调整映射" : "去映射"}</Button>}
              />
            ))}
          </div>
          <Text variant="secondary">共 {rows.length} 个模型。</Text>
        </PageState>
      </LayerCard.Primary>
    </LayerCard>
  );
}
