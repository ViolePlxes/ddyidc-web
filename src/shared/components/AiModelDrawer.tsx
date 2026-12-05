import { Badge, Button, Text } from "@cloudflare/kumo";
import type { AiCatalogModel } from "../api/ai";
import { applicationOf, descriptionOf, statsOf, tagsOf, vendorIcon } from "./aiModelMeta";
import { SideDrawer } from "./SideDrawer";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-3 border-t border-kumo-line px-6 py-5">
      <Text bold>{title}</Text>
      {children}
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="rounded-lg border border-dashed border-kumo-line px-4 py-6 text-center text-base text-kumo-subtle">{text}</div>;
}

export function AiModelDrawer({ model, onOpenChange }: { model: AiCatalogModel | null; onOpenChange: (open: boolean) => void }) {
  const stats = model ? statsOf(model) : [];
  const callable = model ? model.mapped : false;
  const modality = model ? (({ text: "文本", image: "图像", video: "视频", audio: "音频", vector: "文本" } as Record<string, string>)[model.application] ?? applicationOf(model.application)) : "";
  const endpoint = model?.application === "text" ? "/v1/chat/completions" : "";
  const curl = model && endpoint
    ? `curl ${window.location.origin}${endpoint} \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer sk-ddy-..." \\\n  -d '{"model":"${model.publicName || model.modelId}","stream":true,\n       "messages":[{"role":"user","content":"你好"}]}'`
    : "";
  return (
    <SideDrawer open={Boolean(model)} onClose={() => onOpenChange(false)}>
        {model ? (
          <>
            <div className="sticky top-0 z-10 flex items-start gap-3 border-b border-kumo-line bg-kumo-base px-6 py-5">
              <img src={vendorIcon(model.modelId)} alt="" aria-hidden className="size-10 rounded-lg object-contain" />
              <div className="min-w-0 flex-1">
                <h2 className="text-2xl font-semibold">{model.name || model.modelId}</h2>
                <div className="mt-1 font-mono text-sm text-kumo-subtle">{model.modelId}</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {tagsOf(model, callable ? model.publicName : "").map(tag => <Badge key={tag}>{tag}</Badge>)}
                  {!callable ? <Badge>未开放调用</Badge> : null}
                </div>
              </div>
              <Button variant="secondary" onClick={() => onOpenChange(false)}>关闭</Button>
            </div>

            <Section title="模型介绍">
              <Text>{descriptionOf(model)}</Text>
              {stats.length ? (
                <div className="flex flex-wrap gap-4">
                  {stats.map(item => (
                    <Text key={item.label} variant="secondary">{item.label} <Text as="span" bold>{item.value}</Text></Text>
                  ))}
                </div>
              ) : null}
            </Section>

            <Section title="模型能力">
              <div className="grid gap-x-8 gap-y-2 text-base sm:grid-cols-2">
                <div className="flex items-center gap-2"><Text variant="secondary">输入模态</Text><span>{modality}</span></div>
                <div className="flex items-center gap-2"><Text variant="secondary">输出模态</Text><span>{modality}</span></div>
                <div className="flex items-center gap-2"><Text variant="secondary">缓存</Text><span className="text-kumo-subtle">—</span></div>
                <div className="flex items-center gap-2"><Text variant="secondary">深度思考</Text><span className="text-kumo-subtle">—</span></div>
                <div className="flex items-center gap-2"><Text variant="secondary">结构化输出</Text><span className="text-kumo-subtle">—</span></div>
                <div className="flex items-center gap-2"><Text variant="secondary">联网搜索</Text><span className="text-kumo-subtle">—</span></div>
                <div className="flex items-center gap-2"><Text variant="secondary">Function Calling</Text><span className="text-kumo-subtle">—</span></div>
              </div>
            </Section>

            <Section title="模型价格">
              <Empty text="暂无价格数据，待运营配置后展示。" />
            </Section>

            <Section title="模型限制">
              <Empty text="暂无数据" />
            </Section>

            <Section title="API 示例">
              {curl ? (
                <div className="grid gap-2">
                  <div className="flex flex-wrap gap-2">
                    <Badge>OpenAI 兼容模式</Badge>
                    <Badge>{endpoint}</Badge>
                  </div>
                  <pre className="overflow-x-auto rounded-lg bg-kumo-base p-4 text-base"><code>{curl}</code></pre>
                  <Text variant="secondary">鉴权用「令牌管理」里创建的密钥；model 使用调用名称。</Text>
                </div>
              ) : (
                <Empty text="该模型类型暂未开放网关调用示例。" />
              )}
            </Section>
          </>
        ) : null}
    </SideDrawer>
  );
}
