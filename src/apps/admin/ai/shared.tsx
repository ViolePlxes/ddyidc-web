import {  } from "@cloudflare/kumo";
import { Badge } from "../../../shared/components/Badge";

export function formatTokens(value: number): string {
  if (!value) return "0";
  if (value >= 100_000_000) return `${(value / 100_000_000).toFixed(2)} 亿`;
  if (value >= 10_000) return `${(value / 10_000).toFixed(2)} 万`;
  return String(value);
}

export function dateText(value?: string): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("zh-CN");
}

export function accountBadge(status: number) {
  if (status === 1) return <Badge variant="success">正常</Badge>;
  if (status === 2) return <Badge variant="warning">欠费停用</Badge>;
  if (status === 3) return <Badge variant="error">手动停用</Badge>;
  return <Badge>未开通</Badge>;
}

export function billBadge(status: string) {
  if (status === "charged") return <Badge variant="success">已扣款</Badge>;
  if (status === "failed") return <Badge variant="error">扣款失败</Badge>;
  return <Badge variant="warning">待扣款</Badge>;
}
