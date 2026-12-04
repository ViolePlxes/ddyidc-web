import { InlineCopyText, Surface, Text } from "@cloudflare/kumo";
import type { ReactNode } from "react";
import { Badge } from "./Badge";

export interface AiModelCardProps {
  title: string;
  subtitle: string;
  copyLabel: string;
  description: string;
  tags: string[];
  footer: Array<{ label: string; value: string }>;
  iconSrc?: string;
  badge?: ReactNode;
  action?: ReactNode;
}

/** 按 Kumo Resource List 的卡片语言展示一个模型。 */
export function AiModelCard({ title, subtitle, copyLabel, description, tags, footer, iconSrc, badge, action }: AiModelCardProps) {
  return (
    <Surface className="flex h-full min-w-0 flex-col gap-3 p-4">
      <div className="flex min-w-0 items-start gap-3">
        {iconSrc ? (
          <img src={iconSrc} alt="" aria-hidden className="size-10 shrink-0 rounded-lg object-contain" loading="lazy" />
        ) : (
          <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-kumo-base text-lg font-semibold text-kumo-brand">
            {title.slice(0, 1).toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <Text bold truncate title={title}>{title}</Text>
          <InlineCopyText
            variant="mono-secondary"
            truncate
            labels={{ copyAction: copyLabel, copied: "已复制" }}
            className="max-w-full"
          >
            {subtitle}
          </InlineCopyText>
        </div>
        {badge ? <div className="shrink-0">{badge}</div> : null}
      </div>
      <div className="line-clamp-3 min-h-[3.75rem]">
        <Text variant="secondary">{description}</Text>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {tags.map(tag => <Badge key={tag}>{tag}</Badge>)}
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-kumo-line pt-3">
        {footer.map(item => (
          <Text key={item.label} variant="secondary">
            {item.label} <Text as="span" bold>{item.value}</Text>
          </Text>
        ))}
        {action ? <div className="ml-auto">{action}</div> : null}
      </div>
    </Surface>
  );
}
