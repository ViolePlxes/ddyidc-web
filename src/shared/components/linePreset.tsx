import type { ReactNode } from "react";

/** 线路卡的国旗（内联 SVG，离线可用，Windows 上不依赖 emoji 字体）。 */
export function LineFlag({ name }: { name: string }) {
  const common = "h-3.5 w-5 shrink-0 overflow-hidden rounded-[1px] ring-1 ring-black/10";
  if (/香港/.test(name)) {
    return (
      <svg aria-hidden viewBox="0 0 20 14" className={common}>
        <rect width="20" height="14" fill="#de2910" />
        <circle cx="10" cy="7" r="3" fill="#fff" />
        <circle cx="10" cy="7" r="1.2" fill="#de2910" />
      </svg>
    );
  }
  if (/美国|洛杉矶/.test(name)) {
    return (
      <svg aria-hidden viewBox="0 0 20 14" className={common}>
        <rect width="20" height="14" fill="#fff" />
        {[0, 2, 4, 6, 8, 10, 12].map((y) => (
          <rect key={y} y={y} width="20" height="1" fill="#b22234" />
        ))}
        <rect width="9" height="7" fill="#3c3b6e" />
        {[1, 3, 5].map((x) =>
          [1, 3, 5].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.5" fill="#fff" />),
        )}
      </svg>
    );
  }
  if (/新加坡/.test(name)) {
    return (
      <svg aria-hidden viewBox="0 0 20 14" className={common}>
        <rect width="20" height="7" fill="#ed2939" />
        <rect y="7" width="20" height="7" fill="#fff" />
        <circle cx="5" cy="3.5" r="2" fill="#fff" />
        <circle cx="6" cy="3.5" r="1.6" fill="#ed2939" />
      </svg>
    );
  }
  if (/马来西亚/.test(name)) {
    return (
      <svg aria-hidden viewBox="0 0 20 14" className={common}>
        <rect width="20" height="14" fill="#fff" />
        {[0, 2, 4, 6, 8, 10, 12].map((y) => (
          <rect key={y} y={y} width="20" height="1" fill="#cc0001" />
        ))}
        <rect width="10" height="8" fill="#010066" />
      </svg>
    );
  }
  if (/日本|东京/.test(name)) {
    return (
      <svg aria-hidden viewBox="0 0 20 14" className={common}>
        <rect width="20" height="14" fill="#fff" />
        <circle cx="10" cy="7" r="3.4" fill="#bc002d" />
      </svg>
    );
  }
  return (
    <svg aria-hidden viewBox="0 0 20 14" className={common}>
      <rect width="20" height="14" fill="#de2910" />
      <path d="M4 2.2l.7 1.6 1.7.15-1.3 1.1.4 1.7L4 6l-1.5.85.4-1.7-1.3-1.1 1.7-.15z" fill="#ffde00" />
    </svg>
  );
}

/** 参考上游线路卡片的描述文案；未匹配到的线路退回“N 个规格”。 */
const LINE_TAGS: Array<{ match: RegExp; tags: string[] }> = [
  // 我们本地分组的短名（后台里就是「宁波」「深圳」这种）
  { match: /^宁波$/, tags: ["不封UDP协议", "带宽价优", "网络质量较好"] },
  { match: /^深圳$/, tags: ["适合UDP业务", "华南优势", "骨干节点"] },
  { match: /^厦门$/, tags: ["华南优势", "支持CC策略", "无视UDP攻击"] },
  { match: /^泉州$/, tags: ["不封UDP协议", "华南优势", "支持CC策略"] },
  { match: /绍兴/, tags: ["支持CC策略", "骨干BGP线路", "网络质量特好"] },
  { match: /^西安$/, tags: ["经济实惠", "骨干节点", "适合UDP业务"] },
  { match: /^济南$/, tags: ["支持CC策略", "送100G高防", "适合UDP业务"] },
  { match: /^襄阳$/, tags: ["骨干节点", "支持CC策略", "防护值高"] },
  { match: /^内蒙$/, tags: ["骨干节点", "经济实惠", "免备案"] },
  { match: /^镇江$/, tags: ["骨干节点", "支持CC策略", "免备案"] },
  { match: /^德阳$/, tags: ["经济实惠", "适合UDP业务", "防护值高"] },
  { match: /^成都$/, tags: ["骨干节点", "支持CC策略", "免备案"] },
  { match: /江苏BGP/, tags: ["骨干节点", "支持CC策略", "免备案"] },
  { match: /^混合型CN2$/, tags: ["带宽价格低", "CN2普通线路", "无视UDP攻击"] },
  { match: /CN2香港经典|^CN2/, tags: ["免备案", "CN2精品线路", "高配稳定"] },
  { match: /香港优化/, tags: ["免备案", "回国优化", "性价比高"] },
  { match: /香港高防|高防/, tags: ["免备案", "高防线路", "无视UDP攻击"] },
  { match: /大带宽/, tags: ["大带宽", "免备案", "适合UDP业务"] },
  { match: /^[一二三四五六七八九]区$/, tags: ["骨干节点", "支持CC策略", "免备案"] },
  { match: /洛杉矶.*超精品CN2|超精品CN2.*洛杉矶/, tags: ["免备案", "三网回国优化", "高峰期不卡"] },
  { match: /香港.*混合型CN2/, tags: ["带宽价格低", "CN2普通线路", "无视UDP攻击"] },
  { match: /香港.*超精品CN2/, tags: ["免备案", "CN2精品线路", "高配稳定"] },
  { match: /云堤CN2高防|云堤/, tags: ["免备案", "高防线路", "高配稳定"] },
  { match: /泉州电信/, tags: ["不封UDP协议", "华南优势", "支持CC策略"] },
  { match: /厦门电信/, tags: ["华南优势", "支持CC策略", "无视UDP攻击"] },
  { match: /厦门BGP/, tags: ["无视UDP攻击", "辐射华南", "支持CC策略"] },
  { match: /深圳电信/, tags: ["适合UDP业务", "华南优势", "骨干节点"] },
  { match: /济南联通/, tags: ["支持CC策略", "送100G高防", "适合UDP业务"] },
  { match: /济南移动/, tags: ["支持CC策略", "送100G高防", "适合UDP业务"] },
  { match: /宁波BGP/, tags: ["支持CC策略", "骨干BGP线路", "网络质量特好"] },
  { match: /宁波电信/, tags: ["不封UDP协议", "带宽价优", "网络质量较好"] },
  { match: /十堰BGP/, tags: ["经济实惠", "三网骨干优化", "适合UDP业务"] },
  { match: /十堰电信/, tags: ["适合UDP业务", "经济实惠", "防护值高"] },
  { match: /广州动态BGP.*企业型/, tags: ["骨干节点", "华为云·动态BGP", "性价比极高"] },
  { match: /广州动态BGP.*轻量型/, tags: ["骨干节点", "华为云·动态BGP", "极致性价比"] },
];

export function lineTags(name: string, count: number): string[] {
  const preset = LINE_TAGS.find((item) => item.match.test(name));
  if (preset) return preset.tags.slice(0, 3);
  return count > 0 ? [`${count} 个规格`] : [];
}

export type { ReactNode };
