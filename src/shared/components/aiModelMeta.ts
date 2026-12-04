import type { AiCatalogModel } from "../api/ai";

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
