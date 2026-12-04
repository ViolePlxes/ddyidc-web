import { Input, TagInput } from "@cloudflare/kumo";
import { useEffect, useMemo, useRef, useState } from "react";
import { vendorOf } from "./aiModelMeta";

export interface ModelTagOption {
  modelId: string;
  name: string;
}

/**
 * TagInput 外观 + 下拉选择：已选模型以标签显示，下拉里也是同样的小标签，
 * 点一下加入、再点一下移除。
 */
export function ModelTagPicker({
  options,
  value,
  onChange,
  placeholder = "选择模型",
}: {
  options: ModelTagOption[];
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [keyword, setKeyword] = useState("");
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (container.current && !container.current.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const rows = useMemo(() => {
    const text = keyword.trim().toLowerCase();
    return options.filter(option => !text || option.modelId.toLowerCase().includes(text) || option.name.toLowerCase().includes(text));
  }, [options, keyword]);

  const groups = useMemo(() => {
    const map = new Map<string, ModelTagOption[]>();
    for (const row of rows) {
      const vendor = vendorOf(row.modelId);
      const list = map.get(vendor);
      if (list) list.push(row);
      else map.set(vendor, [row]);
    }
    return [...map.entries()].sort((left, right) => left[0].localeCompare(right[0], "zh-CN"));
  }, [rows]);

  const toggle = (modelId: string) => {
    onChange(value.includes(modelId) ? value.filter(item => item !== modelId) : [...value, modelId]);
  };

  return (
    <div ref={container} className="relative">
      <div onClick={() => setOpen(true)} onFocus={() => setOpen(true)}>
        <TagInput
          aria-label="展示的模型"
          value={value}
          onValueChange={onChange}
          placeholder={placeholder}
        />
      </div>
      {open ? (
        <div className="absolute z-30 mt-1 grid w-full gap-2 rounded-lg border border-kumo-line bg-kumo-base p-3 shadow-lg">
          <Input aria-label="搜索模型" placeholder="搜索模型名称/ID" value={keyword} onChange={event => setKeyword(event.target.value)} />
          <div className="grid max-h-64 gap-3 overflow-y-auto">
            {groups.map(([vendor, items]) => (
              <div key={vendor} className="grid gap-1.5">
                <span className="text-base text-kumo-subtle">{vendor}</span>
                <div className="flex flex-wrap gap-1.5">
                  {items.map(option => {
                    const selected = value.includes(option.modelId);
                    return (
                      <button
                        key={option.modelId}
                        type="button"
                        aria-pressed={selected}
                        title={`${option.name} · ${option.modelId}`}
                        onClick={() => toggle(option.modelId)}
                        className={`inline-flex max-w-full items-center gap-1 rounded-md border px-2 py-0.5 text-base ${selected ? "border-kumo-brand bg-kumo-tint text-kumo-strong" : "border-kumo-line bg-kumo-base text-kumo-default hover:bg-kumo-tint"}`}
                      >
                        <span className="truncate">{option.modelId}</span>
                        {selected ? <span aria-hidden>×</span> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            {!rows.length ? <span className="text-base text-kumo-subtle">没有匹配的模型</span> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
