import { Surface, Text } from "@cloudflare/kumo";
import type { ReactNode } from "react";
import { Badge } from "./Badge";

export interface AiModelStat {
  label: string;
  value: string;
}

export interface AiModelCardProps {
  title: string;
  subtitle: string;
  description: string;
  tags: string[];
  stats?: AiModelStat[];
  iconSrc?: string;
  badge?: ReactNode;
  onDetails?: () => void;
}

/** 按 Kumo Resource List 的卡片语言展示一个模型；高度与是否配置规格无关。 */
export function AiModelCard({ title, subtitle, description, tags, stats, iconSrc, badge, onDetails }: AiModelCardProps) {
  return (
    <Surface className="group flex h-full min-w-0 flex-col gap-2.5 overflow-hidden rounded-xl p-3.5 transition-transform duration-150 hover:-translate-y-0.5">
      <div className="flex min-w-0 items-start gap-2.5">
        {iconSrc ? (
          <img
            src={iconSrc}
            alt=""
            aria-hidden
            className="size-8 shrink-0 rounded-lg object-contain transition-transform duration-150 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-kumo-base text-base font-semibold text-kumo-brand">
            {title.slice(0, 1).toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1 overflow-hidden">
          <Text bold truncate>{title}</Text>
          <div className="min-w-0 truncate font-mono text-base text-kumo-subtle">{subtitle}</div>
        </div>
        {badge ? <div className="shrink-0">{badge}</div> : null}
      </div>
      <div className="h-10 overflow-hidden">
        <Text variant="secondary">{description}</Text>
      </div>
      <div className="flex h-11 flex-wrap content-start gap-1.5 overflow-hidden">
        {tags.slice(0, 3).map(tag => <Badge key={tag}>{tag}</Badge>)}
      </div>
      <div className="relative mt-auto h-12 border-t border-kumo-line pt-2">
        <div className="flex flex-col gap-0.5 transition-opacity duration-150 group-hover:opacity-0">
          {stats?.map(item => (
            <Text key={item.label} variant="secondary">
              {item.label} <Text as="span" bold>{item.value}</Text>
            </Text>
          ))}
        </div>
        {onDetails ? (
          <button
            type="button"
            onClick={onDetails}
            className="absolute inset-0 flex items-center gap-1 overflow-hidden whitespace-nowrap text-base font-medium text-kumo-strong opacity-0 transition-opacity duration-150 focus-visible:opacity-100 group-hover:opacity-100"
          >
            查看详情 <span aria-hidden>→</span>
          </button>
        ) : null}
      </div>
    </Surface>
  );
}
