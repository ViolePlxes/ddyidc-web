import type {ReactNode} from 'react';
import { SiteFooterFrame } from "../../../shared/components/marketing/SiteFooterFrame";
import {SiteHeader} from '../../../shared/components/marketing';

export function PortalShell({children,homeHref='/',mainClassName='flex-1',showFooter=true,lightOnly=false}:{children:ReactNode;loginHref?:string;consoleHref?:string;legalOrigin?:string;homeHref?:string;extraLinks?:{label:string;href:string}[];mainClassName?:string;containerClassName?:string;showFooter?:boolean;lightOnly?:boolean}) {

 return <div data-mode={lightOnly?'light':undefined} className="flex min-h-svh flex-col bg-kumo-base text-base text-kumo-default"><SiteHeader homeHref={homeHref}/><main className={`pt-16 ${mainClassName}`}>{children}</main>{showFooter&&<SiteFooterFrame/>}</div>;
}
