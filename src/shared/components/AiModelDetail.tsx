import { Button, Text } from "@cloudflare/kumo";
import type { AiCatalogModel } from "../api/ai";
import { applicationOf, descriptionOf, tagsOf, vendorIcon } from "./aiModelMeta";
import { Badge } from "./Badge";
import { Dialog } from "./Dialog";

export function AiModelDetail({ model, onOpenChange }: { model: AiCatalogModel | null; onOpenChange: (open: boolean) => void }) {
  const stats = model ? [
    model.contextWindow ? { label: "上下文", value: model.contextWindow } : null,
    model.maxOutput ? { label: "最大输出", value: model.maxOutput } : null,
  ].filter(Boolean) as Array<{ label: string; value: string }> : [];
  return (
    <Dialog.Root open={Boolean(model)} onOpenChange={onOpenChange}>
      <Dialog className="grid gap-4 p-8">
        <Dialog.Title>{model?.name || model?.modelId}</Dialog.Title>
        <Dialog.Description>
          {model ? descriptionOf(model) : ""}
        </Dialog.Description>
        {model ? (
          <>
            <div className="flex items-center gap-3">
              <img src={vendorIcon(model.modelId)} alt="" aria-hidden className="size-10 rounded-lg object-contain" />
              <div className="min-w-0">
                <Text variant="mono-secondary" truncate title={model.modelId}>{model.modelId}</Text>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {tagsOf(model, model.mapped ? model.publicName : "").map(tag => <Badge key={tag}>{tag}</Badge>)}
                </div>
              </div>
            </div>
            <div className="grid gap-2 text-base">
              <div className="flex justify-between gap-4"><Text variant="secondary">类型</Text><span>{applicationOf(model.application)}</span></div>
              <div className="flex justify-between gap-4"><Text variant="secondary">状态</Text><span>{model.trial ? "试用" : "正式"}</span></div>
              {model.mapped ? (
                <div className="flex justify-between gap-4"><Text variant="secondary">调用名称</Text><code>{model.publicName}</code></div>
              ) : (
                <div className="flex justify-between gap-4"><Text variant="secondary">调用名称</Text><span className="text-kumo-subtle">未开放</span></div>
              )}
              {stats.map(item => (
                <div key={item.label} className="flex justify-between gap-4"><Text variant="secondary">{item.label}</Text><span>{item.value}</span></div>
              ))}
              {model.metaSource ? (
                <div className="flex justify-between gap-4"><Text variant="secondary">规格来源</Text><span>{model.metaSource === "manual" ? "手动" : "官方"}{model.metaUpdatedAt ? ` · ${model.metaUpdatedAt}` : ""}</span></div>
              ) : null}
            </div>
            {!stats.length ? <Text variant="secondary">还没有上下文/最大输出数据，管理员可在「规格」里补充。</Text> : null}
          </>
        ) : null}
        <div className="flex justify-end">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>关闭</Button>
        </div>
      </Dialog>
    </Dialog.Root>
  );
}
