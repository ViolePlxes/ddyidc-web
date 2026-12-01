import { SalesApp } from "../apps/sales/SalesApp";
import { initTheme } from "../shared/hooks/useTheme";
import { createEntry } from "./createEntry";

initTheme();
const lifecycle = createEntry(SalesApp);
export const { bootstrap, mount, unmount } = lifecycle;
lifecycle.standalone();
