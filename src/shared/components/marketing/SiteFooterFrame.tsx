import { useEffect, useRef, useState } from "react";

// The footer is the Aliyun replica kit and the kit owns every style. The site sends
// `X-Frame-Options: DENY`, so the document is fetched as text and rendered with srcDoc: the
// kit's styles stay isolated and the frame is not subject to the framing header. A <base>
// keeps its relative css/ and img/ paths pointing at its own directory.
const VARIANTS = {
  desktop: { src: "/footer/aliyun/aliyun-footer.html", base: "/footer/aliyun/", height: 520 },
  mobile: { src: "/footer/aliyun/mobile/aliyun-mobile-footer.html", base: "/footer/aliyun/mobile/", height: 324 },
} as const;

const MOBILE_QUERY = "(max-width: 767px)";

export function SiteFooterFrame() {
  const frame = useRef<HTMLIFrameElement>(null);
  const mobile = useMediaQuery(MOBILE_QUERY);
  const variant = mobile ? VARIANTS.mobile : VARIANTS.desktop;
  const [markup, setMarkup] = useState<string>();
  const [height, setHeight] = useState<number>(variant.height);

  useEffect(() => {
    let active = true;
    setMarkup(undefined);
    fetch(variant.src)
      .then((response) => (response.ok ? response.text() : Promise.reject(new Error(String(response.status)))))
      .then((text) => {
        if (!active) return;
        const base = `<base href="${variant.base}">`;
        setMarkup(text.includes("<head>") ? text.replace("<head>", `<head>${base}`) : base + text);
      })
      .catch(() => {
        if (active) setMarkup("");
      });
    return () => {
      active = false;
    };
  }, [variant.base, variant.src]);

  const measure = () => {
    const doc = frame.current?.contentDocument;
    if (!doc) return;
    // Body height is the footer's own height; documentElement.scrollHeight is at least the
    // frame height, which would leave a blank band under the kit.
    const body = doc.body;
    const next = body ? Math.ceil(body.getBoundingClientRect().height) : doc.documentElement.scrollHeight;
    if (next > 0) setHeight(next);
  };

  useEffect(() => {
    setHeight(variant.height);
  }, [variant.height]);

  useEffect(() => {
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  });

  return (
    <iframe
      ref={frame}
      srcDoc={markup ?? ""}
      title="网站页脚"
      onLoad={() => {
        measure();
        // The kit loads images lazily; measure again once they have settled.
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
