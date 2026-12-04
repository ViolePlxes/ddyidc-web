import type { AiCatalogModel } from "../api/ai";
import type { AiModelStat } from "./AiModelCard";

interface VendorRule {
  pattern: RegExp;
  label: string;
  icon: string;
}

const rules: VendorRule[] = [
  { pattern: /^claude/i, label: "Anthropic", icon: "anthropic" },
  { pattern: /^gemini|^veo/i, label: "Google", icon: "google" },
  { pattern: /^azure/i, label: "Azure", icon: "azure" },
  { pattern: /^(text-embedding-v|embedding-v)/i, label: "阿里云", icon: "alibaba" },
  { pattern: /^(gpt|o\d|chatgpt)|^text-embedding-3|whisper|transcribe|tts/i, label: "OpenAI", icon: "openai" },
  { pattern: /^deepseek/i, label: "DeepSeek", icon: "deepseek" },
  { pattern: /^qwen/i, label: "通义千问", icon: "qwen" },
  { pattern: /^kimi/i, label: "Moonshot Kimi", icon: "kimi" },
  { pattern: /^glm/i, label: "智谱 GLM", icon: "zhipu" },
  { pattern: /doubao|seedream|seedance/i, label: "豆包", icon: "doubao" },
  { pattern: /minimax/i, label: "MiniMax", icon: "minimax" },
  { pattern: /^kling/i, label: "可灵", icon: "kling" },
  { pattern: /^viduq|^vidu/i, label: "生数 Vidu", icon: "vidu" },
  { pattern: /^grok/i, label: "xAI", icon: "xai" },
];

const applications: Record<string, string> = {
  text: "文本对话",
  image: "图像生成",
  video: "视频生成",
  audio: "音频处理",
  vector: "向量嵌入",
};

function ruleOf(modelId: string): VendorRule {
  return rules.find(rule => rule.pattern.test(modelId)) ?? { pattern: /$^/, label: "通用模型", icon: "generic" };
}

export function vendorOf(modelId: string): string {
  return ruleOf(modelId).label;
}

export function vendorKey(modelId: string): string {
  return ruleOf(modelId).icon;
}

/** 纯图标（无品牌文字）SVG，放在 public/brand-icons 下。 */
export function vendorIcon(modelId: string): string {
  return `/brand-icons/${ruleOf(modelId).icon}.svg`;
}

export function applicationOf(application: string): string {
  return applications[application] ?? application ?? "模型";
}

export function descriptionOf(model: AiCatalogModel): string {
  const vendor = vendorOf(model.modelId);
  const kind = applicationOf(model.application);
  const status = model.trial ? "当前为试用额度，额度耗尽前可直接调用。" : "正式计费模型。";
  return `${vendor} 提供的${kind}模型，通过网宿边缘 AI 网关以 OpenAI 兼容接口调用。${status}`;
}

export function tagsOf(model: AiCatalogModel, mappedName?: string): string[] {
  const tags = [applicationOf(model.application), vendorOf(model.modelId)];
  if (mappedName) tags.push(`调用名 ${mappedName}`);
  tags.push(model.trial ? "试用" : "正式");
  return tags.slice(0, 4);
}

/** 只有拿到了上下文或最大输出才返回字段，前端据此决定是否渲染底部一行。 */
export function statsOf(model: AiCatalogModel): AiModelStat[] {
  const stats: AiModelStat[] = [];
  if (model.contextWindow) stats.push({ label: "上下文", value: model.contextWindow });
  if (model.maxOutput) stats.push({ label: "最大输出", value: model.maxOutput });
  return stats;
}

/**
 * 新版本优先，但同一厂商/系列保持相邻：
 * 1. 提取版本号（纯数字段）或日期后缀（doubao-...-260628）；
 * 2. 每个厂商取旗下最新版本分，按该分排序厂商；
 * 3. 厂商内按版本分降序，再按模型名降序。
 */
function versionScore(modelId: string): number[] {
  const date = modelId.match(/(?:^|[^\d])(2\d{5})(?:[^\d]|$)/);
  if (date) return [9_999_999, Number(date[1])];
  const tokens = modelId.match(/\d+(?:\.\d+)*/g) ?? [];
  const numbers = tokens.flatMap(token => token.split(".").map(Number)).slice(0, 6);
  return numbers.length ? numbers : [0];
}

function compareScore(left: number[], right: number[]): number {
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    const a = left[index] ?? 0;
    const b = right[index] ?? 0;
    if (a !== b) return a - b;
  }
  return 0;
}

export type PlazaSort = "newest" | "vendor" | "name";

export const applicationOptions = [
  { value: "text", label: "文本" },
  { value: "image", label: "图像" },
  { value: "video", label: "视频" },
  { value: "audio", label: "音频" },
  { value: "vector", label: "向量" },
];

export const capabilityOptions = [
  { value: "reasoning", label: "推理增强" },
  { value: "code", label: "代码生成" },
  { value: "multimodal", label: "多模态" },
  { value: "long", label: "长上下文" },
];

export const contextOptions = [
  { value: "small", label: "32K 以下" },
  { value: "mid", label: "32K - 128K" },
  { value: "large", label: "128K - 1M" },
  { value: "xl", label: "1M 以上" },
];

export function contextTokens(model: AiCatalogModel): number {
  const raw = (model.contextWindow ?? "").trim().toUpperCase();
  const match = raw.match(/^([\d.]+)\s*(K|M)?/);
  if (!match) return 0;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return 0;
  if (match[2] === "M") return Math.round(value * 1_000_000);
  if (match[2] === "K") return Math.round(value * 1_000);
  return Math.round(value);
}

export function contextBucketOf(model: AiCatalogModel): string {
  const tokens = contextTokens(model);
  if (!tokens) return "";
  if (tokens < 32_000) return "small";
  if (tokens < 128_000) return "mid";
  if (tokens < 1_000_000) return "large";
  return "xl";
}

/** 能力标签是按模型名/规格做的启发式标注，用于筛选，不改变模型本身。 */
export function capabilitiesOf(model: AiCatalogModel): string[] {
  const id = model.modelId;
  const tags: string[] = [];
  if (/^o\d|thinking|reason/i.test(id) || /^gpt-5(\D|$)/i.test(id) || /deepseek-v4|glm-5|kimi-k3/i.test(id)) tags.push("reasoning");
  if (/code|coder|codex/i.test(id)) tags.push("code");
  if (/gemini|gpt-4o|doubao|qwen-vl|claude|grok/i.test(id)) tags.push("multimodal");
  if (contextTokens(model) >= 200_000) tags.push("long");
  return tags;
}


export function sortModelsForPlaza<T extends { modelId: string }>(models: T[], sort: PlazaSort = "newest"): T[] {
  const rows = models.map(model => ({ model, vendor: vendorKey(model.modelId), score: versionScore(model.modelId) }));
  if (sort === "name") {
    return [...rows].sort((a, b) => a.model.modelId.localeCompare(b.model.modelId, "en")).map(row => row.model);
  }
  if (sort === "vendor") {
    return [...rows].sort((a, b) => a.vendor.localeCompare(b.vendor, "en") || compareScore(b.score, a.score)).map(row => row.model);
  }
  const best = new Map<string, number[]>();
  for (const row of rows) {
    const current = best.get(row.vendor);
    if (!current || compareScore(row.score, current) > 0) best.set(row.vendor, row.score);
  }
  return [...rows]
    .sort((a, b) => {
      if (a.vendor !== b.vendor) return compareScore(best.get(b.vendor)!, best.get(a.vendor)!);
      return compareScore(b.score, a.score) || a.model.modelId.localeCompare(b.model.modelId, "en");
    })
    .map(row => row.model);
}
