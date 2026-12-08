import { Banner, Select } from "@cloudflare/kumo";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getApiMessage } from "../../../shared/api/request";
import { PageHeader } from "../../../shared/components/PageHeader";
import { PageState } from "../../../shared/components/PageState";
import { BottomCheckoutBar } from "../../../shared/components/BottomCheckoutBar";
import { ProductConfig } from "../../../shared/components/ProductConfig";
import { ProductConfigSkeleton } from "../../../shared/components/skeletons";
import { useOrderPage, useProduct } from "../../../shared/hooks/useConsoleData";
import { useQuery } from "@tanstack/react-query";
import { userRequest, type ApiEnvelope } from "../../../shared/api/request";
import { catalogContentWidth } from "../../../shared/utils/productCatalog";

export function ConsoleProductDetail({ publicView = false }: { publicView?: boolean }) {
  const { id = "" } = useParams();
  const productQuery = useProduct(id);
  const product = productQuery.data;
  const orderPageQuery = useOrderPage(product?.id ?? "", product?.configurable ?? false);
  // The side bill is deprecated: the checkout bar is the only price surface at every
  // width, and its 费用明细 dialog carries the itemised breakdown.
  const [billTarget, setBillTarget] = useState<HTMLDivElement | null>(null);
  const [billBar, setBillBar] = useState<HTMLDivElement | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const checkoutReady = Boolean(product) && Boolean(orderPageQuery.data);
  // === 可拆卸：订购页「机型」选项（仅 kkidc，兄弟商品来自后端 sibling-models）===
  const navigate = useNavigate();
  const siblings = useQuery({
    queryKey: ["product-sibling-models", id],
    enabled: Boolean(id),
    retry: 1,
    queryFn: async () => (await userRequest.get<ApiEnvelope<{ models: SiblingModel[] }>>(`/products/${id}/sibling-models`)).data.data.models,
  });
  const modelChoice = siblings.data?.find((item) => item.current)?.modelId ?? "";
  const switchModel = (modelId: string) => {
    const target = siblings.data?.find((item) => item.modelId === modelId);
    if (!target || target.current) return;
    navigate(`${publicView ? "/order" : "/console/products"}/${target.productId}`);
  };
  // === 可拆卸：机型选项 END ===

  return (
    <>
      <PageHeader
        title={product?.name ?? (publicView ? "云服务器配置" : "配置云服务器")}
        description="查看产品规格与可选配置，提交前请核对计费明细。"
      />
      <PageState
        loading={productQuery.isLoading}
        skeleton={<ProductConfigSkeleton />}
        error={productQuery.error ? getApiMessage(productQuery.error) : null}
        empty={!productQuery.isLoading && !productQuery.error && !product}
        emptyTitle="商品不存在或已下架"
      >
        {product ? (
          // The sticky checkout bar floats over the page below xl, so the last
          // card (退订规则) needs room to scroll clear of it.
          <div className={`mx-auto flex w-full min-w-0 flex-col gap-4 pb-28 ${catalogContentWidth}`}>
			{product.readOnly ? <Banner variant="secondary" title={product.infoSource === "upstream" ? "已获取实时商品信息" : "当前显示已保存的商品信息"} description="当前仅开放规格查询，购买暂未开放。" /> : null}
			{product.warning ? <Banner variant="alert" title="商品信息提示" description={product.warning} /> : null}
            {product.configurable && orderPageQuery.error ? (
              <Banner
                variant="error"
                title="产品配置读取失败"
                description={getApiMessage(orderPageQuery.error)}
              />
            ) : null}
            {/* 可拆卸：机型选项（仅在存在同规格其他机型时出现）*/}
            {siblings.data && siblings.data.length > 1 ? (
              <div className="max-w-md">
                <Select
                  label="机型"
                  value={modelChoice}
                  items={Object.fromEntries(siblings.data.map((item) => [
                    item.modelId,
                    `${item.categoryName || item.productName}${item.badgeText ? ` · ${item.badgeText}` : ""}` ,
                  ]))}
                  onValueChange={(next) => next && switchModel(next)}
                />
                {(() => {
                  const current = siblings.data.find((item) => item.current);
                  return current?.description ? <p className="mt-1 text-sm text-kumo-subtle">{current.description}</p> : null;
                })()}
              </div>
            ) : null}
            <PageState loading={orderPageQuery.isLoading && product.configurable} skeleton={<ProductConfigSkeleton />}>
              <ProductConfig product={product} orderPage={orderPageQuery.data} billTarget={billTarget} billBar={billBar} onShowDetail={() => setDetailOpen(true)} />
            </PageState>
          </div>
        ) : null}
      </PageState>
      {checkoutReady ? <BottomCheckoutBar open={detailOpen} onOpenChange={setDetailOpen} onBar={setBillBar} onDetail={setBillTarget} /> : null}
    </>
  );
}

// === 可拆卸：机型选项类型（后端 /api/v1/products/:id/sibling-models）===
interface SiblingModel {
  modelId: string;
  productId: string;
  productName: string;
  categoryName: string;
  description: string;
  badgeText: string;
  badgeVariant: string;
  sort: number;
  price: number;
  current: boolean;
}
// === 可拆卸：机型选项类型 END ===
