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
  const vendorItems = { all: "全部", ...Object.fromEntries(vendors.map(item => [item.value, item.label])) };
  const applicationItems = { all: "全部", ...Object.fromEntries(applicationOptions.map(item => [item.value, item.label])) };
  const capabilityItems = { all: "全部", ...Object.fromEntries(capabilityOptions.map(item => [item.value, item.label])) };
  const contextItems = { all: "全部", ...Object.fromEntries(contextOptions.map(item => [item.value, item.label])) };
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="w-40">
        <Select label="模型原厂" items={vendorItems} value={filters.vendor} onValueChange={value => onChange({ ...filters, vendor: value ?? "all" })} />
      </div>
      <div className="w-36">
        <Select label="模型应用" items={applicationItems} value={filters.application} onValueChange={value => onChange({ ...filters, application: value ?? "all" })} />
      </div>
      <div className="w-36">
        <Select label="模型能力" items={capabilityItems} value={filters.capability} onValueChange={value => onChange({ ...filters, capability: value ?? "all" })} />
      </div>
      <div className="w-36">
        <Select label="上下文长度" items={contextItems} value={filters.context} onValueChange={value => onChange({ ...filters, context: value ?? "all" })} />
      </div>
      <div className="w-60">
        <Input
          label="搜索"
          placeholder="搜索模型名称/ID"
          value={filters.keyword}
          onChange={event => onChange({ ...filters, keyword: event.target.value })}
          onKeyDown={event => { if (event.key === "Enter") onSearch(); }}
        />
      </div>
      <Button onClick={onSearch}>查询</Button>
      <Button variant="secondary" aria-label="重置筛选" onClick={onReset}>
        <ArrowsClockwiseIcon className="size-4" />
      </Button>
      {extra}
    </div>
  );
}
