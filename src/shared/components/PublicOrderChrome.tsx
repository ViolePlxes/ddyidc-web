import { Button } from "@cloudflare/kumo";
import { Link, Outlet, useLocation } from "react-router-dom";

// The ordering page is readable without a session, and a visitor should still recognise the
// site around it: the marketing navigation stays in place, only the links that belong to the
// public site are rewritten to its origin (the two hosts are separate deployments).
const SITE_ORIGIN = "https://cloud.ddoidc.com";

const marketingLinks: { label: string; path: string }[] = [
  { label: "首页", path: "/" },
  { label: "云服务器", path: "/cloud" },
  { label: "内容分发", path: "/cdn" },
  { label: "域名服务", path: "/domain" },
  { label: "帮助中心", path: "/help" },
];

export function PublicOrderChrome() {
  const location = useLocation();
  const siteHref = (path: string) => `${SITE_ORIGIN}${path}`;
  return (
    <div className="flex min-h-svh flex-col bg-kumo-base text-base text-kumo-default">
      <header className="sticky top-0 z-30 border-b border-kumo-line bg-kumo-base/95 backdrop-blur">
        <div className="mx-auto flex min-h-14 w-full max-w-[88rem] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2 md:px-6">
          <a href={siteHref("/")} className="flex shrink-0 items-center gap-2 font-semibold text-kumo-strong">
            <span aria-hidden className="size-6 rounded bg-kumo-brand" />
            云服务器
          </a>
          <nav aria-label="站点导航" className="flex min-w-0 flex-1 flex-wrap items-center gap-x-5 gap-y-1">
            {marketingLinks.map((link) => (
              <a key={link.path} href={siteHref(link.path)} className="whitespace-nowrap text-sm text-kumo-subtle hover:text-kumo-strong">
                {link.label}
              </a>
            ))}
            <span aria-current="page" className="whitespace-nowrap text-sm font-medium text-kumo-strong">在线订购</span>
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <Link to="/login" state={{ from: location.pathname + location.search }}>
              <Button variant="secondary" size="sm">登录</Button>
            </Link>
            <Link to="/register">
              <Button size="sm">免费注册</Button>
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[88rem] flex-1 px-4 py-6 md:px-6">
        <Outlet />
      </main>
      <footer className="border-t border-kumo-line bg-kumo-base">
        <div className="mx-auto flex w-full max-w-[88rem] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4 text-sm text-kumo-subtle md:px-6">
          <a href={siteHref("/")} className="hover:text-kumo-strong">返回官网</a>
          <span aria-hidden>·</span>
          <a href={siteHref("/help")} className="hover:text-kumo-strong">帮助中心</a>
          <span aria-hidden>·</span>
          <a href={siteHref("/about")} className="hover:text-kumo-strong">关于我们</a>
          <span className="ml-auto">浏览与配置无需登录，下单时再登录。</span>
        </div>
      </footer>
    </div>
  );
}
