import { Banner, Button, Input, Text } from "@cloudflare/kumo";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { aiAdminApi, type AiCatalogModel } from "../../../shared/api/ai";
import { getApiMessage } from "../../../shared/api/request";
import { AiModelCard } from "../../../shared/components/AiModelCard";
import { AiModelDetail } from "../../../shared/components/AiModelDetail";
import { descriptionOf, statsOf, tagsOf, vendorIcon } from "../../../shared/components/aiModelMeta";
import { Dialog } from "../../../shared/components/Dialog";
import { ModelTagPicker } from "../../../shared/components/ModelTagPicker";
import { PageState } from "../../../shared/components/PageState";

interface SpecDraft {
  model: AiCatalogModel;
  context: string;
  output: string;
}

export function ModelsSection() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["admin", "ai", "models"], queryFn: aiAdminApi.models });
  const models = useMemo(() => query.data?.list ?? [], [query.data]);
  const [tags, setTags] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [spec, setSpec] = useState<SpecDraft | null>(null);
  const [detail, setDetail] = useState<AiCatalogModel | null>(null);
  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current || !query.data) return;
    initialized.current = true;
    const published = query.data.published ?? [];
    setTags(published.length ? published : models.filter(model => model.mapped).map(model => model.modelId));
  }, [query.data, models]);

  const sync = useMutation({
    mutationFn: aiAdminApi.syncModels,
    onSuccess: async result => {
      setNotice(`已同步 ${result.count} 个模型（${new Date(result.syncedAt).toLocaleString("zh-CN")}）`);
      await client.invalidateQueries({ queryKey: ["admin", "ai", "models"] });
      await client.invalidateQueries({ queryKey: ["ai", "catalog"] });
    },
    onError: () => setNotice(null),
  });
  const save = useMutation({
    mutationFn: () => aiAdminApi.savePublished(tags),
    onSuccess: async result => {
      setNotice(result.published.length ? `已保存 ${result.published.length} 个展示模型` : "展示名单已清空，客户端回退为展示已映射模型");
      await client.invalidateQueries({ queryKey: ["admin", "ai", "models"] });
      await client.invalidateQueries({ queryKey: ["ai", "catalog"] });
    },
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

  const selected = models.filter(model => tags.includes(model.modelId));
  const preview = (selected.length ? selected : models.filter(model => model.mapped)).slice(0, 24);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Text bold>模型广场展示设置</Text>
          <Text variant="secondary">决定客户端模型广场显示哪些模型；留空则回退为「已映射模型」。</Text>
        </div>
        <Button variant="secondary" loading={sync.isPending} onClick={() => { setNotice(null); sync.mutate(); }}>同步模型目录</Button>
      </div>
      {notice ? <Banner title={notice} /> : null}
      {sync.error ? <Banner variant="error" title={getApiMessage(sync.error)} /> : null}
      {save.error ? <Banner variant="error" title={getApiMessage(save.error)} /> : null}

      <section className="grid gap-3">
        <Text bold>展示的模型</Text>
        <Text variant="secondary">打开下拉后点击模型即选中（高亮），再点一次取消；已选 {tags.length} 个。</Text>
        <ModelTagPicker
          options={models.map(model => ({ modelId: model.modelId, name: model.name || model.modelId }))}
          value={tags}
          onChange={setTags}
          placeholder="选择要展示的模型"
        />
        <div className="flex flex-wrap gap-2">
          <Button loading={save.isPending} onClick={() => { setNotice(null); save.mutate(); }}>保存展示名单</Button>
          <Button variant="secondary" onClick={() => setTags(models.filter(model => model.mapped).map(model => model.modelId))}>恢复为已映射模型</Button>
          <Button variant="secondary" onClick={() => setTags([])}>清空</Button>
        </div>
      </section>

      <section className="grid gap-3">
        <Text bold>客户端预览（{preview.length}）</Text>
        <PageState loading={query.isLoading} error={query.error ? getApiMessage(query.error) : null} empty={!query.isLoading && preview.length === 0} emptyTitle="还没有展示模型" emptyDescription="在上方添加模型，或先同步目录。">
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(315px,1fr))] max-sm:[grid-template-columns:1fr]">
            {preview.map(model => (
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
        </PageState>
      </section>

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
    </div>
  );
}
