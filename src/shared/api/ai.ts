import { adminRequest, userRequest, type ApiEnvelope } from "./request";

export interface AiReadiness {
  enabled: boolean;
  hasCredentials: boolean;
  inferConfigured: boolean;
  billingSink: boolean;
  upstreamQps: number;
  markup: string;
}
export interface AiOverview {
  planName: string;
  status: number;
  quotaMonth: number;
  quotaUsed: number;
  remaining: number;
  period: string;
  resetAt: string;
  overageTokens: number;
  todayTokens: number;
  monthTokens: number;
  monthCost: string;
  keys: number;
  trend: Array<{ day: string; tokens: number; requests: number }>;
}
export interface AiKey {
  id: string;
  uid: string;
  name: string;
  keyPrefix: string;
  upstreamKeyId: string;
  upstreamQuotaId: string;
  expiresAt?: string;
  ipAllowlist: string[];
  status: number;
  lastUsedAt?: string;
  createdAt: string;
}
export interface AiKeyCreateResult {
  key: AiKey;
  plaintext: string;
}
export interface AiUsageLog {
  id: string;
  uid: string;
  keyId: string;
  requestId: string;
  model: string;
  upstreamModel: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  statusCode: number;
  latencyMs: number;
  durationMs: number;
  usageSource: string;
  stream: boolean;
  cost: string;
  billed: string;
  createdAt: string;
}
export interface AiBill {
  id: string;
  uid: string;
  period: string;
  billType: string;
  tokens: number;
  amount: string;
  status: string;
  chargeRef: string;
  notes: string;
  createdAt: string;
}
export interface AiPlan {
  id: string;
  name: string;
  monthlyTokens: number;
  price: string;
  overPricePer1k: string;
  modelScope: string[];
  status: boolean;
  sort: number;
}
export interface AiSettings {
  enabled: boolean;
  upstreamBaseUrl: string;
  akMasked: string;
  hasCredentials: boolean;
  inferBaseUrl: string;
  inferPath: string;
  embeddingsPath: string;
  modelsPath: string;
  inferAuthHeader: string;
  inferAuthPrefix: string;
  upstreamQps: number;
  requestTimeoutMs: number;
  streamIdleTimeoutMs: number;
  markup: string;
  overageEnabled: boolean;
  modelMap: Record<string, string>;
  notifyChannels: Record<string, boolean>;
  logRetentionDays: number;
  inferConfigured: boolean;
  updatedAt: string;
}
export interface AiAdminAccount {
  id: string;
  uid: string;
  status: number;
  planId: string;
  planName: string;
  quotaMonth: number;
  quotaUsed: number;
  period: string;
  resetAt: string;
  overageTokens: number;
  upstreamLlmId: string;
  note: string;
  keyCount: number;
  monthUsed: number;
  createdAt: string;
  updatedAt: string;
}
export interface AiReconcileItem {
  upstreamKeyId?: string;
  name?: string;
  keyId?: string;
  uid?: string;
  managed: boolean;
}
export interface AiReconcileResult {
  upstreamTotal: number;
  localTotal: number;
  upstreamOnly: AiReconcileItem[];
  localOnly: AiReconcileItem[];
  status: string;
}
export interface AiCatalogModel {
  modelId: string;
  name: string;
  application: string;
  trial: boolean;
  publicName: string;
  mapped: boolean;
  published: boolean;
  inPlan: boolean;
  contextWindow?: string;
  maxOutput?: string;
  metaSource?: string;
  metaUpdatedAt?: string;
}
export interface AiAdminOverview {
  accounts: number;
  activeAccounts: number;
  keys: number;
  todayRequests: number;
  todayTokens: number;
  monthRequests: number;
  monthTokens: number;
  monthBilled: string;
  monthCost: string;
  pendingBills: number;
  period: string;
}
export interface AiModelConfig {
  inferBaseUrl: string;
  inferPath: string;
  inferAuthHeader: string;
  inferAuthPrefix: string;
  models: Record<string, string>;
  plans: AiPlan[];
  hasCredentials: boolean;
}

const data = <T>(response: { data: ApiEnvelope<T> }) => response.data.data;

export function probeAi(scope: "public" | "admin") {
  const client = scope === "admin" ? adminRequest : userRequest;
  return client.get<ApiEnvelope<AiReadiness>>("/ai/status").then(data);
}

export const aiApi = {
  status: () => probeAi("public"),
  account: () => userRequest.get<ApiEnvelope<AiOverview>>("/ai/account").then(data),
  keys: () => userRequest.get<ApiEnvelope<AiKey[]>>("/ai/keys").then(data),
  createKey: (input: { name: string; ipAllowlist: string[] }) =>
    userRequest.post<ApiEnvelope<AiKeyCreateResult>>("/ai/keys", input).then(data),
  updateKey: (id: string, input: { name?: string; status?: number; ipAllowlist?: string[] }) =>
    userRequest.put<ApiEnvelope<AiKey>>(`/ai/keys/${id}`, input).then(data),
  deleteKey: (id: string) => userRequest.delete<ApiEnvelope<{ deleted: boolean }>>(`/ai/keys/${id}`).then(data),
  usage: (query: { from?: string; to?: string; keyId?: string }) =>
    userRequest
      .get<ApiEnvelope<{ from: string; to: string; trend: Array<{ day: string; tokens: number; requests: number }>; totalTokens: number; totalRequests: number; totalBilled: string }>>(
        "/ai/usage",
        { params: query },
      )
      .then(data),
  logs: (page = 1) =>
    userRequest
      .get<ApiEnvelope<{ list: AiUsageLog[]; total: number; page: number; pageSize: number }>>("/ai/logs", { params: { page } })
      .then(data),
  bills: () => userRequest.get<ApiEnvelope<AiBill[]>>("/ai/bills").then(data),
  models: () => userRequest.get<ApiEnvelope<string[]>>("/ai/models").then(data),
  catalog: () => userRequest.get<ApiEnvelope<AiCatalogModel[]>>("/ai/catalog").then(data),
  plans: () => userRequest.get<ApiEnvelope<AiPlan[]>>("/ai/plans").then(data),
};

export const aiAdminApi = {
  status: () => probeAi("admin"),
  settings: () => adminRequest.get<ApiEnvelope<AiSettings>>("/ai/settings").then(data),
  saveSettings: (patch: Record<string, unknown>) =>
    adminRequest.put<ApiEnvelope<AiSettings>>("/ai/settings", patch).then(data),
  accounts: (page = 1) =>
    adminRequest
      .get<ApiEnvelope<{ list: AiAdminAccount[]; total: number; page: number }>>("/ai/accounts", { params: { page } })
      .then(data),
  openAccount: (input: { uid: number; planId: number; quotaMonth?: number | null; note?: string; keyName?: string }) =>
    adminRequest.post<ApiEnvelope<{ account: AiAdminAccount; key: AiKeyCreateResult }>>("/ai/accounts", input).then(data),
  updateAccount: (uid: string, input: { planId?: number; quotaMonth?: number | null; status?: number; note?: string }) =>
    adminRequest.put<ApiEnvelope<AiAdminAccount>>(`/ai/accounts/${uid}`, input).then(data),
  resetAccount: (uid: string) => adminRequest.post<ApiEnvelope<AiAdminAccount>>(`/ai/accounts/${uid}/reset`).then(data),
  closeAccount: (uid: string) => adminRequest.delete<ApiEnvelope<{ closed: boolean }>>(`/ai/accounts/${uid}`).then(data),
  keys: (uid: string) => adminRequest.get<ApiEnvelope<AiKey[]>>("/ai/keys", { params: { uid } }).then(data),
  createKey: (input: { uid: string; name: string; ipAllowlist?: string[] }) =>
    adminRequest.post<ApiEnvelope<AiKeyCreateResult>>("/ai/keys", input).then(data),
  updateKey: (uid: string, id: string, input: { name?: string; status?: number; ipAllowlist?: string[] }) =>
    adminRequest.put<ApiEnvelope<AiKey>>(`/ai/keys/${id}`, input, { params: { uid } }).then(data),
  deleteKey: (uid: string, id: string) =>
    adminRequest.delete<ApiEnvelope<{ deleted: boolean }>>(`/ai/keys/${id}`, { params: { uid } }).then(data),
  overview: () => adminRequest.get<ApiEnvelope<AiAdminOverview>>("/ai/overview").then(data),
  models: () => adminRequest.get<ApiEnvelope<{ list: AiCatalogModel[]; total: number; syncedAt: string; published: string[] }>>("/ai/models").then(data),
  savePublished: (models: string[]) => adminRequest.put<ApiEnvelope<{ published: string[] }>>("/ai/models/published", { models }).then(data),
  syncModels: () => adminRequest.post<ApiEnvelope<{ count: number; syncedAt: string }>>("/ai/models/sync").then(data),
  saveModelMeta: (modelId: string, input: { contextWindow: string; maxOutput: string }) =>
    adminRequest.put<ApiEnvelope<{ modelId: string }>>(`/ai/models/${encodeURIComponent(modelId)}/meta`, input).then(data),
  modelConfig: () => adminRequest.get<ApiEnvelope<AiModelConfig>>("/ai/model-config").then(data),
  logs: (query: { uid?: string; model?: string; status?: number; page?: number; pageSize?: number }) =>
    adminRequest
      .get<ApiEnvelope<{ list: AiUsageLog[]; total: number; page: number; pageSize: number }>>("/ai/logs", { params: query })
      .then(data),
  usage: (query: { uid?: string; from?: string; to?: string }) =>
    adminRequest
      .get<ApiEnvelope<{ from: string; to: string; trend: Array<{ day: string; requests: number; tokens: number; billed: string }>; totalTokens: number; totalRequests: number; totalBilled: string }>>(
        "/ai/usage",
        { params: query },
      )
      .then(data),
  plans: () => adminRequest.get<ApiEnvelope<AiPlan[]>>("/ai/plans").then(data),
  savePlan: (input: Partial<AiPlan> & { name: string }) =>
    adminRequest
      .request<ApiEnvelope<AiPlan>>({ method: input.id ? "put" : "post", url: input.id ? `/ai/plans/${input.id}` : "/ai/plans", data: input })
      .then(data),
  deletePlan: (id: string) => adminRequest.delete<ApiEnvelope<{ deleted: boolean }>>(`/ai/plans/${id}`).then(data),
  bills: (query: { uid?: string; period?: string }) =>
    adminRequest.get<ApiEnvelope<AiBill[]>>("/ai/bills", { params: query }).then(data),
  chargeBill: (id: string) => adminRequest.post<ApiEnvelope<AiBill>>(`/ai/bills/${id}/charge`).then(data),
  reconcile: () => adminRequest.post<ApiEnvelope<AiReconcileResult>>("/ai/reconcile").then(data),
};
