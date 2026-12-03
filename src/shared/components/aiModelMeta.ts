import type { AiCatalogModel } from "../api/ai";

const vendors: Array<[RegExp, string]> = [
  [/^gpt|^o\d|^chatgpt/i, "OpenAI"],
  [/^claude/i, "Anthropic"],
  [/^gemini/i, "Google"],
  [/^qwen/i, "通义千问"],
  [/^kimi/i, "Moonshot Kimi"],
  [/^glm/i, "智谱 GLM"],
  [/doubao|seedream|seedance/i, "豆包"],
  [/^deepseek/i, "DeepSeek"],
  [/minimax/i, "MiniMax"],
  [/kling/i, "可灵"],
  [/vidu/i, "生数 Vidu"],
  [/^grok/i, "xAI"],
  [/^whisper|tts|transcribe/i, "语音"],
  [/embedding/i, "向量"],
  [/^gpt-image/i, "OpenAI"],
];

const applications: Record<string, string> = {
  text: "文本对话",
  image: "图像生成",
  video: "视频生成",
  audio: "音频处理",
  vector: "向量嵌入",
};

export function vendorOf(modelId: string): string {
  return vendors.find(([pattern]) => pattern.test(modelId))?.[1] ?? "通用模型";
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
