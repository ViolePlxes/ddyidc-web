import { useEffect, useState, type ReactNode } from "react";

/** 右侧大抽屉：Kumo 配色 + 进入/退出动画；始终挂载，只切换可见性。 */
export function SideDrawer({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const [hidden, setHidden] = useState(!open);
  const [entering, setEntering] = useState(open);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (open) {
      setHidden(false);
      setClosing(false);
      setEntering(true);
      const timer = setTimeout(() => setEntering(false), 420);
      return () => clearTimeout(timer);
    }
    if (hidden) return;
    setEntering(false);
    setClosing(true);
    const timer = setTimeout(() => { setHidden(true); setClosing(false); }, 300);
    return () => clearTimeout(timer);
  }, [open, hidden]);

  useEffect(() => {
    if (hidden) return;
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", escape);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", escape);
    };
  }, [hidden, onClose]);

  const motion = closing ? "ddy-drawer-out" : entering ? "ddy-drawer-in" : "";
  return (
    <div className={`fixed inset-0 z-50 ${hidden ? "invisible pointer-events-none" : ""}`} aria-hidden={hidden}>
      <button
        type="button"
        aria-label="关闭"
        onClick={onClose}
        className={`absolute inset-0 bg-black/25 ${closing ? "ddy-fade-out" : entering ? "ddy-fade-in" : ""}`}
      />
      <aside
        role="dialog"
        aria-modal="true"
        className={`absolute inset-y-0 right-0 flex w-full max-w-[820px] flex-col overflow-y-auto overscroll-contain bg-kumo-base shadow-lg ${motion}`}
      >
        {children}
      </aside>
    </div>
  );
}
