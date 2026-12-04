import { type FormEvent, useEffect, useState } from "react";
import { Banner, Button, Checkbox, Input, Radio } from "@cloudflare/kumo";
import { ArrowRightIcon, UserCircleIcon } from "@phosphor-icons/react";
import { readRememberedProfile, renewUserSession } from "../../../shared/api/refreshSession";
import { getSession, loginWithSMS, sendLoginSMS } from "../../../shared/api/auth";
import { Link, useLocation } from "react-router-dom";
import { getApiMessage } from "../../../shared/api/request";
import { useAuthStore } from "../../../shared/stores/auth";
import { useHumanVerification } from "../../../shared/components/captcha/HumanVerification";
import { ExternalRedirect } from "../../../shared/router/EntryGuards";
import { TermsAgreement } from "../components/TermsAgreement";
import { AuthPageShell, SocialLoginOptions, authSubmitClassName } from "../components/AuthPageShell";

const rememberedAccountKey = "ddyidc-remembered-account";
function readRememberedAccount() {
  try { return localStorage.getItem(rememberedAccountKey) ?? ""; } catch { return ""; }
}

export function LoginPage() {
  const human = useHumanVerification("user_login");
  const [account, setAccount] = useState(readRememberedAccount);
  const [rememberMe, setRememberMe] = useState(() => Boolean(readRememberedAccount()));
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"password" | "sms">(() => new URLSearchParams(window.location.search).get("mode") === "sms" ? "sms" : "password");
  const [mobile, setMobile] = useState("");
  const [smsCode, setSmsCode] = useState("");
  const [sendingCode, setSendingCode] = useState(false);
  const [smsLoading, setSmsLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [error, setError] = useState("");
  const [quickProfile, setQuickProfile] = useState(readRememberedProfile);
  const [quickLoading, setQuickLoading] = useState(false);
  const user = useAuthStore((state) => state.user);
  const loading = useAuthStore((state) => state.loading);
  const signIn = useAuthStore((state) => state.signIn);
  const location = useLocation();
  useEffect(() => {
    // readRememberedProfile() parses JSON, so every call returns a new object.
    // Compare the fields instead of the reference: a per-second identity change
    // re-rendered the whole form for nothing.
    const update = () => setQuickProfile((previous) => {
      const next = readRememberedProfile();
      if (!next || !previous) return next === previous ? previous : next;
      return next.id === previous.id && next.name === previous.name &&
        next.avatar === previous.avatar && next.expiresAt === previous.expiresAt
        ? previous
        : next;
    });
    const timer = window.setInterval(update, 5000);
    window.addEventListener("storage", update);
    return () => { window.clearInterval(timer); window.removeEventListener("storage", update); };
  }, []);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setTimeout(() => setCountdown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  const switchingAccount = new URLSearchParams(location.search).get("switchAccount") === "1";
  if (user && !quickProfile && !switchingAccount) return <ExternalRedirect to={useAuthStore.getState().needBindMobile ? "/bind-mobile" : "/console"} />;
  const redirect = new URLSearchParams(location.search).get("redirect");
  const safeRedirect = redirect && !redirect.startsWith("//") &&
    (["/cart", "/order/confirm", "/bind-mobile", "/console"].includes(redirect) || redirect.startsWith("/console/")) ? redirect : null;

  const submitCredentials = async () => {
    if (loading) return;
    if (!account.trim() || !password) { setError("请输入账号和密码"); return; }
    setError("");
    try {
      await signIn(account.trim(), password, rememberMe, await human.prepare());
      try {
        if (rememberMe) localStorage.setItem(rememberedAccountKey, account.trim());
        else localStorage.removeItem(rememberedAccountKey);
      } catch { /* Storage availability must not prevent sign-in. */ }
      window.location.replace(useAuthStore.getState().needBindMobile ? "/bind-mobile" : safeRedirect ?? "/console");
    } catch (nextError) { setError(getApiMessage(nextError)); await human.reset(); }
  };
  const sendCode = async () => {
    if (sendingCode || countdown > 0) return;
    if (!/^1[3-9]\d{9}$/.test(mobile.trim())) { setError("请输入正确的中国大陆手机号"); return; }
    setError(""); setSendingCode(true);
    try {
      const result = await sendLoginSMS({ countryCode: "+86", mobile: mobile.trim() });
      setCountdown(Math.max(60, Math.min(result.expiresIn || 60, 300)));
    } catch (nextError) { setError(getApiMessage(nextError)); }
    finally { setSendingCode(false); }
  };

  const submitSMS = async () => {
    if (smsLoading || loading) return;
    if (!/^1[3-9]\d{9}$/.test(mobile.trim())) { setError("请输入正确的中国大陆手机号"); return; }
    if (!smsCode.trim()) { setError("请输入手机验证码"); return; }
    setError(""); setSmsLoading(true);
    try {
      const payload = await loginWithSMS({ mobile: mobile.trim(), code: smsCode.trim(), rememberMe, captchaGrant: await human.prepare() });
      useAuthStore.getState().setSession(payload.user, payload.needBindMobile);
      try { if (rememberMe) localStorage.setItem(rememberedAccountKey, mobile.trim()); } catch { /* Storage is optional. */ }
      window.location.replace(payload.needBindMobile ? "/bind-mobile" : safeRedirect ?? "/console");
    } catch (nextError) { setError(getApiMessage(nextError)); await human.reset(); }
    finally { setSmsLoading(false); }
  };

  const quickLogin = async () => {
    if (quickLoading) return;
    setQuickLoading(true); setError("");
    try {
      await renewUserSession();
      const payload = await getSession();
      useAuthStore.getState().setSession(payload.user, payload.needBindMobile);
      window.location.replace(payload.needBindMobile ? "/bind-mobile" : safeRedirect ?? "/console");
    } catch (next) { setQuickProfile(readRememberedProfile()); setError(getApiMessage(next)); }
    finally { setQuickLoading(false); }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (mode === "sms") void submitSMS();
    else void submitCredentials();
  };

  return (
    <AuthPageShell title="欢迎回来" description="请登录你的账户">
      {quickProfile ? <div className="grid gap-2">
        <Button type="button" variant="secondary" className="h-auto w-full min-w-0 justify-start gap-3 p-5" loading={quickLoading} onClick={() => void quickLogin()} aria-label={`以 ${quickProfile.name} 登录`}>
          {quickProfile.avatar?.startsWith("https://") ? <img src={quickProfile.avatar} className="size-10 object-cover" alt="" referrerPolicy="no-referrer" /> : <UserCircleIcon className="size-10" />}
          <span className="truncate">{quickProfile.name}</span>
        </Button>
        <Link className="text-right text-base text-kumo-default hover:underline" to="/login?switchAccount=1" onClick={() => { setAccount(""); setPassword(""); }}>切换账号</Link>
      </div> : null}
      <form className="grid gap-5" onSubmit={submit}>
        <Radio.Group legend="登录方式" orientation="horizontal" appearance="segmented" value={mode} onValueChange={(value) => { setMode(value === "sms" ? "sms" : "password"); setError(""); }}>
          <Radio.Item value="password" label="密码登录" />
          <Radio.Item value="sms" label="验证码登录" />
        </Radio.Group>
        {mode === "password" ? <>
          <Input label="Email" value={account} onChange={(event) => setAccount(event.target.value)} autoComplete="username" placeholder="邮箱、账号或手机号" required autoFocus />
          <div className="grid gap-2">
            <div className="flex items-center justify-between gap-3 text-base">
              <label htmlFor="login-password">密码</label>
              <Link className="text-kumo-default hover:underline" to="/reset-password">忘记密码？</Link>
            </div>
            <Input id="login-password" aria-label="密码" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
          </div>
        </> : <>
          <Input label="手机号" value={mobile} onChange={(event) => setMobile(event.target.value)} inputMode="numeric" maxLength={11} autoComplete="tel" placeholder="中国大陆手机号" required autoFocus />
          <div className="grid gap-2">
            <label htmlFor="login-sms-code">验证码</label>
            <div className="flex items-center gap-3">
              <Input id="login-sms-code" aria-label="验证码" value={smsCode} onChange={(event) => setSmsCode(event.target.value)} inputMode="numeric" maxLength={6} autoComplete="one-time-code" required />
              <Button type="button" variant="secondary" className="min-h-9 shrink-0 whitespace-nowrap px-4" loading={sendingCode} disabled={countdown > 0} onClick={() => void sendCode()}>
                {countdown > 0 ? `${countdown} 秒后重发` : "获取验证码"}
              </Button>
            </div>
            <p className="text-base text-kumo-subtle">未注册的手机号不会自动创建账号，请先注册。</p>
          </div>
        </>}
        <Checkbox label={<span title="保持登录 30 天，活跃访问时自动续期">记住我</span>} checked={rememberMe} onCheckedChange={(checked) => {
          setRememberMe(checked === true);
          if (checked !== true) { try { localStorage.removeItem(rememberedAccountKey); } catch { /* Storage is optional. */ } }
        }} />
        {error && <Banner variant="error" title="登录失败" description={error} />}
        {human.element}
        <div className="grid gap-2">
          <Button type="submit" variant="secondary" size="lg" className={authSubmitClassName} loading={mode === "sms" ? smsLoading : loading}>登录 <ArrowRightIcon /></Button>
          <TermsAgreement />
        </div>
      </form>
      <div className="text-center text-base text-kumo-subtle">新用户？ <Link className="text-kumo-default hover:underline" to="/register">注册</Link></div>
      <SocialLoginOptions rememberMe={rememberMe} />
      {new URLSearchParams(location.search).has("socialError") && <Banner variant="error" title="社交登录未完成" description="授权已取消、过期或账号无法使用，请重新发起登录。" />}
    </AuthPageShell>
  );
}
