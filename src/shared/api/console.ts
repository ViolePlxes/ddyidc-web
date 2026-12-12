import type { AxiosResponse } from "axios";
import { completeCatalog, normalizeCatalogPage } from "../utils/catalogIntegrity";
import { userRequest, type ApiEnvelope } from "./request";

export interface PageResult<T> {
  list: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ProductSummary {
  id: string;
  groupId: string;
  parentGroupId: string;
  groupName: string;
  name: string;
  moduleType: string;
  stock: number | null;
  summary: string;
  description: string;
  price: number;
  cycle: string;
  sort: number;
}

export interface ProductGroupSummary {
  id: string;
  parentId: string;
  name: string;
  sort: number;
  status: number;
  /** Kumo Badge rendered after the category name when badgeText is not empty. */
  badgeText?: string;
  badgeVariant?: string;
  badgeAppearance?: string;
  /** 可拆卸：分组开启后订购页渲染机型/规格筛选（后台开关，默认关闭）。 */
  showSpecFilter?: number;
  showModelCards?: number;
  /** 可拆卸：分组级字段显隐，逗号分隔；空表示全部显示。 */
  specFields?: string;
  cardTags?: string;
}

export interface ProductSpec {
  id: string;
  productId: string;
  name: string;
  vcpu: number;
  memory: string;
  osFamily?: string;
  processorModel: string;
  /** 机型 ID（package_key 前缀），机型筛选的稳定键。 */
  modelId?: number;
  /** 后台「机型分类」的名称/描述/角标；改文案不影响筛选。 */
  modelLabel?: string;
  modelDescription?: string;
  modelBadgeText?: string;
  modelBadgeVariant?: string;
  processorFrequency: string;
  defense: string;
  upstreamBandwidth: string;
  downstreamRate: string;
  stock: number | null;
  priceMode: "fixed" | "upstream" | "original";
  price: number;
  // Supplier-backed specifications carry the upstream package identity and the order
  // options that package fixes, as a JSON object of optionId -> value.
  packageKey?: string;
  upstreamConfig?: string;
  sort: number;
}

export interface ConfigOptionValue {
  // 可拆卸：机型分类展示层（后端 internal/product/modelcategory）。为空时与旧数据完全一致。
  groupName?: string;
  groupDescription?: string;
  badgeText?: string;
  badgeVariant?: string;
  groupSort?: number;
  children?: ConfigOptionValue[];
  priceKnown?: boolean;
  id: string;
  name: string;
  price: number;
  min?: number;
  max?: number;
  step?: number;
}

export interface ConfigOption {
  sourceType?: string;
  visibleWhen?: Array<{optionId: string; values: string[]}>;
  id: string;
  name: string;
  field: string;
  optionType: string;
  required: boolean;
  options: ConfigOptionValue[];
  min: number;
  max: number;
  step: number;
  unit: string;
  default: string;
}

export interface CycleItem {
  billingcycle: string;
  label: string;
  price: number;
  setupFee: number;
}

export interface CatalogProduct extends ProductSummary {
  catalogSpec?: ProductSpec;
  upstreamStock?: string | number | null;
  configurable: boolean;
}

export interface ProductDetail extends CatalogProduct {
	infoSource?: "local" | "snapshot" | "upstream";
	warning?: string;
	readOnly?: boolean;
  catalogSpec?: ProductSpec;
  upstreamStock?: string | number | null;
  config: Record<string, string>;
  configMode: "elastic" | "fixed" | "semi";
  configOptions: ConfigOption[] | null;
  specs: ProductSpec[];
  configurable: boolean;
}

export interface ProductCustomField {id: string; name: string; type: string; required: boolean; choices?: string[]; validation?: string}
export interface OrderPage {
  customFields?: ProductCustomField[];
  product: {
    id: string;
    name: string;
    price: number;
    cycle: string;
  };
  dataCenters: ConfigOptionValue[];
  images: ConfigOptionValue[];
  imageGroups: Array<{ name: string; child: ConfigOptionValue[] }>;
  configOptions: ConfigOption[];
  cycles: CycleItem[];
  networkTypes: ConfigOptionValue[];
}

export interface SelectedConfigOption {
  id: string;
  field: string;
  value: string;
  displayName: string;
  displayValue: string;
  position: number;
}

export interface OrderConfigSnapshot {
  configOptions?: Record<string, Omit<SelectedConfigOption, "id">>;
  hostname?: string;
  billingCycle?: string;
  passwordSet?: boolean;
  passwordMasked?: string;
}

export interface ProductQuoteInput {localProductId: string; cycle: string; quantity: number; configOptions: Record<string,string>; customFields?: Record<string,string>}
export interface ProductQuote {token: string; total: string; unit: string; renewal: string; setup: string; currency: string; expiresAt: number; cycle: string; quantity: number}

export interface OrderDraft {
  requestId?: string;
  customFields?: Record<string,string>;
  customFieldSchema?: ProductCustomField[];
  quoteToken?: string;
  quoteExpiresAt?: number;
  requiresQuote?: boolean;
  productId: string;
  productName: string;
  configMode: ProductDetail["configMode"];
  selectedSpec: ProductSpec | null;
  configOptions: SelectedConfigOption[];
  billingCycle: string;
  cycleLabel: string;
  durationMonth: number;
  quantity: number;
  unitPriceYuan: number;
  totalYuan: number;
  hostname: string;
  password: string;
}

export interface OrderItem {
  moduleType?: string;
  id: string;
  productId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
  durationText?: string;
  configSnapshot: OrderConfigSnapshot;
}

export interface Order {
  id: string;
  orderNo: string;
  customerId: string;
  productName?: string;
  totalAmount: number;
  discountAmount: number;
  couponAmount: number;
  couponId?: string;
  payAmount: number;
  status: number;
  payType?: number;
  paidAt?: string;
  cancelledAt?: string;
  remark?: string;
  createdAt: string;
  items?: OrderItem[];
  /** 同一次购买拆出的其他订单（一台机器一张订单）。 */
  siblings?: Order[];
}

export interface Recharge {
  id: string;
  rechargeNo: string;
  amount: number;
  status: number;
  paidAt?: string;
  createdAt: string;
}

export interface Invite {
  id: string;
  userId: string;
  code: string;
  pendingCode?: string;
  status: number;
  rejectReason?: string;
  inviteCount: number;
  createdAt: string;
}

export interface PromoOverview {
  inviteCode: string;
  promoLinkPath: string;
  registrations: number;
  rechargeTotal: number;
  spendTotal: number;
  earnings: Earnings;
  posterEnabled: boolean;
}

export interface Earnings {
  total: number;
  pending: number;
  settled: number;
  frozen: number;
  /** Existing marketing monetary boundary is integer cents. */
  todaySettled?: number;
  yesterdaySettled?: number;
  day?: string;
  timezone?: string;
}

export interface RewardRecord {
  userId: string;
  id: string;
  orderId: string;
  orderNo: string;
  bizType: number;
  username: string;
  level: number;
  amount: number;
  status: number;
  settledAt?: string;
  createdAt: string;
}

export interface PublicMarketingConfig {
  inviteEnabled: boolean;
  inviteReview: boolean;
  rewardEnabled: boolean;
  couponSelfClaim: boolean;
}

export interface UserCoupon {
  id: string;
  couponId: string;
  code: string;
  name: string;
  type: number;
  faceValue: number;
  discountRate: number;
  maxDiscount: number;
  minAmount: number;
  status: number;
  expireAt: string;
  usedAt?: string;
  orderId?: string;
  previewDiscount?: number;
}

export interface ClaimableCoupon {
  id: string;
  name: string;
  type: number;
  faceValue: number;
  discountRate: number;
  maxDiscount: number;
  minAmount: number;
  remaining: number;
  userClaimed: number;
  perUserLimit: number;
  endAt?: string;
}

export interface ResourceRecord {
  id: string;
  name?: string;
  productName?: string;
  status?: number | string;
  expiresAt?: string;
  createdAt?: string;
	orderId?: string;
	productId?: string;
	upstreamProviderId?: string;
	upstreamInstanceId?: string;
	activatedAt?: string;
}

export interface InstanceListItem {
	/** Paid product awaiting a confirmed machine binding. */
	deliveryPending?: boolean;
  productionLocked?: boolean;
  autoRenew?: boolean;
  readOnly?: boolean;
  hostname?: string;
  port?: string;
  operatingSystem?: string;
  renewalAmount?: string;
  lastSyncedAt?: string;
  remark?: string;
  id: string;
  name: string;
  productName: string;
  primaryIp?: string;
  /** Every address the supplier reported, primary first. */
  ipAddresses?: string[];
  status: number;
  powerStatus?: string;
  billingCycle?: string;
  expiresAt?: string;
  createdAt: string;
}

export interface InstanceConfigItem {
  id: string;
  field?: string;
  displayName: string;
  displayValue: string;
  position: number;
}

export interface InstanceCapabilities {
  hardStop?: boolean;
  hardReboot?: boolean;
  rescue?: boolean; exitRescue?: boolean;
  start: boolean;
  stop: boolean;
  reboot: boolean;
  reinstall: boolean;
  resetPassword: boolean;
  traffic: boolean;
  remote: boolean;
  nat?: boolean;
  destroy: boolean;
}

export interface InstanceEvent {
  id: string;
  type: string;
  status: number;
  message?: string;
  createdAt: string;
  processedAt?: string;
}

export interface InstanceClientArea { key: string; name: string }
export interface InstanceSnapshot { id: string; type: string; diskName: string; remarks: string; createTime: string; status: number }

export interface InstanceNATRule { id: string; name: string; external: string; internal: string; protocol: string }
export interface InstanceNATInput { name: string; external?: string; internal: string; protocol?: string }

export interface InstanceDetail extends InstanceListItem {
	infoSource?: "snapshot" | "upstream";
	ownershipVersion?: string;
	queriedAt?: string;
	readOnly?: boolean;
 username?:string; port?:string; portIsDefault?:boolean; remark?:string; upstreamOrderId?:string; upstreamOrderNo?:string; invoiceId?:string; firstPayment?:string; renewalAmount?:string; autoRenew?:boolean;autoRenewWarning?:string;
  orderId: string;
  orderNo?: string;
  productId: string;
  moduleType: string;
  upstreamInstanceId?: string;
  hostname?: string;
  subnetMask?: string;
  gateway?: string;
  operatingSystem?: string;
  currentImageId?: string;
  currentImageName?: string;
  currentImageGroup?: string;
  passwordMasked?: string;
  activatedAt?: string;
  config: InstanceConfigItem[];
  ips: Array<{ address: string; subnetMask?: string; gateway?: string }>;
  capabilities: InstanceCapabilities;
  clientAreas?: InstanceClientArea[];
  events: InstanceEvent[];
  warning?: string;
}

export interface InstanceImage {
  id: string;
  version: string;
  pricing: number;
}

export interface InstanceImageGroup {
  name: string;
  child: InstanceImage[];
}

export interface InstanceImages {
  currentImageId?: string;
  currentImageName?: string;
  currentImageGroup?: string;
  groups: InstanceImageGroup[];
}

export interface MonitorPoint {
  timestamp: number;
  value: number;
}

export interface InstanceMonitor {
  cpu: MonitorPoint[];
  memory: MonitorPoint[];
  diskIo: MonitorPoint[];
  diskRead: MonitorPoint[];
  diskWrite: MonitorPoint[];
  networkIn: MonitorPoint[];
  networkOut: MonitorPoint[];
  available: boolean;
  message?: string;
}

export interface InstanceActionInput {
  action: "start" | "stop" | "reboot" | "hard_stop" | "hard_reboot" | "rescue" | "exit_rescue" | "reinstall" | "reset_password" | "remote" | "destroy";
  password?: string;
  imageId?: string;
  port?: string;
  formatDataDisk?: boolean; rescueSystem?: string; force?: boolean;
}

export interface InstanceActionResult {
  status?: string;
  message: string;
  remote?: {
    type: "novnc" | "kasmvnc" | "guacamole";
    url: string;
    token: string;
    expiresAt: number;
    extra?: Record<string, string>;
  };
}

export class ApiBusinessError extends Error {}

async function unwrap<T>(
  response: AxiosResponse<ApiEnvelope<T>> | Promise<AxiosResponse<ApiEnvelope<T>>>,
): Promise<T> {
  const envelope = (await response).data;
  if (envelope.code !== 0) {
    throw new ApiBusinessError(envelope.message || "业务请求失败");
  }
  return envelope.data;
}

export const consoleApi = {
  products: async (pageSize = 100) => {
    const catalogueRequest = Date.now();
    const load = async (page: number) => normalizeCatalogPage(await unwrap(
      userRequest.get<ApiEnvelope<{ items: CatalogProduct[]; groups: ProductGroupSummary[]; total: number; page: number; pageSize: number }>>(
        "/products",
        { params: { pageSize, page, _catalog: catalogueRequest }, headers: { "Cache-Control": "no-cache" } },
      ),
    ));
    const first = await load(1);
    if (Math.ceil(first.total / pageSize) > 1000) throw new Error("商品目录数量异常，请联系平台客服");
    const pages = [];
    for (let page = 2; page <= Math.ceil(first.total / pageSize); page += 1) {
      pages.push(await load(page));
    }
    return completeCatalog(first, pages);
  },
  product: (id: string) => unwrap(userRequest.get<ApiEnvelope<ProductDetail>>(`/products/${id}`)),
  orderPage: (localProductId: string) =>
    unwrap(
      userRequest.get<ApiEnvelope<OrderPage>>("/upstream/order-page", {
        params: { localProductId },
      }),
    ),
  orders: (status: number | undefined, page: number, pageSize = 10) =>
    unwrap(
      userRequest.get<ApiEnvelope<PageResult<Order>>>("/orders", {
        params: { status, page, pageSize },
      }),
    ),
  order: (id: string) =>
    unwrap(userRequest.get<ApiEnvelope<Order>>(`/orders/${id}`)),
  productQuote: (input: ProductQuoteInput, signal?: AbortSignal) => unwrap(userRequest.post<ApiEnvelope<ProductQuote>>("/upstream/quote", input, {signal, timeout:45000})),
  createOrder: (input: {
    requestId?: string;
    quoteToken?: string;
    customFields?: Record<string,string>;
    productId: string;
    specId?: string;
    durationMonth: number;
    quantity: number;
    userCouponId?: string;
    configOptions: Record<string, Omit<SelectedConfigOption, "id">>;
    hostname: string;
    password: string;
    billingCycle: string;
  }) => unwrap(userRequest.post<ApiEnvelope<Order>>("/orders", input)),
  cancelOrder: (id: string) =>
    unwrap(userRequest.post<ApiEnvelope<{ cancelled: boolean }>>(`/orders/${id}/cancel`)),
  recharges: (page = 1, pageSize = 10) =>
    unwrap(
      userRequest.get<ApiEnvelope<PageResult<Recharge>>>("/recharges", {
        params: { page, pageSize },
      }),
    ),
  createRecharge: (amount: number, method: string) =>
    unwrap(userRequest.post<ApiEnvelope<Recharge>>("/recharges", { amount, method })),
  instances: () => unwrap(userRequest.get<ApiEnvelope<ResourceRecord[]>>("/instances")),
  userInstances: (params: { page: number; pageSize?: number; search?: string; status?: number }) =>
    unwrap(
      userRequest.get<ApiEnvelope<{ items: InstanceListItem[]; total: number; page: number; pageSize: number }>>(
        "/user/instances",
        { params },
      ),
    ),
  instance: (id: string) =>
    unwrap(userRequest.get<ApiEnvelope<InstanceDetail>>(`/instance/${id}`,{timeout:30000})),
  instanceImages: (id: string) =>
    unwrap(userRequest.get<ApiEnvelope<InstanceImages>>(`/instance/${id}/images`,{timeout:30000})),
  instanceSnapshots: (id: string) =>
    unwrap(userRequest.get<ApiEnvelope<InstanceSnapshot[]>>(`/instance/${encodeURIComponent(id)}/snapshots`,{timeout:30000})),
  createInstanceSnapshot: (id: string, name: string) =>
    unwrap(userRequest.post<ApiEnvelope<{created:boolean}>>(`/instance/${encodeURIComponent(id)}/snapshots`, { name },{timeout:65000})),
  restoreInstanceSnapshot: (id: string, snapshotId: string) =>
    unwrap(userRequest.post<ApiEnvelope<{restored:boolean}>>(`/instance/${encodeURIComponent(id)}/snapshots/${encodeURIComponent(snapshotId)}/restore`, {},{timeout:65000})),
  deleteInstanceSnapshot: (id: string, snapshotId: string) =>
    unwrap(userRequest.delete<ApiEnvelope<{deleted:boolean}>>(`/instance/${encodeURIComponent(id)}/snapshots/${encodeURIComponent(snapshotId)}`,{timeout:30000})),
  instanceNATRules: (id: string) =>
    unwrap(userRequest.get<ApiEnvelope<InstanceNATRule[]>>(`/instance/${encodeURIComponent(id)}/nat`,{timeout:30000})),
  createInstanceNATRule: (id: string, input: InstanceNATInput) =>
    unwrap(userRequest.post<ApiEnvelope<InstanceNATRule>>(`/instance/${encodeURIComponent(id)}/nat`, input,{timeout:30000})),
  deleteInstanceNATRule: (id: string, ruleId: string) =>
    unwrap(userRequest.delete<ApiEnvelope<{deleted:boolean}>>(`/instance/${encodeURIComponent(id)}/nat/${encodeURIComponent(ruleId)}`,{timeout:30000})),
  instanceMonitor: (id: string) =>
    unwrap(userRequest.get<ApiEnvelope<InstanceMonitor>>(`/instance/${id}/monitor`,{timeout:30000})),
  instanceAction: (id: string, input: InstanceActionInput) =>
    unwrap(userRequest.post<ApiEnvelope<InstanceActionResult>>(`/instance/${id}/action`, input,{timeout:65000})),
  notifications: () => unwrap(userRequest.get<ApiEnvelope<ResourceRecord[]>>("/notifications")),
  marketingConfig: () =>
    unwrap(userRequest.get<ApiEnvelope<PublicMarketingConfig>>("/marketing/public-config")),
  invite: () =>
    unwrap(
      userRequest.get<
        ApiEnvelope<{
          invite?: Invite;
          stats: { level1: number; level2: number; level3: number };
        }>
      >("/marketing/invites/my"),
    ),
  createInvite: (code: string) =>
    unwrap(userRequest.post<ApiEnvelope<Invite>>("/marketing/invites", { code })),
  promoOverview: () =>
    unwrap(userRequest.get<ApiEnvelope<PromoOverview>>("/marketing/promo/overview")),
  earnings: () =>
    unwrap(userRequest.get<ApiEnvelope<Earnings>>("/marketing/earnings")),
  rewardRecords: (page = 1, pageSize = 10) =>
    unwrap(
      userRequest.get<ApiEnvelope<PageResult<RewardRecord>>>(
        "/marketing/earnings/records",
        { params: { page, pageSize } },
      ),
    ),
  coupons: (status: number, page = 1, pageSize = 10) =>
    unwrap(
      userRequest.get<ApiEnvelope<PageResult<UserCoupon>>>("/marketing/coupons", {
        params: { status, page, pageSize },
      }),
    ),
  claimCenter: () =>
    unwrap(
      userRequest.get<ApiEnvelope<ClaimableCoupon[]>>("/marketing/coupons/claim-center"),
    ),
  usableCoupons: (amount: number) =>
    unwrap(
      userRequest.get<ApiEnvelope<UserCoupon[]>>("/marketing/coupons/usable", {
        params: { amount },
      }),
    ),
  claimCoupon: (couponId: string) =>
    unwrap(
      userRequest.post<ApiEnvelope<UserCoupon>>("/marketing/coupons/claim", { couponId }),
    ),
  claimCode: (claimCode: string) =>
    unwrap(
      userRequest.post<ApiEnvelope<UserCoupon>>("/marketing/coupons/claim-code", {
        claimCode,
      }),
    ),
};
