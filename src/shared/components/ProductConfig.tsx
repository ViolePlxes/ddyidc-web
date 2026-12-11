import { ConfigurableTable } from "./ConfigurableTable";
import { catalogCell, catalogTableColumns } from "./catalogSpecTable";
import { useCertificationGate } from "./CertificationGate";
import { Badge, Banner, Button, Checkbox, InputGroup, LayerCard, Loader, Popover, Radio, Select } from "@cloudflare/kumo";
import { CaretDownIcon, CaretUpIcon, LinuxLogoIcon, MinusIcon, PlusIcon, ShoppingCartIcon, SquaresFourIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { consoleApi } from "../api/console";
import { getApiMessage } from "../api/request";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import type {
  ConfigOption,
  CatalogProduct,
  OrderDraft,
  OrderPage,
  ProductDetail,
  ProductSpec,
} from "../api/console";
import { useCartStore } from "../stores/cart";
import { useAuthStore } from "../stores/auth";
import { InstancePasswordInput } from "./InstancePasswordInput";
import { generatePassword } from "../utils/credentials";
import { instancePasswordIssues } from "../utils/instancePassword";
import { cycleLabels } from "../utils/format";
import { saveOrderDraft } from "../utils/orderDraft";
import { clearOrderPrefill, readOrderPrefill, saveOrderPrefill } from "../utils/orderPrefill";
import { isUpstreamProduct } from "../utils/productCatalog";
import { choiceLabel, isQuantityOption, configurationVisible, configurationInitialValue, configurationArray, configurationDisplayValue, isAdjustableOption, optionIndex, optionValueAt, usesResourceSlider, isResourceOption, optionValueCount, withoutZeroPrice, parseSpecConfig } from "../utils/productOptions";
import { Slider } from "../vendor/kumo-slider/Slider";
import { ProductCustomFields, customFieldsIncomplete } from "./ProductCustomFields";
import type { ProductStep } from "./ProductSteps";
import { Tabs } from "./Tabs";
import { MobileProductSpecs } from "./MobileSpecList";
import { useCatalogDesktopLayout } from "../hooks/useMediaQuery";

const cycleMonths: Record<string, number> = {
  monthly: 1,
  quarterly: 3,
  semiannually: 6,
  annually: 12,
};

const fieldOrder = ["cpu", "memory", "traffic","storage_mode", "system_disk", "data_disk", "ip_num", "network", "bandwidth", "defense"];

const regionFields = ["data_center", "region", "area", "区域"];
function isRegionOption(option: ConfigOption) {
  return regionFields.includes(option.field.trim().toLowerCase());
}

function locationKey(value: string): string | undefined {
  const name = value.trim().toLowerCase();
  if (/香港|hong\s*kong/.test(name)) return "hk";
  if (/美国|洛杉矶|los\s*angeles|united\s*states|\busa\b/.test(name)) return "us";
  if (/日本|东京|tokyo|japan/.test(name)) return "jp";
  if (/韩国|首尔|seoul|korea/.test(name)) return "kr";
  if (/台湾|台北|taipei|taiwan/.test(name)) return "tw";
  if (/新加坡|singapore/.test(name)) return "sg";
  if (/马来西亚|吉隆坡|malaysia|kuala\s*lumpur/.test(name)) return "my";
  if (/泰国|曼谷|thailand|bangkok/.test(name)) return "th";
  if (/越南|河内|vietnam|hanoi/.test(name)) return "vn";
  if (/菲律宾|马尼拉|philippines|manila/.test(name)) return "ph";
  if (/印度|孟买|india|mumbai/.test(name)) return "in";
  if (/德国|法兰克福|germany|frankfurt/.test(name)) return "de";
  if (/英国|伦敦|united\s*kingdom|london/.test(name)) return "uk";
  if (/法国|巴黎|france|paris/.test(name)) return "fr";
  if (/荷兰|阿姆斯特丹|netherlands|amsterdam/.test(name)) return "nl";
  if (/澳大利亚|悉尼|australia|sydney/.test(name)) return "au";
  if (/加拿大|多伦多|canada|toronto/.test(name)) return "ca";
  return undefined;
}

function isLocationIPGroup(option: ConfigOption, region?: ConfigOption) {
  if (!region || option.field !== "ip_num" || !option.options.length) return false;
  if (!/分组|地区|地域|位置|location|region/i.test(option.name)) return false;
  const regionKeys = new Set(region.options.map((choice) => locationKey(choice.name)).filter(Boolean));
  return regionKeys.size > 0 && option.options.every((choice) => regionKeys.has(locationKey(choice.name)));
}

function matchingIPChoice(region: ConfigOption, regionValue: string, ipGroup: ConfigOption) {
  const regionName = region.options.find((choice) => choice.id === regionValue)?.name ?? "";
  const key = locationKey(regionName);
  return key ? ipGroup.options.find((choice) => locationKey(choice.name) === key) : undefined;
}

function WindowsMark() {
  return <span aria-hidden="true" className="grid size-8 shrink-0 grid-cols-2 gap-0.5">
    <span className="rounded-[1px] bg-[#F25022]" />
    <span className="rounded-[1px] bg-[#7FBA00]" />
    <span className="rounded-[1px] bg-[#00A4EF]" />
    <span className="rounded-[1px] bg-[#FFB900]" />
  </span>;
}

const osLogos: Record<string, { slug: string; color: string }> = {
  CentOS: { slug: "centos", color: "#262577" },
  Ubuntu: { slug: "ubuntu", color: "#E95420" },
  Debian: { slug: "debian", color: "#A81D33" },
  Fedora: { slug: "fedora", color: "#294172" },
  AlmaLinux: { slug: "almalinux", color: "#0F4266" },
  Rocky: { slug: "rockylinux", color: "#10B981" },
};

function ImageFamilyMark({ name }: { name: string }) {
  if (/windows/i.test(name)) return <WindowsMark />;
  const logo = Object.entries(osLogos).find(([family]) => name.toLowerCase().includes(family.toLowerCase()))?.[1];
  if (!logo) return <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-md bg-kumo-tint text-kumo-strong"><LinuxLogoIcon size={20} weight="fill" /></span>;
  const mask = `url(/os-logos/${logo.slug}.svg)`;
  return <span
    aria-hidden="true"
    className="size-8 shrink-0"
    style={{
      backgroundColor: logo.color,
      maskImage: mask,
      WebkitMaskImage: mask,
      maskRepeat: "no-repeat",
      WebkitMaskRepeat: "no-repeat",
      maskPosition: "center",
      WebkitMaskPosition: "center",
      maskSize: "contain",
      WebkitMaskSize: "contain",
    }}
  />;
}

const initialValue = configurationInitialValue;

function quantityOptionPrice(option: ConfigOption, selectedValue: string): number {
  const value = Number(selectedValue);
  if (!Number.isFinite(value)) return 0;
  return option.options.reduce((sum, tier) => {
    const minimum = tier.min ?? 0;
    if (!tier.price || value < minimum) return sum;
    const maximum = tier.max && tier.max > 0 ? tier.max : value;
    const upper = Math.min(value, maximum);
    const step = tier.step && tier.step > 0 ? tier.step : 1;
    const units = minimum === 0 ? upper / step : (upper - minimum + step) / step;
    return sum + Math.max(0, units) * tier.price;
  }, 0);
}

function numericPart(value: string): number | null {
  const match = value.match(/\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
}

function matchSpecChoice(option: ConfigOption, target: number): string | undefined {
  return option.options.find((choice) => numericPart(choice.name) === target)?.id;
}

function optionTitle(field: string, fallback: string) {
  const labels: Record<string, string> = {
    storage_mode: "存储模式",
    system_disk: "系统盘",
    data_disk: "数据盘",
    ip_num: "公网 IP",
    network: "计费方式 / 网络类型",
    bandwidth: "带宽",
    defense: "防御峰值",
  };
  return labels[field] ?? fallback;
}

// === 可拆卸：机型分类展示层 BEGIN（对应后端 internal/product/modelcategory）===
// 仅当选项值带 groupName/badgeText 时才改变标签，其他供应商的数据没有这些字段，渲染结果不变。
// 关闭：后端设置 DDYIDC_CPU_MODEL_CATEGORY=off（前端无需改动，数据为空即不生效）。
function modelCategoryLabel(choice: ConfigOption["options"][number], text: string) {
  if (!choice?.groupName && !choice?.badgeText) return text;
  return <span className="inline-flex items-center gap-1">{text}
    {choice.badgeText ? <Badge variant={(choice.badgeVariant || "error") as "error"}>{choice.badgeText}</Badge> : null}
    {choice.groupName ? <span className="text-kumo-subtle">· {choice.groupName}</span> : null}
  </span>;
}
// === 可拆卸：机型分类展示层 END ===

export function ProductOptionControl({
  option,
  value,
  disabled,
  onChange,
}: {
  option: ConfigOption;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const pageSize = 25;
  const [quantityPage, setQuantityPage] = useState(() => Math.max(0, Math.floor((Number(value) - option.min) / (option.step || 1) / pageSize)));
  if (option.optionType==="unsupported") return <Banner variant="error" title="此配置暂不可用" description="该商品配置协议尚未完成验证，请联系管理员。"/>;
  if(option.optionType==="multi_select") {const values=configurationArray(value);return <div className="flex flex-wrap gap-4">{option.options.map(choice=><Checkbox key={choice.id} label={choiceLabel(choice)} disabled={disabled} checked={values.includes(choice.id)} onCheckedChange={checked=>onChange(JSON.stringify(checked?[...values,choice.id].sort():values.filter(id=>id!==choice.id)))}/>)}</div>;}
  if(option.optionType==="cascade") {const path=configurationArray(value);const levels: ConfigOption["options"][]=[];let choices=option.options;for(let i=0;i<32&&choices.length;i++){levels.push(choices);const choice=choices.find(c=>c.id===path[i]);choices=choice?.children??[];}return <div className="grid gap-3 sm:grid-cols-2">{levels.map((items,index)=><Select key={index} label={`${option.name} ${index+1}`} value={path[index]??""} items={Object.fromEntries(items.map(c=>[c.id,c.name]))} disabled={disabled} onValueChange={next=>{if(next)onChange(JSON.stringify([...path.slice(0,index),next]));}}/>)}</div>;}
  if (!usesResourceSlider(option)) {
    const quantityCount = optionValueCount(option);
    const page = Math.min(quantityPage, Math.max(0, Math.ceil(quantityCount / pageSize) - 1));
    const tabs = isQuantityOption(option)
      ? Array.from({ length: Math.min(pageSize, quantityCount - page * pageSize) }, (_, index) => {
        const quantity = Number((option.min + (page * pageSize + index) * (option.step || 1)).toFixed(8));
        return { value: String(quantity), label: `${quantity} ${option.unit || ""}`.trim(), disabled };
      })
      : option.options.map((choice) => ({
        value: choice.id,
        // 可拆卸：机型分类标签（无分类数据时与 choiceLabel 完全一致）
        label: modelCategoryLabel(choice, choiceLabel(choice)),
        disabled,
      }));
    return <div className="grid min-w-0 gap-2">
      {/* 可拆卸：机型分类描述（选中项带 groupDescription 时才出现）*/}
      {(() => {
        const current = option.options.find((choice) => choice.id === value);
        return current?.groupDescription ? <p className="text-sm text-kumo-subtle">{current.groupDescription}</p> : null;
      })()}
      {tabs.length <= 6
        ? <div className="min-w-0 overflow-x-auto p-1"><Radio.Group appearance="segmented" aria-label={option.name} value={value} onValueChange={onChange} disabled={disabled}>{tabs.map(choice => <Radio.Item key={choice.value} value={choice.value} label={choice.label} disabled={choice.disabled} />)}</Radio.Group></div>
        : <Tabs aria-label={option.name} variant="segmented" value={value} onValueChange={onChange} tabs={tabs} />}
      {isQuantityOption(option) && quantityCount > pageSize ? <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" disabled={disabled || page === 0} onClick={() => setQuantityPage(page - 1)}>上一组</Button>
        <span className="text-sm text-kumo-subtle">当前选择：{value} {option.unit} · 第 {page + 1} / {Math.ceil(quantityCount / pageSize)} 组</span>
        <Button variant="secondary" size="sm" disabled={disabled || (page + 1) * pageSize >= quantityCount} onClick={() => setQuantityPage(page + 1)}>下一组</Button>
      </div> : null}
    </div>;
  }
  if (isQuantityOption(option)) {
    const current = Number(value);
    const step = option.step || 1;
    const immutable = disabled || option.min === option.max;
    const change = (next: number) => onChange(String(Math.min(option.max, Math.max(option.min, next))));
    return (
      <div className="grid min-w-0 gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <Button variant="secondary" size="sm" shape="square" className="size-6 shrink-0" icon={<MinusIcon />} aria-label={`减少${option.name}`} disabled={immutable || current <= option.min} onClick={() => change(current - step)} />
          <Slider size="sm" getAriaLabel={() => `${option.name} ${option.unit}`.trim()} formatValue={(next) => `${next} ${option.unit}`.trim()} className="min-w-0 flex-1" min={option.min} max={option.max} step={step} value={current} disabled={immutable}
            onValueChange={(next) => change(typeof next === "number" ? next : next[0] ?? current)} />
          <Button variant="secondary" size="sm" shape="square" className="size-6 shrink-0" icon={<PlusIcon />} aria-label={`增加${option.name}`} disabled={immutable || current >= option.max} onClick={() => change(current + step)} />
        </div>
      </div>
    );
  }
  const index = optionIndex(option, value);
  const selectIndex = (next: number) => {
    const id = optionValueAt(option, next);
    if (id !== undefined) onChange(id);
  };
  return (
    <div className="flex min-w-0 items-start gap-2">
      <Button variant="secondary" size="sm" shape="square" className="size-6 shrink-0" icon={<MinusIcon />} aria-label={`减少${option.name}`} disabled={disabled || index === 0} onClick={() => selectIndex(index - 1)} />
      <Slider size="sm" getAriaLabel={() => `${option.name}档位`} formatValue={(next) => option.options[next - 1] ? choiceLabel(option.options[next - 1]!).replace(/\s*（\+¥[^）]+）$/, "") : next} className="min-w-0 flex-1" min={1} max={Math.max(2, option.options.length)} step={1} value={index + 1} disabled={disabled || option.options.length < 2}
        onValueChange={(next) => selectIndex((typeof next === "number" ? next : next[0] ?? index + 1) - 1)} />
      <Button variant="secondary" size="sm" shape="square" className="size-6 shrink-0" icon={<PlusIcon />} aria-label={`增加${option.name}`} disabled={disabled || index >= option.options.length - 1} onClick={() => selectIndex(index + 1)} />
    </div>
  );
}

function SpecTable({ specs, selectedId, onSelect, catalogSelection, referencePrice, product }: { specs: ProductSpec[]; selectedId: string; onSelect: (spec: ProductSpec) => void; catalogSelection: boolean; referencePrice?: number; product: ProductDetail }) {
  // The same draggable-column table the ordering page renders: one catalogue-shaped row
  // per specification, so both pages share the columns, the ordering and the widths.
  const rows = useMemo<CatalogProduct[]>(() => specs.map((spec) => ({
    ...product,
    id: spec.id,
    name: spec.name,
    price: referencePrice ?? spec.price,
    stock: spec.stock ?? null,
    catalogSpec: spec,
  })), [product, referencePrice, specs]);
  // Below `xl` the ten-column table is replaced by the shared mobile spec cards.
  const desktop = useCatalogDesktopLayout();
  return (
    <LayerCard className=" overflow-hidden p-0">
      <div className="grid gap-1 p-5">
        <h2 className="text-lg font-semibold text-kumo-strong">{catalogSelection ? "销售规格" : "计算规格"}</h2>
        <p className="text-sm text-kumo-subtle">规格与价格以当前商品展示为准。</p>
      </div>
      {specs.length ? (desktop ? (
        <Radio.Group aria-label="计算规格" value={selectedId} onValueChange={(value) => { const spec = specs.find((item) => item.id === value); if (spec) onSelect(spec); }} className="min-w-0">
          <ConfigurableTable<CatalogProduct>
            columns={catalogTableColumns}
            rows={rows}
            storageKey={`ddyidc-console-product-specs:${product.id}`}
            label="计算规格"
            stickyEdges
            renderCell={catalogCell}
            rowKey={(item) => item.id}
            rowProps={(item) => ({ variant: item.id === selectedId ? "selected" : "default" })}
            emptyContent="该商品暂无可选规格"
          />
        </Radio.Group>
      ) : (
        <div className="px-5 pb-5">
          <MobileProductSpecs specs={specs} selectedId={selectedId} onSelect={onSelect} referencePrice={referencePrice} />
        </div>
      )) : (
        <div className="border-t border-kumo-line p-5 text-sm text-kumo-subtle">规格待配置。运营完成商品规格配置后即可购买。</div>
      )}
    </LayerCard>
  );
}

export function ProductConfig({
  product,
  orderPage,
  billTarget,
  billBar,
  billLoading = false,
  catalogSelection = false,
  onSteps,
  barSnapshotRef,
  amountsRef,
  onShowDetail,
  detailOpen = false,
  detailPresentation = "dialog",
}: {
  product: ProductDetail;
  orderPage?: OrderPage;
  billTarget?: HTMLElement | null;
  /** Bottom checkout bar host. The bar renders this component's own amount and
   * purchase gate, so no price or checkout logic is duplicated. */
  billBar?: HTMLElement | null;
  billLoading?: boolean;
  catalogSelection?: boolean;
  /** Reports the step trail upward so the hosting page can keep it mounted
   * (and unchanged) while the next product's configuration is loading. */
  onSteps?: (steps: ProductStep[], clipboardText: string) => void;
  /** Holds the last committed checkout bar. The hosting page renders it (inert)
   * while the next config loads, so the bar never blanks out on a switch. */
  barSnapshotRef?: { current: import("react").ReactNode };
  /** Last confirmed amounts, shared with the page so a newly mounted config can
   * keep showing a price while its first quote is in flight. */
  amountsRef?: { current: { total: number; monthly: number; renewal: number; unit: number } };
  onShowDetail?: () => void;
  /** Whether the detail view is currently expanded (label/aria only). */
  detailOpen?: boolean;
  /** `popover` opens the bill in a compact hover popover (order page);
   * `dialog` keeps the portal + `MobileBillDock` flow (product detail page). */
  detailPresentation?: "dialog" | "popover";
}) {
  const navigate = useNavigate();
  const desktopLayout = useCatalogDesktopLayout();
  const [detailPopoverOpen, setDetailPopoverOpen] = useState(false);
  const detailCloseTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(detailCloseTimer.current), []);
  const openDetailPopover = () => {
    window.clearTimeout(detailCloseTimer.current);
    setDetailPopoverOpen(true);
  };
  const scheduleDetailClose = () => {
    window.clearTimeout(detailCloseTimer.current);
    detailCloseTimer.current = window.setTimeout(() => setDetailPopoverOpen(false), 150);
  };
  const customFieldSchema=orderPage?.customFields??[];
  // Restore what the visitor configured before being sent to sign in.
  const [prefill] = useState(() => readOrderPrefill(product.id));
  const [customFields,setCustomFields]=useState<Record<string,string>>(() => prefill?.customFields ?? {});
  useEffect(()=>setCustomFields({}),[product.id]);
  const customFieldsMissing=customFieldsIncomplete(customFieldSchema,customFields);
  const options = useMemo(() => orderPage?.configOptions ?? product.configOptions ?? [], [orderPage, product.configOptions]);
  const regionOption = options.find(isRegionOption);
  const derivedIPGroup = options.find((option) => isLocationIPGroup(option, regionOption));
  const cycles = useMemo(() => !product.readOnly && orderPage?.cycles?.length
    ? orderPage.cycles
    : [{ billingcycle: product.cycle || "monthly", label: cycleLabels[product.cycle] ?? product.cycle ?? "月付", price: product.price, setupFee: 0 }], [orderPage, product.cycle, product.price, product.readOnly]);
  const [selected, setSelected] = useState<Record<string, string>>(() => prefill?.config ?? {});
  const [selectedSpecId, setSelectedSpecId] = useState(prefill?.specId ?? product.specs[0]?.id ?? "");
  const [cycle, setCycle] = useState(prefill?.cycle ?? cycles[0]?.billingcycle ?? "monthly");
  const [quantity, setQuantity] = useState(prefill?.quantity ?? 1);
  // The quantity is editable in the middle of the stepper (Kumo Pagination
  // style): a draft string keeps typing natural, and blur/Enter clamps 1–10.
  const [quantityDraft, setQuantityDraft] = useState("1");
  // Keep the current shape recoverable while the visitor is away signing in.
  useEffect(() => {
    saveOrderPrefill({ productId: product.id, config: selected, specId: selectedSpecId, cycle, quantity, customFields });
  }, [product.id, selected, selectedSpecId, cycle, quantity, customFields]);
  useEffect(() => setQuantityDraft(String(quantity)), [quantity]);
  const commitQuantity = () => {
    const parsed = Number.parseInt(quantityDraft, 10);
    const next = Number.isFinite(parsed) ? Math.min(10, Math.max(1, parsed)) : quantity;
    setQuantity(next);
    setQuantityDraft(String(next));
  };

  const [password, setPassword] = useState(generatePassword);
  const passwordIssues = options.length ? instancePasswordIssues(password) : [];
  const [openImageGroup, setOpenImageGroup] = useState<string | null>(null);
  const [imageExpanded, setImageExpanded] = useState(false);
  const [imageCapacity, setImageCapacity] = useState(99);
  const [imagePopoverSide, setImagePopoverSide] = useState<"top" | "bottom">("bottom");
  const imageGridRef = useRef<HTMLDivElement>(null);
  const certification = useCertificationGate();
  const addCart = useCartStore((state) => state.add);
  // A visitor who is not signed in may still read and configure this page, so the
  // purchase actions hand off to the sign-in page instead of being dead buttons.
  const sessionUser = useAuthStore((state) => state.user);
  const needSignIn = !sessionUser;
  const signInHref = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;

  useEffect(() => {
    const next = Object.fromEntries(options.map((option) => [option.id, initialValue(option)]));
    if (regionOption && derivedIPGroup) {
      const match = matchingIPChoice(regionOption, next[regionOption.id] ?? initialValue(regionOption), derivedIPGroup);
      if (match) next[derivedIPGroup.id] = match.id;
    }
    setSelected(next);
    setSelectedSpecId(product.specs[0]?.id ?? "");
  }, [product.id, options, product.specs, regionOption, derivedIPGroup]);

  const selectedRegionValue = regionOption ? selected[regionOption.id] ?? initialValue(regionOption) : "";
  useEffect(() => {
    if (!regionOption || !derivedIPGroup || !selectedRegionValue) return;
    const match = matchingIPChoice(regionOption, selectedRegionValue, derivedIPGroup);
    if (!match) return;
    setSelected((current) => current[derivedIPGroup.id] === match.id ? current : { ...current, [derivedIPGroup.id]: match.id });
  }, [derivedIPGroup, regionOption, selectedRegionValue]);

  useEffect(() => setCycle(cycles.find(c=>c.billingcycle in cycleMonths)?.billingcycle ?? cycles[0]?.billingcycle ?? "monthly"), [product.id, cycles]);

  // kkidc 每条规格允许的带宽下限不同（2 核 2 G 至少 5 M、8 核 8 G 至少 10 M）。
  // 报价被带宽拒绝时，按台阶向上试一次，把首个可用值钉住，避免用户卡在「报价失败」。

  const selectedSpec = product.specs.find((spec) => spec.id === selectedSpecId) ?? product.specs[0] ?? null;
  // A supplier-backed specification pins the options its upstream package fixes
  // (机型/CPU/内存). Those values come from the specification itself, so the customer
  // cannot pick a shape the supplier does not sell, and the quote/order carries them.
  const pinnedConfig = useMemo(() => parseSpecConfig(selectedSpec?.upstreamConfig), [selectedSpec?.upstreamConfig]);
  const valueOf = (option: ConfigOption) => pinnedConfig[option.id] ?? selected[option.id] ?? initialValue(option);
  const bandwidthOption = options.find((option) => option.field === "bandwidth");
  const imageOption = options.find((option) => option.field === "image");
  const effectiveSelection=Object.fromEntries(options.map(o=>[o.id,valueOf(o)]));
  const displayedOptions = options
    .filter(option=>configurationVisible(option,effectiveSelection))
    .filter(option => !(option.id in pinnedConfig))
    .filter(isAdjustableOption)
    .filter(option => option.field !== "cpu" || product.configMode === "elastic" || !product.specs.length)
    .filter((option) => !isRegionOption(option) && option !== derivedIPGroup && option.field !== "image")
    .sort((a, b) => {
      const ai = fieldOrder.indexOf(a.field); const bi = fieldOrder.indexOf(b.field);
      return (ai < 0 ? fieldOrder.length : ai) - (bi < 0 ? fieldOrder.length : bi);
    });
  const imageGroups = useMemo(() => orderPage?.imageGroups?.length
    ? orderPage.imageGroups
    : imageOption?.options.length ? [{ name: "全部镜像", child: imageOption.options }] : [], [imageOption, orderPage]);

  useEffect(() => {
    const node = imageGridRef.current;
    if (!node) return;
    const measure = () => setImageCapacity(Math.max(1, Math.floor((node.clientWidth + 12) / (190 + 12))));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [imageGroups.length]);

  const selectedImage = imageOption ? selected[imageOption.id] ?? initialValue(imageOption) : "";
  const selectedImageGroup = imageGroups.find((item) => item.child.some((choice) => choice.id === selectedImage)) ?? imageGroups[0];
  const selectedImageChoice = selectedImageGroup?.child.find((choice) => choice.id === selectedImage);
  const imageOverflow = imageGroups.length > imageCapacity;
  // The collapsed row always keeps at least one family card; on a phone the
  // "更多系统" tile used to take the only slot and every family disappeared.
  // A family picked from the expanded list also stays visible when collapsed.
  const collapsedImageGroups = (() => {
    const slots = Math.max(1, imageCapacity - 1);
    const head = imageGroups.slice(0, slots);
    return selectedImageGroup && !head.includes(selectedImageGroup)
      ? [selectedImageGroup, ...head.slice(0, slots - 1)]
      : head;
  })();
  const visibleImageGroups = imageExpanded || !imageOverflow ? imageGroups : collapsedImageGroups;
  const imageSlots = imageExpanded ? visibleImageGroups.length : Math.min(imageCapacity, visibleImageGroups.length + (imageOverflow ? 1 : 0));

  const selectSpec = (spec: ProductSpec) => {
    setSelectedSpecId(spec.id);
    setSelected((current) => {
      const next = { ...current };
      const cpu = options.find((option) => option.field === "cpu");
      const memory = options.find((option) => option.field === "memory");
      const memoryValue = numericPart(spec.memory);
      const cpuMatch = cpu ? matchSpecChoice(cpu, spec.vcpu) : undefined;
      const memoryMatch = memory && memoryValue !== null ? matchSpecChoice(memory, memoryValue) : undefined;
      if (cpuMatch) next[cpu!.id] = cpuMatch;
      if (memoryMatch) next[memory!.id] = memoryMatch;
      return next;
    });
  };

  const selectedCycle = cycles.find((item) => item.billingcycle === cycle) ?? cycles[0];
  const durationMonth = cycleMonths[selectedCycle?.billingcycle ?? cycle] ?? 1;
  const selectedOptions = useMemo(() => options.filter(option=>configurationVisible(option,Object.fromEntries(options.map(o=>[o.id,valueOf(o)])))).map((option, index) => {
    const value = valueOf(option);
    return {
      id: option.id,
      field: option.field,
      value,
      displayName: option.name || option.field,
      displayValue: configurationDisplayValue(option,value),
      position: index,
    };
  }), [options, selected, pinnedConfig]);
  const optionPrice = options.reduce((sum, option) => {
	if (product.readOnly) return 0;
    const value = selected[option.id] ?? initialValue(option);
    if (!isUpstreamProduct(product) && selectedSpec?.priceMode === "fixed" && (option.field === "cpu" || option.field === "memory")) return sum;
    return sum + (isQuantityOption(option) ? quantityOptionPrice(option, value) : (option.options.find((item) => item.id === value)?.price ?? 0));
  }, 0);
  const monthlyReference = cycles.find((item) => item.billingcycle === "monthly")?.price ?? product.price;
  const cycleDiscount = selectedCycle && monthlyReference > 0 ? selectedCycle.price / (monthlyReference * durationMonth) : 1;
  const monthlySpecPrice = selectedSpec?.price ?? product.price;
  const periodBase = (isUpstreamProduct(product) || !selectedSpec || selectedSpec.priceMode === "upstream") && selectedCycle ? selectedCycle.price : monthlySpecPrice * durationMonth * cycleDiscount;
  const dynamicPricing = isUpstreamProduct(product) && (options.length > 0 || customFieldSchema.length > 0) && !product.readOnly;
  const quoteInput = {localProductId: product.id, cycle: selectedCycle?.billingcycle ?? cycle, quantity, customFields,configOptions: Object.fromEntries(selectedOptions.map(option=>[option.id,option.value]))};
  const quoteKey = JSON.stringify(quoteInput);
  const [settledQuoteKey,setSettledQuoteKey] = useState(quoteKey);
  const [quoteExpired,setQuoteExpired] = useState(false);
  useEffect(()=>{const timer=window.setTimeout(()=>setSettledQuoteKey(quoteKey),300);return ()=>window.clearTimeout(timer);},[quoteKey]);
  // 上游每个规格允许的最低带宽不同（1 核 1 G 可用 3 M，2 核 2 G 最低 5 M）。
  // 选中规格后从控件最小值往上试，第一个能报价成功的就是该规格的最低带宽，
  // 这样默认就是「最低」而不是目录里带的 10 M。
  const probedSpecRef = useRef<string>("");
  const [probingBandwidth, setProbingBandwidth] = useState(false);
  useEffect(() => {
    if (!bandwidthOption || bandwidthOption.optionType !== "qty") return;
    if (!dynamicPricing || !orderPage) return;
    const specKey = `${product.id}:${selectedSpecId}`;
    if (!specKey || probedSpecRef.current === specKey) return;
    probedSpecRef.current = specKey;
    const min = bandwidthOption.min || 3;
    const max = Math.min(bandwidthOption.max || 100, min + 9);
    let cancelled = false;
    const run = async () => {
      setProbingBandwidth(true);
      try {
        for (let candidate = min; candidate <= max; candidate += 1) {
          if (cancelled) return;
          const payload = { ...quoteInput, configOptions: { ...quoteInput.configOptions, [bandwidthOption.id]: String(candidate) } };
          try {
            await consoleApi.productQuote(payload);
            if (cancelled) return;
            setSelected((current) => (current[bandwidthOption.id] === String(candidate) ? current : { ...current, [bandwidthOption.id]: String(candidate) }));
            return;
          } catch (error) {
            const message = String((error as { message?: string }).message ?? "");
            if (!/带宽|暂不可用/.test(message)) return;
          }
        }
      } finally {
        if (!cancelled) setProbingBandwidth(false);
      }
    };
    void run();
    return () => { cancelled = true; };
  }, [bandwidthOption?.id, bandwidthOption?.min, bandwidthOption?.max, dynamicPricing, orderPage, product.id, selectedSpecId]);
  const quoteQuery=useQuery({queryKey:["product-quote",settledQuoteKey],queryFn:({signal})=>consoleApi.productQuote(JSON.parse(settledQuoteKey),signal),enabled:dynamicPricing&&!customFieldsMissing&&Boolean(orderPage)&&settledQuoteKey===quoteKey,retry:false,staleTime:0,refetchOnWindowFocus:false,refetchOnReconnect:false});
  useEffect(()=>{setQuoteExpired(false);if(!quoteQuery.data)return;const timer=window.setTimeout(()=>setQuoteExpired(true),Math.max(0,quoteQuery.data.expiresAt*1000-Date.now()));return ()=>window.clearTimeout(timer);},[quoteQuery.data]);
  const liveQuote=settledQuoteKey===quoteKey&&!quoteExpired&&!quoteQuery.isFetching&&!quoteQuery.error?quoteQuery.data:undefined;

  // 带宽被上游拒绝时自动抬到下一档：每个报价 key 只抬一次，避免一次失败连跳多档
  const escalatedQuoteKeys = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!quoteQuery.error || !bandwidthOption || bandwidthOption.optionType !== "qty") return;
    if (escalatedQuoteKeys.current.has(settledQuoteKey)) return;
    const message = String((quoteQuery.error as { message?: string }).message ?? "");
    if (!/带宽|暂不可用/.test(message)) return;
    const current = Number(pinnedConfig[bandwidthOption.id] ?? selected[bandwidthOption.id] ?? bandwidthOption.default ?? 0);
    const max = bandwidthOption.max || 100;
    const nextValue = [5, 10, 20, 50, 80].find((step) => step > current) ?? max;
    const next = String(Math.min(nextValue, max));
    if (next === String(current)) return;
    escalatedQuoteKeys.current.add(settledQuoteKey);
    setSelected((value) => (value[bandwidthOption.id] === next ? value : { ...value, [bandwidthOption.id]: next }));
  }, [quoteQuery.error, settledQuoteKey, bandwidthOption?.id, bandwidthOption?.max, pinnedConfig, selected]);  const invalidCycle=!((selectedCycle?.billingcycle??cycle) in cycleMonths);
  const quoteBlocked=dynamicPricing&&(!liveQuote||invalidCycle||customFieldsMissing);
  const unitPrice = dynamicPricing ? Number(liveQuote?.unit ?? 0) : periodBase + optionPrice * durationMonth + (selectedCycle?.setupFee ?? 0);
  const total = dynamicPricing ? Number(liveQuote?.total ?? 0) : unitPrice * quantity;
  const nextRenewal = dynamicPricing ? Number(liveQuote?.renewal ?? 0) : (periodBase + optionPrice * durationMonth) * quantity;
  const monthlyEquivalent = durationMonth > 0 ? nextRenewal / durationMonth : nextRenewal;
  const selectedRegion = regionOption?.options.find((item) => item.id === selectedRegionValue)?.name ?? regionOption?.options[0]?.name ?? "默认地域";
  const selectedIPGroup = regionOption && derivedIPGroup ? matchingIPChoice(regionOption, selectedRegionValue, derivedIPGroup) : undefined;
  const chooseOption = (option: ConfigOption, next: string) => {
    setSelected((current) => {
      const updated = { ...current, [option.id]: next };
      if (regionOption && derivedIPGroup && option.id === regionOption.id) {
        const match = matchingIPChoice(regionOption, next, derivedIPGroup);
        if (match) updated[derivedIPGroup.id] = match.id;
      }
      return updated;
    });
  };
  const outOfStock = selectedSpec?.stock !== null && selectedSpec?.stock !== undefined ? selectedSpec.stock <= 0 : product.stock !== null && product.stock <= 0;
  const specsUnavailable = isUpstreamProduct(product) ? !orderPage : product.specs.length === 0;

  const draft = (): OrderDraft => ({
    customFields,customFieldSchema,quoteToken:liveQuote?.token, quoteExpiresAt:liveQuote?.expiresAt,requiresQuote:dynamicPricing,
    productId: product.id,
    productName: product.name,
    configMode: product.configMode,
    selectedSpec,
    configOptions: selectedOptions,
    billingCycle: selectedCycle?.billingcycle ?? cycle,
    cycleLabel: selectedCycle?.label || cycleLabels[selectedCycle?.billingcycle ?? cycle] || cycle,
    durationMonth,
    quantity,
    unitPriceYuan: unitPrice,
    totalYuan: total,
    hostname: "",
    password: options.length || customFieldSchema.length ? password : "",
  });

  const anchor = (name: string) => `product-${product.id}-${name}`;
  const steps = [
    ...(catalogSelection ? [{ id: "catalog-specifications", title: "计算规格" }] : []),
    ...(regionOption && isAdjustableOption(regionOption) && configurationVisible(regionOption, effectiveSelection) ? [{ id: anchor(`option-${regionOption.id}`), title: optionTitle(regionOption.field, regionOption.name || "区域") }] : []),
    ...displayedOptions.map((option) => ({ id: anchor(`option-${option.id}`), title: optionTitle(option.field, option.name || option.field) })),
    ...(imageOption && imageGroups.length ? [{ id: anchor("images"), title: "操作系统" }] : []),
    { id: anchor("purchase"), title: "购买信息" },
  ];
  // One purchase gate for the desktop bill and the bottom checkout bar.
  const purchaseDisabled = product.readOnly || outOfStock || specsUnavailable || (!needSignIn && (billLoading || quoteBlocked || certification.busy || passwordIssues.length > 0));
  const addToCart = () => needSignIn ? window.location.assign(signInHref) : void certification.run(() => addCart(draft()));
  const buyNow = () => needSignIn ? window.location.assign(signInHref) : void certification.run(() => { saveOrderDraft(draft()); clearOrderPrefill(product.id); if (window.location.pathname.startsWith("/console")) navigate("/order/confirm", { viewTransition: true }); else window.location.assign("/order/confirm"); });
  // A disabled query is pending forever: an anonymous visitor has no quote request at all,
// so the price must not carry a spinner while they are only browsing.
const quoteActive = dynamicPricing && !customFieldsMissing;
// 切换规格/配置的瞬间立刻转圈，不等 300ms 防抖
const [quotePulse, setQuotePulse] = useState(false);
const quotePulseFirst = useRef(true);
useEffect(() => {
  if (quotePulseFirst.current) { quotePulseFirst.current = false; return; }
  setQuotePulse(true);
  const timer = window.setTimeout(() => setQuotePulse(false), 520);
  return () => window.clearTimeout(timer);
}, [selectedSpecId, quoteKey]);
const updating = billLoading || quotePulse || probingBandwidth || (quoteActive && (settledQuoteKey !== quoteKey || quoteQuery.isFetching || quoteQuery.isLoading));
  // While a new quote is in flight `liveQuote` is dropped, so keep the last
  // confirmed amounts on screen and mark the refresh with a Loader instead of
  // flashing "—" (or ¥0.00) on every configuration change. The page shares the
  // ref so a freshly mounted config keeps the price during its first quote too.
  const localAmounts = useRef({ total: 0, monthly: 0, renewal: 0, unit: 0 });
  const lastAmounts = amountsRef ?? localAmounts;
  if (!quoteBlocked) lastAmounts.current = { total, monthly: monthlyEquivalent, renewal: nextRenewal, unit: unitPrice };
  const stale = quoteBlocked && updating && lastAmounts.current.total > 0;
  const displayTotal = stale ? lastAmounts.current.total : total;
  const displayMonthly = stale ? lastAmounts.current.monthly : monthlyEquivalent;
  const displayRenewal = stale ? lastAmounts.current.renewal : nextRenewal;
  const displayUnit = stale ? lastAmounts.current.unit : unitPrice;
  // A quote is requested for visitors too. The list price is only a fallback for the case
  // where there is nothing better to show — no quote yet and no confirmed amounts from the
  // previous configuration. While a new quote is in flight the confirmed amounts stay on
  // screen, so switching a configuration never flashes "¥xx 起" on the way to the real price.
  const hasConfirmedAmount = lastAmounts.current.total > 0;
  const quoteUnavailable = dynamicPricing && !liveQuote;
  const showListPrice = needSignIn && quoteUnavailable && !hasConfirmedAmount;
  const referencePrice = showListPrice ? `¥${product.price.toFixed(2)} 起` : undefined;
  const referenceHint = showListPrice ? "登录后显示实时报价" : undefined;
  // The bar must say why it is blocked; the dialog keeps the detailed banners.
  // A quote refresh is not a block: it shows the Kumo Loader next to the amount
  // instead of a message that appears and disappears on every tweak.
  const barBlockedReason = needSignIn ? "登录后即可下单" : billLoading ? "正在加载配置"
    : product.readOnly ? "当前仅开放规格查询，暂不可购买"
    : outOfStock ? "所选规格库存不足，暂不可购买"
    : specsUnavailable ? "规格信息暂不可用"
    : passwordIssues.length ? "请先填写合规的初始密码"
    : quoteBlocked ? (customFieldsMissing ? "请先填写必填购买信息"
      : invalidCycle ? "此计费模式暂不可用"
      : dynamicPricing && quoteQuery.error ? "报价失败，请重新获取报价"
      : dynamicPricing && updating ? null
      : "报价暂不可用")
    : certification.busy ? "正在校验实名认证"
    : null;
  // Pre-submit summary for Breadcrumbs.Clipboard. Amounts come from the same
  // `total` / `monthlyEquivalent` as the bar; missing pieces drop their line.
  const clipboardSummary = (() => {
    const lines = ["【订购产品】下单前核对", `商品：${product.name}`];
    if (selectedSpec) {
      const facts = [selectedSpec.vcpu ? `${selectedSpec.vcpu} vCPU` : "", selectedSpec.memory || ""].filter(Boolean).join(" / ");
      lines.push(`规格：${selectedSpec.name}${facts ? `（${facts}）` : ""}`);
    }
    const configuration = selectedOptions
      .filter((option) => !(selectedSpec && (option.field === "cpu" || option.field === "memory")))
      .map((option) => ({ name: option.displayName, value: withoutZeroPrice(option.displayValue).trim() }))
      .filter((option) => option.value.length > 0)
      .map((option) => `${option.name} ${option.value}`);
    if (configuration.length) lines.push(`配置：${configuration.join(" · ")}`);
    lines.push(`周期：${selectedCycle?.label || cycleLabels[cycle] || cycle} ×${quantity}`);
    if (!quoteBlocked) lines.push(`当前应付：¥${total.toFixed(2)}（折合 ¥${monthlyEquivalent.toFixed(2)}/月）`);
    lines.push(`生成时间：${dayjs().format("YYYY-MM-DD HH:mm")}`);
    lines.push("金额为页面实时报价，以提交时校验结果为准。");
    return lines.join("\n");
  })();
  // Report the trail to the hosting page: it stays mounted (and unchanged)
  // while the next product's configuration loads, instead of collapsing to a
  // one-step placeholder and re-expanding.
  const stepsKey = steps.map((step) => `${step.id}|${step.title}`).join(">");
  const stepsReport = useRef({ steps, clipboard: clipboardSummary });
  stepsReport.current = { steps, clipboard: clipboardSummary };
  useEffect(() => {
    onSteps?.(stepsReport.current.steps, stepsReport.current.clipboard);
  }, [stepsKey, clipboardSummary, onSteps]);
  const bill = (
    <LayerCard
      aria-busy={billLoading}
      className={`grid gap-5 px-5 py-4${billLoading ? " pointer-events-none" : ""}`}
    >
      <div className="grid gap-1">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-kumo-subtle">当前应付</span>
          {updating ? <Loader size="sm" aria-label="正在获取最新报价" /> : null}
        </div>
        <strong className="text-sm font-semibold text-kumo-strong">{referencePrice ?? (quoteBlocked && !stale ? "—" : `¥${displayTotal.toFixed(2)}`)}</strong>
        <span className="text-sm text-kumo-subtle">{product.name} · {referenceHint ?? `单台本周期 ${quoteBlocked && !stale ? "—" : `¥${displayUnit.toFixed(2)}`}`}</span>
      </div>
      <div className="grid gap-2 border-t border-kumo-line pt-4 text-sm text-kumo-subtle">
        {selectedSpec ? <span>实例规格：{selectedSpec.name}</span> : <span>计算规格：{product.name}</span>}
        {selectedOptions.map((item) => <span key={`${item.id}-${item.field}`}>{item.displayName}：{withoutZeroPrice(item.displayValue)}</span>)}
        <span>购买周期：{selectedCycle?.label || cycleLabels[cycle] || cycle}</span>
        {detailPresentation === "dialog" ? <span>购买数量：{quantity} 台</span> : null}
        <span>折合月费：{quoteBlocked && !stale ? "—" : `¥${displayMonthly.toFixed(2)}`} / 月</span>
        <span>下次续费：{quoteBlocked && !stale ? "—" : `¥${displayRenewal.toFixed(2)}`}</span>
      </div>
      {dynamicPricing && invalidCycle ? <Banner variant="error" title="此计费模式暂不可用" description="请选择已支持的计费周期，或联系管理员。"/> : null}
      {dynamicPricing && quoteQuery.error ? <Banner variant="error" title="报价未完成" description={getApiMessage(quoteQuery.error)} /> : null}
      {dynamicPricing && (quoteQuery.error || quoteExpired) ? <Button variant="secondary" loading={quoteQuery.isFetching} onClick={()=>void quoteQuery.refetch()}>重新获取报价</Button> : null}
      {dynamicPricing && liveQuote ? <span className="text-sm text-kumo-subtle">安装费：¥{liveQuote.setup} · 报价以提交时校验结果为准</span> : null}
      {/* The order page moves these controls to the checkout bar; the product
          detail page keeps them inside its self-contained bill. */}
      {detailPresentation === "dialog" ? (
        <>
          <div className="grid gap-2"><span className="text-sm font-medium text-kumo-strong">购买数量</span><div className="flex items-center gap-3"><Button variant="secondary" shape="square" icon={<MinusIcon />} aria-label="减少购买数量" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))} /><strong className="min-w-20 text-center text-kumo-strong font-medium">{quantity} 台</strong><Button variant="secondary" shape="square" icon={<PlusIcon />} aria-label="增加购买数量" disabled={quantity >= 10} onClick={() => setQuantity((value) => Math.min(10, value + 1))} /></div></div>
          <Button variant="secondary" icon={<ShoppingCartIcon />} disabled={purchaseDisabled} onClick={addToCart}>加入购物车</Button>
          <Button disabled={purchaseDisabled} onClick={buyNow}>立即购买</Button>
        </>
      ) : null}
    </LayerCard>
  );
  const quantityControl = (
    <InputGroup aria-label="订购数量">
      <InputGroup.Button variant="secondary" aria-label="减少购买数量" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))}><MinusIcon size={16} /></InputGroup.Button>
      <InputGroup.Input
        aria-label="购买数量"
        className="text-center"
        style={{ width: 44 }}
        value={quantityDraft}
        onValueChange={(value) => setQuantityDraft(String(value).replace(/[^\d]/g, "").slice(0, 2))}
        onBlur={commitQuantity}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commitQuantity();
            event.currentTarget.blur();
          }
        }}
        inputMode="numeric"
        autoComplete="off"
        data-1p-ignore
        data-lpignore="true"
        data-form-type="other"
      />
      <InputGroup.Button variant="secondary" aria-label="增加购买数量" disabled={quantity >= 10} onClick={() => setQuantity((value) => Math.min(10, value + 1))}><PlusIcon size={16} /></InputGroup.Button>
    </InputGroup>
  );
  // 订购时长：订购页放在底部栏（紧凑 Select），商品详情页仍在购买信息卡里显示分段选项卡。
  const cycleTabs = (
    <Tabs variant="segmented" aria-label="购买时长" value={cycle} onValueChange={setCycle} tabs={cycles.map((item) => ({ value: item.billingcycle, disabled: dynamicPricing && !(item.billingcycle in cycleMonths), label: `${item.label || cycleLabels[item.billingcycle] || item.billingcycle}${!dynamicPricing && item.price ? ` ¥${item.price.toFixed(2)}` : ""}` }))} />
  );
  const cycleSelect = (
    <div className="w-20 shrink-0 [&_button]:h-9 [&_button]:min-h-9">
      <Select aria-label="订购时长" value={cycle} onValueChange={(value) => { if (value) setCycle(value); }} items={Object.fromEntries(cycles.map((item) => [item.billingcycle, item.label || cycleLabels[item.billingcycle] || item.billingcycle]))} />
    </div>
  );
  // Kumo Collapsible trigger look (DefaultTrigger): plain text + caret.
  const detailButtonClass = "m-0 flex min-h-11 cursor-pointer select-none items-center gap-1 border-none bg-transparent p-0 text-base font-medium text-kumo-default shadow-none disabled:cursor-not-allowed disabled:text-kumo-subtle";
  const detailLabel = (open: boolean) => (
    <>
      <span>{open ? "收起明细" : "查看明细"}</span>
      <span className="inline-grid w-4 shrink-0 place-items-center">
        <CaretDownIcon aria-hidden size={12} weight="bold" className={`block size-3 origin-center transition-transform duration-100 ease-out ${open ? "rotate-180" : ""}`} />
      </span>
    </>
  );
  const detailLinkClass = "m-0 flex min-h-11 cursor-pointer select-none items-center border-none bg-transparent p-0 text-sm font-medium text-kumo-default underline decoration-kumo-line underline-offset-4 shadow-none hover:decoration-kumo-default disabled:cursor-not-allowed disabled:text-kumo-subtle";
  const detailTrigger = detailPresentation === "popover" ? (
    <Popover.Root open={detailPopoverOpen} onOpenChange={setDetailPopoverOpen}>
      <Popover.Trigger
        render={
          <button
            type="button"
            onMouseEnter={desktopLayout ? openDetailPopover : undefined}
            onMouseLeave={desktopLayout ? scheduleDetailClose : undefined}
            className={detailLinkClass}
          >当前配置</button>
        }
      />
      <Popover.Content side="top" sideOffset={8} className="max-h-[min(70vh,32rem)] w-[min(30rem,calc(100vw-2rem))] max-w-none overflow-y-auto p-0">
        <div onMouseEnter={openDetailPopover} onMouseLeave={scheduleDetailClose} className="grid">
          {bill}
        </div>
      </Popover.Content>
    </Popover.Root>
  ) : (
    <button type="button" aria-expanded={detailOpen} disabled={!onShowDetail} onClick={onShowDetail} className={detailButtonClass}>{detailLabel(detailOpen)}</button>
  );
  const bar = (
    <div className="grid gap-1.5">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 xl:gap-x-5">
        {detailPresentation === "popover" ? (
          <div className="order-2 flex w-full min-w-0 items-center gap-2 md:order-none md:w-auto md:flex-none">
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden whitespace-nowrap text-sm text-kumo-subtle xl:inline">订购时长</span>
              {cycleSelect}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden whitespace-nowrap text-sm text-kumo-subtle xl:inline">订购数量</span>
              {quantityControl}
            </div>
            {detailTrigger}
          </div>
        ) : null}
        <span aria-hidden className="hidden h-8 w-px shrink-0 bg-kumo-line xl:block" />
        <div className="order-1 flex min-w-0 flex-1 items-center gap-2 md:order-none md:flex-none">
          <span className="hidden whitespace-nowrap text-sm text-kumo-subtle xl:inline">配置费用</span>
          <strong className="whitespace-nowrap text-xl font-semibold leading-none text-kumo-danger md:text-2xl">{referencePrice ?? (quoteBlocked && !stale ? "—" : `¥${displayTotal.toFixed(2)}`)}</strong>
          <span className="grid size-4 shrink-0 place-items-center">{updating ? <Loader size="sm" aria-label="正在获取最新报价" /> : null}</span>
          <span className="hidden whitespace-nowrap text-sm text-kumo-subtle 2xl:inline">折合 {quoteBlocked && !stale ? "—" : `¥${displayMonthly.toFixed(2)}`}/月</span>
          {barBlockedReason ? <span className="min-w-0 truncate text-sm text-kumo-danger" title={barBlockedReason}>{barBlockedReason}</span> : null}
        </div>
        <div className="order-1 ml-auto flex shrink-0 items-center gap-2 md:order-none">
          {detailPresentation === "popover" ? <Button variant="secondary" shape="square" className="size-9" icon={<ShoppingCartIcon />} aria-label="加入购物车" disabled={purchaseDisabled} onClick={addToCart} /> : null}
          <Button variant="primary" className="min-h-11 whitespace-nowrap px-6 text-base" disabled={purchaseDisabled} onClick={buyNow}>立即购买</Button>
        </div>
      </div>
    </div>
  );
  // Keep the hosting page's snapshot in sync with the committed bar; it renders
  // it (inert) while the next product's configuration is still loading.
  useEffect(() => {
    if (barSnapshotRef) barSnapshotRef.current = bar;
  });
  return (
    <>
      <div
        aria-busy={billLoading}
        className={`grid items-start gap-6${billLoading ? " pointer-events-none" : ""}`}
      >
        <div className="grid gap-5">
        {regionOption && isAdjustableOption(regionOption) && configurationVisible(regionOption, effectiveSelection) ? (
          <section id={anchor(`option-${regionOption.id}`)} className="scroll-mt-4 grid min-w-0 gap-3 border-t border-kumo-line py-12">
            <div><h2 className="text-lg font-semibold text-kumo-strong">区域</h2><p className="text-sm text-kumo-subtle">请选择资源所在区域，不同区域可用库存与价格可能不同。</p></div>
            <ProductOptionControl option={regionOption} value={selectedRegionValue} disabled={Boolean(product.readOnly)} onChange={(next) => chooseOption(regionOption, next)} />
            {derivedIPGroup ? <p className="text-sm text-kumo-subtle">IP 分组：<strong className="font-medium text-kumo-strong">{selectedIPGroup ? choiceLabel(selectedIPGroup) : "随区域自动匹配"}</strong>（随区域自动选择，不可单独切换）</p> : null}
          </section>
        ) : null}
        {!catalogSelection && (product.specs.length || !isUpstreamProduct(product)) ? <SpecTable product={product} specs={product.specs} selectedId={selectedSpecId} onSelect={selectSpec} catalogSelection={catalogSelection} referencePrice={isUpstreamProduct(product) ? product.price : undefined} /> : null}
        {!catalogSelection && selectedSpec ? (
          <LayerCard className=" px-5 py-4 text-sm"><span className="text-kumo-subtle">当前所选：</span><strong className="text-kumo-strong font-medium">{selectedRegion} · {selectedSpec.name}｜{selectedSpec.vcpu} vCPU｜{selectedSpec.memory} 内存</strong></LayerCard>
        ) : null}


        <div className="mt-[50px] grid">
        {displayedOptions.map((option) => {
          const value = selected[option.id] ?? initialValue(option);
          const isFixedResource = isQuantityOption(option) && isResourceOption(option);
          return (
            <section id={anchor(`option-${option.id}`)} key={`${option.id}-${option.field}`} className="scroll-mt-4 grid min-w-0 gap-3 border-t border-kumo-line py-12">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:gap-8">
                <div className="min-w-0 md:w-52 md:shrink-0 md:pt-1.5">
                  <h2 className="text-base font-semibold text-kumo-strong">{optionTitle(option.field, option.name || option.field)}</h2>
                  <p className="mt-0.5 text-sm text-kumo-subtle">{isQuantityOption(option) ? `范围 ${option.min}–${option.max}${option.unit ?? ""}，步长 ${option.step}${option.unit ?? ""}` : (option.name && option.name !== option.field && option.name !== optionTitle(option.field, option.name || option.field) ? option.name : "")}</p>
                </div>
                <div className="min-w-0 w-full flex-1">
                  <ProductOptionControl option={option} value={value} disabled={isFixedResource && product.configMode === "fixed"} onChange={(next) => setSelected((current) => ({ ...current, [option.id]: next }))} />
                </div>
              </div>
            </section>
          );
        })}
        </div>

        {imageOption && imageGroups.length ? (
          <section id={anchor("images")} className="scroll-mt-4 grid gap-4 border-t border-kumo-line py-12">
            <div><h2 className="text-lg font-semibold text-kumo-strong">操作系统</h2><p className="text-sm text-kumo-subtle">先选择系统家族，再选择需要安装的镜像版本。</p></div>
            <div ref={imageGridRef} className="grid gap-3" style={imageExpanded
              ? { gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }
              : { gridTemplateColumns: `repeat(${Math.max(1, imageSlots)}, minmax(0, 1fr))` }}>
              {visibleImageGroups.map((group) => {
                const groupSelected = selectedImageGroup?.name === group.name;
                const active = openImageGroup === group.name || (openImageGroup === null && groupSelected);
                const version = groupSelected && selectedImageChoice ? choiceLabel(selectedImageChoice) : "请选择版本";
                const cardClass = `flex h-[88px] w-full items-center gap-3 rounded-md border bg-kumo-base px-4 text-left transition-colors ${active ? "border-kumo-contrast" : "border-kumo-line hover:border-kumo-hairline hover:bg-kumo-elevated"}`;
                const content = <>
                  <ImageFamilyMark name={group.name} />
                  <span className="grid min-w-0 gap-0.5">
                    <span className="truncate text-base font-medium text-kumo-strong">{group.name}</span>
                    <span className={`truncate text-sm ${groupSelected ? "text-kumo-strong" : "text-kumo-subtle"}`}>{version}</span>
                  </span>
                </>;
                if (openImageGroup !== group.name) {
                  return <button key={group.name} type="button" className={cardClass} onClick={(event) => { const rect = event.currentTarget.getBoundingClientRect(); setImagePopoverSide(window.innerHeight - rect.bottom < 300 ? "top" : "bottom"); setOpenImageGroup(group.name); }}>{content}</button>;
                }
                return <Popover key={group.name} open onOpenChange={(open) => { if (!open) setOpenImageGroup(null); }}>
                  <Popover.Trigger render={<button type="button" className={cardClass}>{content}</button>} />
                  <Popover.Content side={imagePopoverSide} sideOffset={4} className="w-[280px] p-2">
                    <div className="grid gap-1">
                      {group.child.map((choice) => <Button key={choice.id} variant="ghost" size="sm" className={`w-full justify-start ${choice.id === selectedImage ? "bg-kumo-tint" : ""}`} onClick={() => { setSelected((current) => ({ ...current, [imageOption.id]: choice.id })); setOpenImageGroup(null); }}>
                        {choiceLabel(choice)}
                      </Button>)}
                    </div>
                  </Popover.Content>
                </Popover>;
              })}
              {imageOverflow && !imageExpanded ? <button type="button" aria-expanded="false" className="flex h-[88px] w-full items-center gap-3 rounded-md border border-kumo-line bg-kumo-base px-4 text-left transition-colors hover:border-kumo-hairline hover:bg-kumo-elevated" onClick={() => { setImageExpanded(true); setOpenImageGroup(null); }}>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-kumo-tint text-kumo-strong"><SquaresFourIcon size={20} /></span>
                <span className="grid min-w-0 gap-0.5"><span className="text-base font-medium text-kumo-strong">更多系统</span><span className="text-sm text-kumo-subtle">还有 {imageGroups.length - visibleImageGroups.length} 个</span></span>
              </button> : null}
              {imageExpanded && imageOverflow ? <button type="button" aria-expanded="true" className="flex h-[88px] w-full items-center gap-3 rounded-md border border-kumo-line bg-kumo-base px-4 text-left transition-colors hover:border-kumo-hairline hover:bg-kumo-elevated" onClick={() => { setImageExpanded(false); setOpenImageGroup(null); }}>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-kumo-tint text-kumo-strong"><CaretUpIcon size={20} /></span>
                <span className="grid min-w-0 gap-0.5"><span className="text-base font-medium text-kumo-strong">收起</span><span className="text-sm text-kumo-subtle">只显示一行</span></span>
              </button> : null}
            </div>

          </section>
        ) : null}

        <section id={anchor("purchase")} className="scroll-mt-4 grid gap-5 border-t border-kumo-line py-12">
          <h2 className="text-lg font-semibold text-kumo-strong">购买信息</h2>
          {detailPresentation === "popover" ? null : cycleTabs}
          {customFieldSchema.length ? <ProductCustomFields fields={customFieldSchema} values={customFields} onChange={setCustomFields}/> : null}
          {options.length || customFieldSchema.length ? <InstancePasswordInput value={password} onChange={setPassword} /> : null}
        </section>

        {certification.feedback}<Banner variant="error" title="合规警告" description="国内云产品须完成实名认证。严禁搭建色情、赌博、诈骗、挖矿、外挂、扫描、发包、加速、博彩、VOIP 等违法违规业务；严禁对外提供 VPN 服务、DDoS 攻击及其他危害网络安全的用途。" />
        <section className="grid gap-2 border-t border-kumo-line py-12"><h2 className="text-lg font-semibold text-kumo-strong">退订规则</h2><p className="text-sm text-kumo-subtle">如需退订，请在订单支付前核对配置。已开通资源按商品退订规则处理，部分特殊商品不支持退订。</p></section>
        </div>

      </div>
      {billTarget ? createPortal(bill, billTarget) : null}
      {billBar ? createPortal(bar, billBar) : null}
    </>
  );
}
