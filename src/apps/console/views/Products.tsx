import { Pagination } from "../../../shared/components/Pagination";
import "../../../shared/styles/paper-ticket.css";
import { LineFlag, lineTags } from "../../../shared/components/linePreset";
import "../../../shared/styles/mono-line.css";
import { Badge } from "../../../shared/components/Badge";
import { Badge as KumoBadge, type BadgeVariant, Banner, Button, InputGroup, LayerCard, Radio, Select } from "@cloudflare/kumo";

import { ArrowRightIcon, MinusIcon, PackageIcon, PlusIcon, ShoppingCartIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { type CatalogProduct, type ProductGroupSummary, type ProductSummary } from "../../../shared/api/console";
import { getApiMessage } from "../../../shared/api/request";
import { PageHeader } from "../../../shared/components/PageHeader";
import { PageState } from "../../../shared/components/PageState";
import { CardSkeleton, ProductConfigSkeleton } from "../../../shared/components/skeletons";
import { BottomCheckoutBar } from "../../../shared/components/BottomCheckoutBar";
import { catalogCell, catalogTableColumns } from "../../../shared/components/catalogSpecTable";
import { OrderStepsBreadcrumbs } from "../../../shared/components/OrderStepsBreadcrumbs";
import { MobileCatalogSpecs } from "../../../shared/components/MobileSpecList";
import { useCatalogDesktopLayout } from "../../../shared/hooks/useMediaQuery";
import { ProductConfig } from "../../../shared/components/ProductConfig";
import { LabeledSelect } from "../../../shared/components/AiModelFilterBar";
import { scrollToProductStep } from "../../../shared/components/ProductSteps";
import { useOrderPage, useProduct, useProducts } from "../../../shared/hooks/useConsoleData";
import { cycleLabels } from "../../../shared/utils/format";

import { belongsToGroup, catalogContentWidth, isCatalogAvailable as isAvailable, isUpstreamProduct, secondaryGroups } from "../../../shared/utils/productCatalog";
import { ConfigurableTable } from "../../../shared/components/ConfigurableTable";

function productSummary(product: ProductSummary) {
  return (product.summary || product.description || "暂无商品简介")
    .replace(/<br\s*\/?>/gi, " · ")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function groupName(product: ProductSummary) {
  return product.groupName?.trim() || `商品分组 ${product.groupId}`;
}

function primaryGroupId(product: ProductSummary) {
  return product.parentGroupId && product.parentGroupId !== "0" ? product.parentGroupId : product.groupId;
}

export function buildPrimaryGroups(products: ProductSummary[], groups: ProductGroupSummary[]) {
  const result = new Map<string, string>();
  for (const group of groups.filter((item) => item.parentId === "0").sort((left, right) => left.sort - right.sort)) {
    result.set(group.id, group.name);
  }
  for (const product of products) {
    const id = primaryGroupId(product);
    if (!result.has(id)) result.set(id, groupName(product));
  }
  return result;
}

// The admin sets a Kumo Badge per category; an empty text renders nothing.
export function categoryLabel(name: string, group?: ProductGroupSummary) {
  const text = group?.badgeText?.trim();
  if (!text) return name;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      {name}
      <KumoBadge variant={(group?.badgeVariant || "primary") as BadgeVariant} appearance={group?.badgeAppearance === "dot" ? "dot" : "filled"}>{text}</KumoBadge>
    </span>
  );
}

export // 统一的版式线：左列固定标签宽，右列内容（卡片 / 选择框）都从同一条竖线开始。
const FIELD_ROW = "flex min-w-0 flex-col gap-2 md:flex-row md:items-start md:gap-x-3";
const FIELD_LABEL = "shrink-0 text-sm font-medium text-kumo-subtle md:w-[6.5rem] md:text-base";


function ProductCategories({ primaryGroups, selectedGroup, children, secondary, loading, productCounts, soldOutGroups, onPrimaryChange, onSecondaryChange }: {
  primaryGroups: Map<string,string>; selectedGroup: string; children: ProductGroupSummary[]; secondary?: ProductGroupSummary; loading: boolean; productCounts?: Map<string, number>; soldOutGroups?: Set<string>; onPrimaryChange: (value:string)=>void; onSecondaryChange:(value:string)=>void;
}) {
  const primaries = Array.from(primaryGroups, ([value, label]) => ({ value, label }));
  const skinClass = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("skin") === "05" ? "skin-mono" : "skin-ticket";
  return (
    <section className={`${skinClass} grid min-w-0 gap-y-4 pb-12 pt-8`} aria-label="产品分类">
      {/* 一级分类：标签与按钮分列，保证下方卡片左边缘与按钮左边缘对齐 */}
      <div className={FIELD_ROW + " md:items-center"}>
        <strong className={FIELD_LABEL}>地区类型：</strong>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
        {primaries.map((item) => {
          const active = item.value === selectedGroup;
          return (
            <button key={item.value} type="button" aria-pressed={active} onClick={() => onPrimaryChange(item.value)} className={`relative cursor-pointer whitespace-nowrap rounded-sm px-6 py-2.5 text-sm font-medium transition-colors md:text-base ${active ? "bg-kumo-brand text-kumo-inverse" : "bg-kumo-tint/60 text-kumo-strong hover:bg-kumo-tint"}`}>
              {item.label}
              {active ? <span aria-hidden className="absolute bottom-0 left-1/2 size-0 -translate-x-1/2 translate-y-1/2 border-x-[6px] border-t-[6px] border-x-transparent border-t-kumo-brand" /> : null}
            </button>
          );
        })}
        </div>
      </div>

      <div className="my-8 border-t border-[#ded5c2]" aria-hidden />

      {/* 二级分类：线路卡片（国旗 + 名称 + 标签 + 角标） */}
      <div className={FIELD_ROW}>
        <strong className={FIELD_LABEL}>线路：</strong>
        <div className="min-w-0 flex-1">
        {children.length ? (
          <div className="line">
            {children.map((group) => {
              const active = group.id === secondary?.id;
              const count = productCounts?.get(group.id) ?? 0;
              const ribbon = group.badgeText?.trim();
              const soldOut = soldOutGroups?.has(group.id) ?? false;
              const configured = (group.cardTags ?? "").split(",").map((item) => item.trim()).filter(Boolean);
              const tags = configured.length ? configured.slice(0, 3) : lineTags(group.name, count);
              return (
                <button key={group.id} type="button" aria-pressed={active} onClick={() => onSecondaryChange(group.id)} className={`line-box text-left ${active ? "active" : ""} ${soldOut ? "is_sellout" : ""}`}>
                  {ribbon ? (
                    <span className={`absolute -right-px -top-px px-2 py-0.5 text-xs font-medium text-kumo-inverse ${group.badgeVariant === "warning" ? "bg-kumo-warning" : group.badgeVariant === "success" ? "bg-kumo-success" : "bg-kumo-danger"}`}>{ribbon}</span>
                  ) : null}
                  <div className="line-title"><LineFlag name={group.name} /><span className="ml-2">{group.name}</span></div>
                  <span className="line-desc">
                    {tags.map((tag) => (
                      <span key={tag} className="line-desc-item"><i />{tag}</span>
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        ) : <span className="text-sm text-kumo-subtle">{loading ? "正在加载分类…" : "当前一级分类暂无二级分类，请切换其他分类。"}</span>}
        </div>
      </div>
    </section>
  );
}
function PublicProductCatalog() {
  const query = useProducts();
  const products = query.data?.items ?? [];
  const primaryGroups = buildPrimaryGroups(products, query.data?.groups ?? []);
  const groups = Object.entries(
    products.reduce<Record<string, typeof products>>((result, product) => {
      (result[primaryGroupId(product)] ??= []).push(product);
      return result;
    }, {}),
  ).sort(([left], [right]) => Array.from(primaryGroups.keys()).indexOf(left) - Array.from(primaryGroups.keys()).indexOf(right));

  return (
    <>
      <PageHeader title="订购产品" description="商品、库存和价格均来自实时目录。" />
      <PageState
        loading={query.isLoading}
        skeleton="products"
        error={query.error ? getApiMessage(query.error) : null}
        empty={!query.isLoading && !query.error && products.length === 0}
        emptyTitle="暂无可售商品"
      >
        <div className="grid gap-6">
          {groups.map(([groupId, items]) => (
            <section key={groupId} className="grid gap-3">
              <h2 className="text-lg font-semibold text-kumo-strong">{primaryGroups.get(groupId) ?? groupName(items[0]!)}</h2>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" data-animate-list>
                {items.map((product) => {
                  const unavailable = !isAvailable(product);
                  return (
                    <LayerCard key={product.id} className=" flex h-80 flex-col gap-4 px-5 py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="grid size-10 place-items-center bg-kumo-control text-kumo-brand"><PackageIcon /></div>
                        <Badge variant={unavailable ? "secondary" : "success"}>{unavailable ? "暂无库存" : "可订购"}</Badge>
                      </div>
                      <div className="grid gap-2">
                        <h3 className="text-lg font-semibold text-kumo-strong">{product.name}</h3>
                        <p className="line-clamp-3 text-base text-kumo-subtle">{productSummary(product)}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Badge variant="outline">{cycleLabels[product.cycle] || product.cycle || "周期以详情为准"}</Badge>
                        <Badge variant="outline">{product.moduleType}</Badge>
                      </div>
                      <div className="mt-auto flex items-end justify-between gap-4 border-t border-kumo-line pt-4">
                        <div>
                          <strong className="text-base text-kumo-strong font-medium">¥{product.price.toFixed(2)}</strong>
                        </div>
                        <Link to={`/products/${product.id}`} viewTransition>
                          <Button icon={<ArrowRightIcon />} disabled={unavailable}>查看配置</Button>
                        </Link>
                      </div>
                    </LayerCard>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </PageState>
    </>
  );
}

export function IntegratedProductCatalog() {
  const productsQuery = useProducts();
  const products = productsQuery.data?.items ?? [];
  const groups = productsQuery.data?.groups ?? [];
  const [selectedGroupId, setSelectedGroup] = useState("");
  const [page, setPage] = useState(1);
  const [selectedSecondaryId, setSelectedSecondaryId] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  // Bottom checkout bar hosts: the bar itself and the detail body (desktop panel
  // or phone drawer). Both are portals owned by `ProductConfig`.
  const [billBar, setBillBar] = useState<HTMLDivElement | null>(null);
  // Last committed checkout bar, rendered inert while the next configuration
  // loads so the bar never blanks out on a category/spec switch.
  const barSnapshot = useRef<ReactNode>(null);
  // Last confirmed amounts, shared with ProductConfig so a freshly mounted
  // config keeps showing a price (with a loader) instead of flashing "—".
  const amountsRef = useRef({ total: 0, monthly: 0, renewal: 0, unit: 0 });
  // The step trail is owned here (not portalled from ProductConfig) so switching
  // category or spec keeps it mounted and unchanged while the next configuration
  // loads; only the reported data updates it.
  const [orderSteps, setOrderSteps] = useState<{ steps: { id: string; title: string }[]; clipboard: string }>({
    steps: [{ id: "catalog-specifications", title: "计算规格" }],
    clipboard: "",
  });
  const handleOrderSteps = useCallback((steps: { id: string; title: string }[], clipboard: string) => {
    setOrderSteps((current) => current.steps.length === steps.length && current.steps.every((step, index) => step.id === steps[index]?.id && step.title === steps[index]?.title) && current.clipboard === clipboard ? current : { steps, clipboard });
  }, []);  const desktop = useCatalogDesktopLayout();
  const specHost = useRef<HTMLDivElement>(null);
  // The page fills the pane, its content scrolls above the fixed checkout bar.
  const primaryGroups = useMemo(() => buildPrimaryGroups(products, groups), [groups, products]);
  const productCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const product of products) {
      const key = product.groupId ?? "";
      if (!key) continue;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [products]);
  // 某组下所有商品都不可售时，卡片盖 SOLD OUT。
  const soldOutGroups = useMemo(() => {
    const totals = new Map<string, { total: number; available: number }>();
    for (const product of products) {
      const key = product.groupId ?? "";
      if (!key) continue;
      const entry = totals.get(key) ?? { total: 0, available: 0 };
      entry.total += 1;
      if (isAvailable(product)) entry.available += 1;
      totals.set(key, entry);
    }
    const sold = new Set<string>();
    for (const [key, entry] of totals) if (entry.total > 0 && entry.available === 0) sold.add(key);
    return sold;
  }, [products]);
  const selectedGroup = primaryGroups.has(selectedGroupId) ? selectedGroupId : (primaryGroups.keys().next().value ?? "all");
  const children = secondaryGroups(groups, selectedGroup);
  const secondary = children.find((group) => group.id === selectedSecondaryId) ?? children[0];
  const visibleProducts = secondary ? products.filter((product) => belongsToGroup(product, secondary)) : [];
  const linkedProducts = visibleProducts.filter(isUpstreamProduct);
  const catalogIssue = !productsQuery.isLoading && !productsQuery.error && (
    (products.length === 0 && groups.length > 0) ||
    (products.length > 0 && !products.some(isUpstreamProduct)) ||
    (products.length > 0 && !groups.some(group => products.some(item => belongsToGroup(item, group))))
  );
  const categoryIssue = (visibleProducts.length > 0 && linkedProducts.length === 0)
    || (Boolean(secondary) && visibleProducts.length === 0 && products.some(item => item.groupId === secondary?.id));
  const recoveryAttempted = useRef(false);
  const [diagnosticCopied, setDiagnosticCopied] = useState(false);
  const [diagnosticNotice, setDiagnosticNotice] = useState("");
  useEffect(() => {
    if (catalogIssue && !recoveryAttempted.current && !productsQuery.isFetching) {
      recoveryAttempted.current = true;
      void productsQuery.refetch();
    }
  }, [catalogIssue, productsQuery.isFetching, productsQuery.refetch]);
  // A fixed page size: the ordering page is a document that scrolls, so there is no
  // pane to fill and no reason to shrink the list to fit one.
  const perPage = 10;
  const retryCatalog = () => { void productsQuery.refetch(); };
  const copyDiagnostic = async () => {
    const diagnostic = {
      module: "product-catalog", version: import.meta.env.VITE_DDYIDC_VERSION || "unmarked",
      recordedAt: new Date().toISOString(), total: productsQuery.data?.total ?? null,
      loaded: products.length, groups: groups.length, matched: visibleProducts.length,
      selectable: linkedProducts.length,
      state: productsQuery.error ? "request-error" : catalogIssue ? "catalog-inconsistent" : categoryIssue ? "category-unavailable" : "category-empty",
    };
    try { await navigator.clipboard.writeText(JSON.stringify(diagnostic)); setDiagnosticCopied(true); }
    catch { setDiagnosticCopied(false); setDiagnosticNotice("浏览器不支持复制，请截图此页面联系平台客服。"); }
  };

  // === 可拆卸：订购页「机型 / 规格」筛选（kkidc 商品按处理器型号、CPU、内存筛选）===
  const [modelFilter, setModelFilter] = useState("all");
  const [cpuFilter, setCpuFilter] = useState("all");
  const [memoryFilter, setMemoryFilter] = useState("all");
  const specNumber = (value?: string | number) => Number(String(value ?? "").replace(/[^0-9.]/g, "")) || 0;
  // 机型按 ID（package_key 前缀）分组，展示名取后台分类表，改文案不影响筛选。
  const modelOptions = useMemo(() => {
    const seen = new Map<string, { title: string; caption: string }>();
    for (const item of linkedProducts) {
      const spec = item.catalogSpec;
      const model = spec?.processorModel?.trim() ?? "";
      const key = spec?.modelId != null ? String(spec.modelId) : model;
      if (!key || seen.has(key)) continue;
      const keyword = /platinum/i.test(model) ? "企业型" : /gold/i.test(model) ? "轻量性价比型" : "";
      seen.set(key, { title: spec?.modelLabel?.trim() || keyword || model, caption: model });
    }
    return seen;
  }, [linkedProducts]);
  // 没有「全部机型」：默认落在第一个分类上。
  // 可拆卸：仅当后台给该二级分组打开了「展示规格筛选」时才渲染机型/规格。
  const showSpecFilterEnabled = secondary?.showSpecFilter === 1;
  // 可拆卸：后台给该分组配置的字段显隐；空表示全部显示。
  const hiddenSpecColumns = useMemo(() => {
    const all = ["vcpu", "memory", "processor", "frequency", "defense", "upstream", "downstream", "stock", "system", "price"];
    const raw = (secondary?.specFields ?? "").trim();
    if (!raw) return [] as string[];
    const enabled = new Set(raw.split(",").map((item) => item.trim()).filter(Boolean));
    if (!enabled.size) return [] as string[];
    return all.filter((key) => !enabled.has(key));
  }, [secondary?.specFields]);
  const firstModel = modelOptions.keys().next().value ?? "";
  const activeModel = modelOptions.has(modelFilter) ? modelFilter : firstModel;
  // 机型筛选只对打开「展示规格筛选」的分组生效，其它分组保持全部商品（年付活动款等各有机型）。
  const modelProducts = showSpecFilterEnabled && activeModel
    ? linkedProducts.filter((item) => {
        const spec = item.catalogSpec;
        if (spec?.modelId != null) return String(spec.modelId) === activeModel;
        return (spec?.processorModel?.trim() ?? "") === activeModel;
      })
    : linkedProducts;
  const cpuOptions = useMemo(() => {
    const values = new Set<number>();
    for (const item of modelProducts) { const cores = specNumber(item.catalogSpec?.vcpu); if (cores > 0) values.add(cores); }
    return Array.from(values).sort((a, b) => a - b);
  }, [modelProducts]);
  const memoryOptions = useMemo(() => {
    const values = new Set<number>();
    for (const item of modelProducts) {
      if (cpuFilter !== "all" && specNumber(item.catalogSpec?.vcpu) !== Number(cpuFilter)) continue;
      const memory = specNumber(item.catalogSpec?.memory);
      if (memory > 0) values.add(memory);
    }
    return Array.from(values).sort((a, b) => a - b);
  }, [modelProducts, cpuFilter]);
  useEffect(() => {
    if (memoryFilter !== "all" && !memoryOptions.includes(Number(memoryFilter))) setMemoryFilter("all");
  }, [memoryOptions, memoryFilter]);
  // 只有 kkidc 的机型命名形如「Xeon ® Platinum / Gold」，其它供应商（如 8259CL-8272CL）不显示规格筛选。
  const filteredProducts = modelProducts.filter((item) => {
    if (cpuFilter !== "all" && specNumber(item.catalogSpec?.vcpu) !== Number(cpuFilter)) return false;
    if (memoryFilter !== "all" && specNumber(item.catalogSpec?.memory) !== Number(memoryFilter)) return false;
    return true;
  });
  // === 可拆卸：筛选 END ===
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filteredProducts.length / perPage)));
  const pageProducts = filteredProducts.slice((currentPage - 1) * perPage, currentPage * perPage);
  // 可拆卸：开启规格筛选的分组用整表上下滑动，不分页。
  const tableRows = showSpecFilterEnabled ? filteredProducts : pageProducts;
  // Keep a picked SKU configured even when it moves to another page (a height
  // change or `查看明细` can shrink the page size).
  const selectedProduct = linkedProducts.find((item) => item.id === selectedProductId && isAvailable(item));
  const product = selectedProduct ?? pageProducts.find(isAvailable);
  // With no SKU selected (first paint, or a category without products) the trail
  // is just the catalog step; once a SKU is configured the reported trail wins,
  // so switching category/spec keeps the previous trail until the next arrives.
  useEffect(() => {
    if (product) return;
    setOrderSteps({ steps: [{ id: "catalog-specifications", title: "计算规格" }], clipboard: "" });
  }, [product]);
  // Only the selected SKU loads purchase details. Never render another SKU's
  // placeholder detail while React Query changes keys.
  const detailQuery = useProduct(product?.id ?? "");
  const detail = !detailQuery.isPlaceholderData && detailQuery.data?.id === product?.id ? detailQuery.data : undefined;
  const orderPageQuery = useOrderPage(detail?.id ?? "", detail?.configurable ?? false);
  const orderPage = orderPageQuery.isPlaceholderData ? undefined : orderPageQuery.data;
  const configError = detailQuery.error ?? (detail ? orderPageQuery.error : null);
  const configLoading = Boolean(product) && !configError && (!detail || orderPageQuery.isPending || orderPageQuery.isPlaceholderData);
  const configReady = Boolean(product && orderPage && detail) && !configLoading;
  const retryConfig = () => {
    if (!detail || detailQuery.error) void detailQuery.refetch();
    else void orderPageQuery.refetch();
  };
  // Category switches clear the selection. When page size changes (breakpoint or
  // the detail panel) the page returns to 1 but the picked SKU stays configured.
  const orderScroll = () => document.scrollingElement as HTMLElement | null;
  const keepSpecsVisible = () => {
    const pane = orderScroll();
    const target = document.getElementById("catalog-specifications");
    if (!target) return;
    const offset = pane ? target.getBoundingClientRect().top - pane.getBoundingClientRect().top : target.getBoundingClientRect().top;
    if (offset < 0) scrollToProductStep("catalog-specifications", pane);
  };
  const selectPrimary = (value: string) => { setSelectedGroup(value); setSelectedSecondaryId(""); setSelectedProductId(""); setPage(1); keepSpecsVisible(); };
  const selectSecondary = (value: string) => { setSelectedSecondaryId(value); setSelectedProductId(""); setPage(1); keepSpecsVisible(); };
  return (
    <PageState loading={productsQuery.isLoading} keepContent>
      {/* The page owns the pane height: the content scrolls in its own region and
          the checkout bar keeps a real bottom row instead of floating over it. */}
      <div className="flex min-h-0 min-w-0 flex-col">
        <div>
          <PageHeader title="订购产品" description="选择分类和计算规格，再配置资源与购买周期。" />
          {/* The trail sticks to the top of the content region and stays visible
              while the configuration is edited, so the step jump is always reachable. */}
          <div
            data-order-steps
            className="sticky top-16 z-20 -mx-4 mt-5 border-b border-kumo-line bg-kumo-canvas px-4 py-2 md:-mx-6 md:px-6 lg:-mx-8 lg:px-8"
          >
            <div className={`mx-auto w-full ${catalogContentWidth}`}>
              <OrderStepsBreadcrumbs steps={orderSteps.steps} clipboardText={orderSteps.clipboard || undefined} />
            </div>
          </div>
          <div className={`mx-auto flex w-full ${catalogContentWidth} min-w-0 flex-col gap-5 pt-5 pb-6`}>
            <ProductCategories primaryGroups={primaryGroups} selectedGroup={selectedGroup} children={children} secondary={secondary} loading={productsQuery.isLoading} productCounts={productCounts} soldOutGroups={soldOutGroups}
              onPrimaryChange={selectPrimary}
              onSecondaryChange={selectSecondary} />

            <section id="catalog-specifications" className="grid min-w-0 scroll-mt-4 gap-4">
              {/* 可拆卸：机型卡片（05 极简线框皮肤，与线路卡片同尺寸同排布） */}
              {showSpecFilterEnabled && modelOptions.size > 1 ? (
                <div className={`skin-mono ${FIELD_ROW} border-t border-[#ded5c2] pb-10 pt-12`}>
                  <strong className={FIELD_LABEL}>机型：</strong>
                  <div className="min-w-0 flex-1">
                    <div className="line">
                      {Array.from(modelOptions).map(([key, meta]) => ({ key, title: meta.title, caption: meta.caption })).map((item) => {
                        const active = activeModel === item.key;
                        return (
                          <button key={item.key} type="button" aria-pressed={active} className={`line-box text-left ${active ? "active" : ""}`} onClick={() => { setModelFilter(item.key); setCpuFilter("all"); setMemoryFilter("all"); setPage(1); }}>
                            <div className="line-title">{item.title}</div>
                            <span className="line-desc">
                              <span className="line-desc-item"><i />{item.caption}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : null}
              {/* 计算规格标题 + 右侧规格筛选：与卡片同一条左边线（标签列留空） */}
              <div className={`${FIELD_ROW} items-center${showSpecFilterEnabled && modelOptions.size > 1 ? " border-t border-[#ded5c2] pt-12" : ""}`}>
                <h2 className="text-lg font-semibold text-kumo-strong">计算规格</h2>
                  {showSpecFilterEnabled ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <LabeledSelect label="CPU" className="w-40" value={cpuFilter}
                        items={{ all: "全部", ...Object.fromEntries(cpuOptions.map((value) => [String(value), `${value} 核`])) }}
                        onChange={(next) => { setCpuFilter(next); setPage(1); }} />
                      <LabeledSelect label="内存" className="w-40" value={memoryFilter}
                        items={{ all: "全部", ...Object.fromEntries(memoryOptions.map((value) => [String(value), `${value} G`])) }}
                        onChange={(next) => { setMemoryFilter(next); setPage(1); }} />
                    </div>
                  ) : null}
              </div>
              {catalogIssue || categoryIssue || productsQuery.error ? (<div className="grid gap-3"><Banner variant="error"
                title={productsQuery.error ? "商品目录加载失败" : "商品目录暂不可用"}
                description={"未能确认当前分类的可选商品，请重新加载；仍无法显示时，可将诊断信息提供给客服。" + diagnosticNotice}
                />
                <div className="flex flex-wrap gap-2"><Button variant="secondary" loading={productsQuery.isFetching} onClick={retryCatalog}>重新加载</Button><Button variant="secondary" onClick={() => void copyDiagnostic()}>{diagnosticCopied ? "已复制诊断信息" : "复制诊断信息"}</Button></div></div>)
                : <div ref={specHost} className="min-w-0">
                  {desktop ? (
                    productsQuery.isLoading || linkedProducts.length ? <Radio.Group aria-label="计算规格" value={product?.id ?? ""} onValueChange={setSelectedProductId} className="min-w-0">
                      <ConfigurableTable<CatalogProduct>
                        columns={catalogTableColumns}
                        rows={productsQuery.isLoading ? [] : tableRows}
                        maxVisibleRows={showSpecFilterEnabled ? 10 : undefined}
                        initialHiddenColumns={hiddenSpecColumns}
                        lockedHiddenColumns={hiddenSpecColumns}
                        storageKey={`ddyidc-console-catalog-specs:${secondary?.id ?? selectedGroup}`}
                        label="计算规格"
                        loading={productsQuery.isLoading}
                        stickyEdges
                        renderCell={catalogCell}
                        rowKey={(item) => item.id}
                        rowProps={(item) => ({ variant: item.id === product?.id ? "selected" : "default" })}
                        emptyContent="当前分类暂无可选规格"
                      />
                    </Radio.Group> : <PageState empty
                      emptyTitle={secondary ? "当前分类暂无可选产品" : "请选择其他分类"}
                      emptyDescription="请选择其他分类查看可订购商品。"><span /></PageState>
                  ) : productsQuery.isLoading ? (
                    <div className="grid gap-3" role="status" aria-label="正在加载计算规格">{[0, 1, 2].map((index) => <CardSkeleton key={index} compact />)}</div>
                  ) : linkedProducts.length ? (
                    <MobileCatalogSpecs products={pageProducts} value={product?.id ?? ""} onSelect={setSelectedProductId} />
                  ) : (
                    <PageState empty
                      emptyTitle={secondary ? "当前分类暂无可选产品" : "请选择其他分类"}
                      emptyDescription="请选择其他分类查看可订购商品。"><span /></PageState>
                  )}
                </div>}
              {!product && linkedProducts.length ? <Banner title="当前规格暂无库存" description="请选择其他分类的可用规格。" /> : null}
              {!showSpecFilterEnabled && linkedProducts.length > perPage ? (
                <div data-catalog-pagination className="flex flex-wrap items-center justify-end gap-3">
                  <Pagination page={currentPage} setPage={setPage} perPage={perPage} totalCount={linkedProducts.length} controls={desktop ? undefined : "simple"} />
                </div>
              ) : null}
            </section>

            {productsQuery.isLoading ? <ProductConfigSkeleton externalBill /> : null}
            {product ? <section aria-label="产品配置">
              <PageState loading={configLoading} skeleton={<ProductConfigSkeleton externalBill />} error={configError ? getApiMessage(configError) : null}>
                {orderPage && detail ? <ProductConfig key={product.id} product={detail} orderPage={orderPage} billBar={billBar} onSteps={handleOrderSteps} barSnapshotRef={barSnapshot} amountsRef={amountsRef} detailPresentation="popover" catalogSelection /> : null}
              </PageState>
              {!configError ? null : <Banner variant="error" title="配置暂不可用" description="重新加载配置后可继续结算。" action={<Button onClick={retryConfig}>重试配置</Button>} />}
            </section> : null}
          </div>
        </div>
        <BottomCheckoutBar
          onBar={setBillBar}
          placeholder={configReady ? null : configLoading && product && !configError && barSnapshot.current ? (
            <div inert className="pointer-events-none select-none">{barSnapshot.current}</div>
          ) : (
            <div className="grid gap-1.5">
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 xl:gap-x-8">
                <div className="flex shrink-0 items-center gap-2">
                  <span className="hidden whitespace-nowrap text-sm text-kumo-subtle xl:inline">订购时长</span>
                  <div className="w-20 shrink-0 [&_button]:h-9 [&_button]:min-h-9"><Select aria-label="订购时长" value="monthly" items={{ monthly: "月付" }} disabled /></div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="hidden whitespace-nowrap text-sm text-kumo-subtle xl:inline">订购数量</span>
                  <InputGroup aria-label="订购数量" disabled>
                    <InputGroup.Button variant="secondary" aria-label="减少购买数量"><MinusIcon size={16} /></InputGroup.Button>
                    <InputGroup.Input aria-label="购买数量" className="text-center" style={{ width: 44 }} value="1" />
                    <InputGroup.Button variant="secondary" aria-label="增加购买数量"><PlusIcon size={16} /></InputGroup.Button>
                  </InputGroup>
                </div>
                <button type="button" disabled className="m-0 flex min-h-11 cursor-not-allowed select-none items-center border-none bg-transparent p-0 text-sm font-medium text-kumo-subtle underline decoration-kumo-line underline-offset-4 shadow-none">当前配置</button>
                <span aria-hidden className="hidden h-8 w-px shrink-0 bg-kumo-line xl:block" />
                <div className="flex min-w-0 items-center gap-2">
                  <span className="hidden whitespace-nowrap text-sm text-kumo-subtle xl:inline">配置费用</span>
                  <strong className="text-2xl font-semibold leading-none text-kumo-danger">—</strong>
                  <span className="hidden whitespace-nowrap text-sm text-kumo-subtle xl:inline">折合 —/月</span>
                  <span className="truncate text-sm text-kumo-subtle">{configError ? "配置暂不可用，请重试" : productsQuery.isLoading ? "正在加载商品目录" : "请选择计算规格后查看价格"}</span>
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-2">
                  <Button variant="secondary" shape="square" className="size-9" icon={<ShoppingCartIcon />} aria-label="加入购物车" disabled />
                  <Button variant="primary" className="min-h-11 whitespace-nowrap px-6 text-base" disabled>立即购买</Button>
                </div>
              </div>
            </div>
          )}
        />
      </div>
    </PageState>
  );
}

export function ConsoleProducts({ publicPath = false }: { publicPath?: boolean }) {
  return publicPath ? <PublicProductCatalog /> : <IntegratedProductCatalog />;
}
