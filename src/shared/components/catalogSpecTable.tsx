// Shared spec-table definition. The ordering page and the product detail page must
// show the same draggable-column table, so the columns and the cell renderer live here
// instead of in either view.
import { Radio } from "@cloudflare/kumo";
import { LinuxLogoIcon, WindowsLogoIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import type { CatalogProduct } from "../api/console";
import type { TableColumn } from "./ConfigurableTable";
import { catalogStock, isCatalogAvailable as isAvailable, isUpstreamProduct } from "../utils/productCatalog";
import { cycleLabels } from "../utils/format";

export const catalogTableColumns: readonly TableColumn[] = [
  { key: "name", label: "实例规格", width: 240, min: 180, required: true },
  { key: "vcpu", label: "vCPU", width: 90, min: 70, type: "N" },
  { key: "memory", label: "内存", width: 100, min: 80 },
  { key: "processor", label: "处理器型号", width: 190, min: 140 },
  { key: "frequency", label: "处理器主频 / 睿频", width: 180, min: 140 },
  { key: "defense", label: "基础防御", width: 120, min: 90 },
  { key: "upstream", label: "上行带宽", width: 120, min: 90 },
  { key: "downstream", label: "下行速率", width: 120, min: 90 },
  { key: "stock", label: "库存数量", width: 110, min: 90, type: "N" },
  { key: "system", label: "系统", width: 130, min: 110 },
  { key: "price", label: "参考价格", width: 120, min: 100, type: "N" },
];

export function catalogCell(product: CatalogProduct, key: string): ReactNode {
  const spec = product.catalogSpec;
  switch (key) {
    case "name":
      return <Radio.Item value={product.id} label={spec?.name || product.name} disabled={!isAvailable(product)} />;
    case "vcpu":
      return spec?.vcpu || "—";
    case "memory":
      return spec?.memory || "—";
    case "processor":
      return spec?.processorModel || "—";
    case "frequency":
      return spec?.processorFrequency || "—";
    case "defense":
      return spec?.defense || "—";
    case "upstream":
      return spec?.upstreamBandwidth || "—";
    case "downstream":
      return spec?.downstreamRate || "—";
    case "stock": {
      const stock = catalogStock(product);
      return stock === null || stock === undefined || stock === "" ? "—" : stock;
    }
    case "system": {
      const family = (spec?.osFamily || "all").toLowerCase();
      const supportsWindows = family !== "linux";
      const supportsLinux = family !== "windows";
      const label = supportsWindows && supportsLinux ? "系统类型：Windows、Linux" : supportsWindows ? "系统类型：Windows" : "系统类型：Linux";
      return <div className="flex items-center gap-2 text-kumo-subtle" aria-label={label}>{supportsWindows ? <span title="Windows"><WindowsLogoIcon size={18} aria-label="Windows" /></span> : null}{supportsLinux ? <span title="Linux"><LinuxLogoIcon size={18} aria-label="Linux" /></span> : null}</div>;
    }
    case "price": {
      const unit = (cycleLabels[product.cycle] ?? "").replace(/付$/, "") || "周期";
      return `¥${(isUpstreamProduct(product) ? product.price : spec?.price ?? product.price).toFixed(2)}/${unit}`;
    }
    default:
      return null;
  }
}
