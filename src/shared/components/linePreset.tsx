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

export type { ReactNode };
