import { useEffect, useRef, useState } from "react";

// The footer is the Aliyun replica kit, embedded as-is: the kit owns every style, the page
// only picks the desktop or mobile document and keeps the frame tall enough for it.
const PC_SRC = "/footer/aliyun/aliyun-footer.html";
const MOBILE_SRC = "/footer/aliyun/mobile/aliyun-mobile-footer.html";
const PC_HEIGHT = 520;
const MOBILE_HEIGHT = 324;
const MOBILE_QUERY = "(max-width: 767px)";

export function SiteFooterFrame() {
  const frame = useRef<HTMLIFrameElement>(null);
  const mobile = useMediaQuery(MOBILE_QUERY);
  const [height, setHeight] = useState(mobile ? MOBILE_HEIGHT : PC_HEIGHT);

  const measure = () => {
    const doc = frame.current?.contentDocument;
    if (!doc) return;
    const next = Math.max(doc.documentElement.scrollHeight, doc.body?.scrollHeight ?? 0);
    setHeight(next > 0 ? next : mobile ? MOBILE_HEIGHT : PC_HEIGHT);
  };

  useEffect(() => {
    setHeight(mobile ? MOBILE_HEIGHT : PC_HEIGHT);
  }, [mobile]);

  useEffect(() => {
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  });

  return (
    <iframe
      ref={frame}
      src={mobile ? MOBILE_SRC : PC_SRC}
      title="网站页脚"
      loading="lazy"
      onLoad={() => {
        measure();
        // Lazy images inside the kit settle after load; measure again once they have.
        window.setTimeout(measure, 400);
      }}
      style={{ display: "block", width: "100%", height, border: 0 }}
    />
  );
}

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener("change", update);
    return () => list.removeEventListener("change", update);
  }, [query]);
  return matches;
}
