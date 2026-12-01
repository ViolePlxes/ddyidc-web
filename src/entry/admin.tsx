import { AdminApp } from "../apps/admin/AdminApp";
import { initTheme } from "../shared/hooks/useTheme";
import { createEntry } from "./createEntry";

initTheme();
const lifecycle = createEntry(AdminApp);
export const { bootstrap, mount, unmount } = lifecycle;
lifecycle.standalone();
