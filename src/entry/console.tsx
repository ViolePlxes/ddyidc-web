import { ConsoleApp } from "../apps/console/ConsoleApp";
import { initTheme } from "../shared/hooks/useTheme";
import { createEntry } from "./createEntry";

initTheme();
const lifecycle = createEntry(ConsoleApp, { dataRouter: true });
export const { bootstrap, mount, unmount } = lifecycle;
lifecycle.standalone();
