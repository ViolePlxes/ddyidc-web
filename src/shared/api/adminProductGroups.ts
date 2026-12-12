import type { AxiosResponse } from "axios";
import { adminRequest, type ApiEnvelope } from "./request";

export interface ProductGroup {
  id: string;
  parentId: string;
  name: string;
  icon: string;
  sort: number;
  status: number;
  badgeText?: string;
  badgeVariant?: string;
  badgeAppearance?: string;
  /** 可拆卸：展示规格筛选开关（0/1），默认关闭 */
  showSpecFilter?: number;
  showModelCards?: number;
  /** 可拆卸：分组级字段显隐，逗号分隔；空表示全部显示 */
  specFields?: string;
  cardTags?: string;
  productCount: number;
  /** 分组所属上游供应商；kkidc 分组在编辑区显示机型分类编辑器 */
  supplierId?: string;
  supplierType?: string;
}

export interface ProductGroupInput {
  badgeText?: string;
  badgeVariant?: string;
  badgeAppearance?: string;
  name: string;
  parentId: string;
  icon?: string;
  status: number;
}

interface ProductGroupListResponse {
  list: ProductGroup[] | null;
  count: number;
}

async function unwrap<T>(response: Promise<AxiosResponse<ApiEnvelope<T>>>): Promise<T> {
  const envelope = (await response).data;
  if (envelope.code !== 0) throw new Error(envelope.message || "业务请求失败");
  return envelope.data;
}

export const adminProductGroupsApi = {
  list: async (parentId = "0") => {
    const data = await unwrap(adminRequest.get<ApiEnvelope<ProductGroupListResponse>>("/product-groups", { params: { parentId } }));
    return { ...data, list: data.list ?? [] };
  },
  create: (input: ProductGroupInput) => unwrap(adminRequest.post<ApiEnvelope<ProductGroup>>("/product-groups", input)),
  update: (id: string, input: ProductGroupInput) => unwrap(adminRequest.put<ApiEnvelope<{ updated: boolean }>>(`/product-groups/${id}`, input)),
  remove: (id: string) => unwrap(adminRequest.delete<ApiEnvelope<{ deleted: boolean }>>(`/product-groups/${id}`)),
  hidden: (id: string, hidden: boolean) => unwrap(adminRequest.put<ApiEnvelope<{ hidden: number }>>(`/product-groups/${id}/hidden`, { hidden: hidden ? 1 : 0 })),
  sort: (parentId: string, ids: string[]) => unwrap(adminRequest.put<ApiEnvelope<{ sorted: boolean }>>("/product-groups/sort", { parentId, ids })),
  moveGroup: (id: string, targetParentId: string, targetIds: string[], sourceIds: string[]) => unwrap(adminRequest.put<ApiEnvelope<{ moved: boolean }>>("/product-groups/move", { id, targetParentId, targetIds, sourceIds })),
  cardDetail: (id: string, tags: string[]) => unwrap(adminRequest.put<ApiEnvelope<{ cardTags: string[] }>>(`/products/groups/${id}/card-detail`, { tags })),
  moveProducts: (ids: string[], targetGroupId: string) => unwrap(adminRequest.put<ApiEnvelope<{ moved: boolean }>>("/products/move-group", { ids, targetGroupId })),
};
