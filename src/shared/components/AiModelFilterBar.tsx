import { ArrowsClockwiseIcon } from "@phosphor-icons/react";
import { Button, Input, Select } from "@cloudflare/kumo";
import { applicationOptions, capabilityOptions, contextOptions } from "./aiModelMeta";

export interface AiModelFilters {
  vendor: string;
  application: string;
  capability: string;
  context: string;
  keyword: string;
}

export const emptyAiModelFilters: AiModelFilters = {
  vendor: "all",
  application: "all",
  capability: "all",
  context: "all",
  keyword: "",
};

type ItemMap = Record<string, string>;

/** 无可见标签：默认显示灰色「标签：全部」，选中后前缀灰、值黑，和 InputGroup 对齐。 */
export function LabeledSelect({
  label,
  items,
  value,
  onChange,
  className,
}: {
  label: string;
  items: ItemMap;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  const textOf = (key: string) => items[key] ?? key;
  return (
    <Select
      aria-label={label}
      size="base"
      modal={false}
      items={items}
      value={value}
      onValueChange={next => onChange(next ?? "all")}
      className={className}
      renderValue={current => (
        <span className="flex min-w-0 items-center gap-1">
          <span className="shrink-0 text-kumo-subtle">{label}：</span>
          <span className={current === "all" ? "truncate text-kumo-subtle" : "truncate text-kumo-strong"}>{textOf(current)}</span>
        </span>
      )}
    />
  );
}

export function AiModelFilterBar({
  filters,
  vendors,
  onChange,
  onSearch,
  onReset,
  extra,
}: {
  filters: AiModelFilters;
  vendors: Array<{ value: string; label: string }>;
  onChange: (next: AiModelFilters) => void;
  onSearch: () => void;
  onReset: () => void;
  extra?: React.ReactNode;
}) {
  const vendorItems: ItemMap = { all: "全部", ...Object.fromEntries(vendors.map(item => [item.value, item.label])) };
  const applicationItems: ItemMap = { all: "全部", ...Object.fromEntries(applicationOptions.map(item => [item.value, item.label])) };
  const capabilityItems: ItemMap = { all: "全部", ...Object.fromEntries(capabilityOptions.map(item => [item.value, item.label])) };
  const contextItems: ItemMap = { all: "全部", ...Object.fromEntries(contextOptions.map(item => [item.value, item.label])) };
  return (
    <div className="ai-filter-bar flex w-full flex-wrap items-center gap-2">
      <LabeledSelect label="模型原厂" items={vendorItems} value={filters.vendor} onChange={vendor => onChange({ ...filters, vendor })} className="w-60" />
      <LabeledSelect label="模型应用" items={applicationItems} value={filters.application} onChange={application => onChange({ ...filters, application })} className="w-44" />
      <LabeledSelect label="模型能力" items={capabilityItems} value={filters.capability} onChange={capability => onChange({ ...filters, capability })} className="w-44" />
      <LabeledSelect label="上下文长度" items={contextItems} value={filters.context} onChange={context => onChange({ ...filters, context })} className="w-48" />
      <Input
        size="base"
        className="w-64"
        aria-label="搜索模型名称/ID"
        placeholder="搜索模型名称/ID"
        value={filters.keyword}
        onChange={event => onChange({ ...filters, keyword: event.target.value })}
        onKeyDown={event => { if (event.key === "Enter") onSearch(); }}
      />
      <Button size="base" onClick={onSearch}>查询</Button>
      <Button size="base" variant="secondary" aria-label="重置筛选" onClick={onReset}>
        <ArrowsClockwiseIcon className="size-4" />
      </Button>
      {extra}
    </div>
  );
}
