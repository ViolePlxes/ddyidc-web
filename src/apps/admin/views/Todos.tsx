function upstreamOrderStateLabel(state?: string) {
  switch (state) {
    case "pending": return "待上游返回单号";
    case "not_submitted": return "未提交上游";
    case "unknown": return "上游结果未知";
    case "unmatched": return "上游单号未匹配";
    default: return "未获取";
  }
}
import {ScopedTable as Table} from '../../../shared/components/ScopedTable';
import { AdminTableCopyText } from "../../../shared/components/AdminTableCopyText";
import { TodoExpiryNotificationStatus } from "./TodoExpiryNotificationStatus";
import { Pagination } from "../../../shared/components/Pagination";
import { TodoRenewalAmount } from "./TodoRenewalAmount";
import { adminBase } from "../../../shared/utils/adminEntry";
import { Badge } from "../../../shared/components/Badge";
import { TodoCountBadge } from "../../../shared/components/TodoCountBadge";
import { useAdminTodos } from "../../../shared/hooks/useAdminTodos";
import { MachineStatusBadge } from "../../../shared/components/MachineStatusBadge";
import { Dialog } from "../../../shared/components/Dialog";
import { DateRangeField } from "../../../shared/components/DateField";
import { Button, InlineCopyText, Empty, Input, LayerCard, Link as KumoLink,  Select, Text } from "@cloudflare/kumo";
import { ListChecksIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type ComponentProps } from "react";
import { Link as RouterLink, useParams, useSearchParams } from "react-router-dom";
import { getTodoEntry, getTodoItems, type TodoEntry } from "../../../shared/api/adminTodos";
import { getApiMessage } from "../../../shared/api/request";
import { PageHeader } from "../../../shared/components/PageHeader";
import { PageState } from "../../../shared/components/PageState";
import { TodoMarketWithdrawal } from "./TodoMarketWithdrawal";
import { TodoWithdrawalReview } from "./TodoWithdrawalReview";
import { TodoSettings } from "./TodoSettings";
import { TodoOfflineReview } from "./TodoOfflineReview";
import { TodoInviteReview } from "./TodoInviteReview";
import { TodoCertificationActions } from "./TodoCertificationActions";
import { TodoProductProblems } from "./TodoProductProblems";
import { TodoExpiryReminder } from "./TodoExpiryReminder";
import { TodoAuditHistory } from "./TodoAuditHistory";
import { TodoRefundApplication } from "./TodoRefundApplication";
import { PendingRefundActions } from "./TodoRefundApplication";
import { TodoRefundReview } from "./TodoRefundReview";
import { DefinitionList } from "../../../shared/components/DataTable";
import { useManualProductActions } from "./TodoManualProductActions";
import { adminTicketApi } from "../../../shared/api/tickets";

function Link({ children, ...props }: ComponentProps<typeof RouterLink>) {
  return <KumoLink variant="current" className="text-kumo-default" render={<RouterLink {...props} />}>{children}</KumoLink>;
}

function safeBillingUrl(value?: string) { try { const url=new URL(value??""); return ["https:","http:"].includes(url.protocol)&&!url.username&&!url.password ? url.href : undefined; } catch { return undefined; } }
const sources: Record<string, string> = { order:"待交付订单商品", application:"产品退款申请", ticket: "工单", certification: "实名认证", invite: "注册优惠码", marketplace: "交易市场", payment: "支付收款", offline: "线下转账", balance: "账户余额", instance: "产品" };
const states: Record<string, string> = { upstream_refund_waiting:"等待上游退款审核", refund_submission_pending:"退款提交待核查", upstream_refund_rejected:"上游拒绝或取消", application_pending:"退款申请待审核",approved_refund:"审核通过，处理中", normal:"正常", pending: "待审核", approved: "待汇款", processing: "处理中", unknown: "待核查", review: "待核查", refund_pending: "待审核退款", failed: "处理失败", refunded:"已退款", paid:"已汇款", rejected:"已拒绝", complete:"已完成", completed:"已完成" };
// The manual-product queue mixes several triggers; the badge says which one opened the row so a
// running machine with a stuck upgrade is not mistaken for a failed delivery.
function manualKindLabel(kind?: string) {
  switch (kind) {
    case "upgrade": return "升级待核实";
    case "renewal": return "续费待核实";
    case "delivery": return "开通异常";
    case "order": return "下单异常";
    case "event": return "操作异常";
    default: return "待核查";
  }
}
function manualKindBadge(kind?: string): "warning" | "error" | "neutral" | "info" {
  switch (kind) {
    case "upgrade":
    case "renewal": return "warning";
    case "renewal_cancelled": return "warning";
    case "delivery":
    case "order":
    case "event": return "error";
    default: return "neutral";
  }
}

const kinds = ["tickets", "refunds", "certifications", "withdrawals", "recommendations", "provisioning", "offline-transfers", "manual-products", "expiring"];
function status(kind: string, value: string, automaticCertification = false) {
  if (kind === "certifications" && value === "1" && automaticCertification) return "自动认证中";
  if (kind === "recommendations") return ({"0":"待审核","1":"已启用","2":"已禁用","3":"已驳回"} as Record<string,string>)[value]??"未知状态，请核对";
  if (kind === "certifications") return ({"0":"未提交","1":"待人工审核","2":"已通过","3":"已拒绝"} as Record<string,string>)[value]??"未知状态，请核对";
  if (kind === "provisioning" || kind === "expiring") return ({ "1": "待开通", "2": "开通中", "3": "运行中", "4": "已停机", "5":"异常", "6":"已删除" } as Record<string, string>)[value] ?? value;
  if (kind === "tickets") return "未完结";
  return states[value] ?? value;
}
function waiting(value: string, sampledAt: string) { const minutes = Math.max(0, Math.floor((Date.parse(sampledAt) - Date.parse(value)) / 60_000)); if (!Number.isFinite(minutes)) return "—"; return minutes < 60 ? `${minutes} 分钟` : minutes < 1440 ? `${Math.floor(minutes / 60)} 小时` : `${Math.floor(minutes / 1440)} 天`; }
function expiryRemaining(value: string | null | undefined, now: number) {
  const expires=Date.parse(value??"");
  if (!Number.isFinite(expires)) return "暂无到期时间";
  if (expires<=now) return "已到期";
  const minutes=Math.ceil((expires-now)/60_000);
  return [[Math.floor(minutes/1440),"天"],[Math.floor(minutes%1440/60),"时"],[minutes%60,"分"]].filter(([amount])=>Number(amount)>0).map(([amount,unit])=>`${amount}${unit}`).join("")+"到期";
}
function date(value: string) { return value ? new Date(value).toLocaleString("zh-CN",{timeZone:"Asia/Shanghai"}) : "—"; }
// 后台即将到期列表直接展示接口返回的到期时间本身，不再用当前时刻倒推剩余时长。
function expiryDate(value: string | null | undefined) {
  if (!value) return "暂无到期时间";
  const matched=/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/.exec(value);
  return matched ? `${matched[1]} ${matched[2]}` : "—";
}
export function AdminTodos() {
  const [expiryNow,setExpiryNow]=useState(()=>Date.now());
  useEffect(()=>{const timer=window.setInterval(()=>setExpiryNow(Date.now()),30_000);return ()=>window.clearInterval(timer);},[]);
  const { kind } = useParams();
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState<TodoEntry | undefined>(()=>({id:params.get("record")??"",source:params.get("source")??"",customerId:"",customerName:"",title:"",number:"",status:"",amount:"",orderId:"",instanceId:"",createdAt:"",updatedAt:"",href:""}));
  useEffect(()=>{const id=params.get("record");const source=params.get("source");setSelected(id&&source?{id,source,customerId:"",customerName:"",title:"",number:"",status:"",amount:"",orderId:"",instanceId:"",createdAt:"",updatedAt:"",href:""}:undefined);},[kind,params.get("record")]);
  const page = Math.max(1, Number(params.get("page")) || 1);
  const pageSize = [20, 50, 100].includes(Number(params.get("pageSize"))) ? Number(params.get("pageSize")) : 20;
  const query = useAdminTodos();
  const valid = Boolean(kind && kinds.includes(kind));
  const ticketStatuses=useQuery({queryKey:["admin","tickets","statuses"],queryFn:adminTicketApi.statuses,enabled:kind==="tickets"});
  const history=kind!=="manual-products"&&params.get("view")==="history"; const historical=kind!=="manual-products"&&kinds.includes(kind??"");
  const sourceOptions=Object.fromEntries(Object.entries(sources).filter(([source])=>kind==="refunds"?["payment","marketplace","application"].includes(source):kind==="withdrawals"?["balance","marketplace"].includes(source):kind==="tickets"?source==="ticket":kind==="certifications"?source==="certification":kind==="recommendations"?source==="invite":kind==="offline-transfers"?source==="offline":kind==="manual-products"?["instance","order"].includes(source):source==="instance"));
  const statusOptions:Record<string,string>=kind==="tickets"?Object.fromEntries((ticketStatuses.data??[]).map(s=>[s.id,s.name])):kind==="certifications"?{"0":"未提交","1":history?"待确认（含自动认证）":"待人工审核","2":"已通过","3":"已拒绝"}:kind==="recommendations"?{"0":"待审核","1":"已启用","2":"已禁用","3":"已驳回"}:kind==="provisioning"||kind==="expiring"?{"1":"待开通","2":"开通中","3":"运行中","4":"已停机","5":"异常","6":"已删除"}:kind==="manual-products"?{review:"待核查",normal:"正常"}:{...states,paid:"已汇款",rejected:"已拒绝",refunded:"已退款"};
  const filters = { view: history?"history":"pending", page, pageSize,minAmount:params.get("minAmount")??"",maxAmount:params.get("maxAmount")??"",channel:params.get("channel")??"", keyword: params.get("keyword") ?? "", customerId: params.get("customerId") ?? "", status: params.get("status") ?? "", source: params.get("source") ?? "",createdFrom:params.get("createdFrom")??"",createdTo:params.get("createdTo")??"" };
  const items = useQuery({ queryKey: ["admin-todo-items", kind, filters], queryFn: () => getTodoItems(kind!, filters), enabled: valid, refetchInterval: selected?.id ? false : 30_000, retry: false });
  const detail = useQuery({ queryKey: ["admin-todo-entry", kind, selected?.source, selected?.id,selected?.updatedAt,filters.view], queryFn: () => getTodoEntry(kind!, selected!.id, selected!.source,filters.view), enabled: Boolean(selected?.id && valid && kind!=="manual-products"), retry: false });
  const item = query.data?.items.find(row => row.key === kind);
  const patch = (key: string, value: string) => { const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key); if (key !== "page") next.delete("page"); setParams(next, { replace: true }); };
  const manual=useManualProductActions(items.data?.items??[],kind==="manual-products"&&!history,`${kind}:${params}`);
  const row = detail.isFetching ? undefined : detail.data;
  return <div className="grid min-w-0 grid-cols-1 gap-4">
    <PageHeader title={item?.name ?? "待办事项"} description={kind==="manual-products"?"完成后直接标记清除待办；重新获取与待办目标完整符合时显示正常。数量每30秒更新。":kind==="expiring"?"展示未来三天（72小时）内到期的有效产品。数量每30秒更新。":"查看真实待办，使用操作按钮处理。数量每30秒更新。"} actions={<Button variant="secondary" loading={query.isFetching || items.isFetching} onClick={() => { void query.refetch(); if (valid) void items.refetch(); }}>刷新</Button>} />
    {!kind ? <PageState loading={query.isLoading} error={query.error ? getApiMessage(query.error) : null}>
      <Text variant="secondary">总计 {query.data?.complete ? "" : "已知"}待办 {query.data?.total ?? "—"} 项。同一对象可能出现在不同分类。</Text>
      <div className="grid gap-4 md:grid-cols-3">{query.data?.items.map(entry => <LayerCard key={entry.key} className="grid gap-3 px-4 py-3"><Text variant="heading">{entry.name}</Text><TodoCountBadge count={entry.count}/>{entry.oldestAt ? <Text variant="secondary">最早等待 {date(entry.oldestAt)} · {waiting(entry.oldestAt, query.data.sampledAt)}</Text> : null}{entry.state==="config_required"?<Text variant="secondary">申请入口配置后可用，已有待办仍可核对</Text>:null}<Text variant="secondary">{entry.description}</Text><Link to={`${adminBase}/todos/${entry.key}`}><Button variant="secondary">查看待办</Button></Link></LayerCard>)}</div>
      <Text variant="secondary">更新于 {date(query.data?.sampledAt ?? "")}</Text><TodoSettings />
    </PageState> : !valid ? <Empty icon={<ListChecksIcon />} title="待办分类不存在" description="请从侧栏选择现有待办分类。" /> : <>
      <LayerCard className="flex flex-wrap items-end gap-3 px-4 py-3"><Input label="关键词" value={filters.keyword} maxLength={100} placeholder="编号、客户或事项" onChange={event => patch("keyword", event.target.value)} /><Input label="客户 ID" value={filters.customerId} onChange={event => patch("customerId", event.target.value)} /><Select label="来源" value={filters.source||"all"} items={{all:"全部来源",...sourceOptions}} onValueChange={v=>patch("source",v==="all"?"":v??"")} /><Select label="状态" value={filters.status||"all"} items={{all:"全部状态",...statusOptions}} onValueChange={v=>patch("status",v==="all"?"":v??"")} />{["refunds","withdrawals","offline-transfers"].includes(kind!)?<><Input label="金额下限（元）" inputMode="decimal" value={filters.minAmount} onChange={e=>patch("minAmount",e.target.value)}/><Input label="金额上限（元）" inputMode="decimal" value={filters.maxAmount} onChange={e=>patch("maxAmount",e.target.value)}/><Select label="支付或汇款渠道" value={filters.channel||"all"} items={kind==="withdrawals"?{all:"全部渠道",manual:"人工汇款"}:kind==="offline-transfers"?{all:"全部渠道",offline:"线下转账"}:{all:"全部渠道",alipay:"支付宝",wechat:"微信",offline:"线下转账"}} onValueChange={v=>patch("channel",v==="all"?"":v??"")}/></>:null}<DateRangeField label="创建日期范围" from={filters.createdFrom} to={filters.createdTo} onValueChange={(from,to)=>{const next=new URLSearchParams(params);for(const [key,value] of [["createdFrom",from],["createdTo",to]]){if(value)next.set(key!,value!);else next.delete(key!);}next.delete("page");setParams(next,{replace:true});}}/><Select label="每页条数" value={String(pageSize)} items={{"20":"20条","50":"50条","100":"100条"}} onValueChange={v=>patch("pageSize",v??"20")}/><Button variant="secondary" onClick={() => setParams({})}>清除筛选</Button>{historical?<Button variant="secondary" onClick={()=>patch("view",history?"pending":"history")}>{history?"查看待办":"查看全部历史"}</Button>:null}</LayerCard>
      {kind==="manual-products"?manual.toolbar:null}
      <PageState loading={items.isLoading} error={items.error ? getApiMessage(items.error) : null} empty={!items.isLoading && !items.error && !items.data?.items.length} emptyTitle={history?"暂无历史事项":"暂无待处理事项"}>
        <LayerCard className="min-w-0 max-w-full overflow-x-auto p-0"><Table tableId={`apps/admin/views/Todos.tsx:1:${kind ?? "index"}${history ? ":history" : ""}`} ><Table.Header><Table.Row>{["事项 / 编号",...(["manual-products","expiring"].includes(kind!)?["IP"]:kind==="refunds"?["机器标识","机器 IP","机器 ID"]:[]), "客户", "来源", "阶段", kind==="expiring"?"续费金额":kind==="refunds"&&!history?"可退款金额":"金额",...(kind==="manual-products"?["类型 / 变更单","目标规格","原因"]:[]), (kind==="expiring"?"创建时间 / 到期时间":kind==="manual-products"?"创建时间 / 到期时长":"创建时间 / 等待时长"),...(kind==="expiring"?["短信 / 邮件通知"]:[]),...(kind==="manual-products"?[]:["最近待办处理人"]), "操作"].map(label => <Table.Head key={label}>{kind==="manual-products"&&!history&&label==="事项 / 编号"?<div className="flex items-center gap-2">{manual.header}<span>{label}</span></div>:label}</Table.Head>)}</Table.Row></Table.Header><Table.Body>{items.data?.items.map(entry => <Table.Row key={`${entry.source}:${entry.id}`}><Table.Cell>{kind==="manual-products"?<div className="flex items-start gap-2">{!history?manual.checkbox(entry):null}<div className="grid min-w-0 gap-1"><AdminTableCopyText value={entry.number} label="事项编号"/>{entry.upstreamOrderId ? (safeBillingUrl(entry.upstreamBillingUrl) ? <KumoLink variant="current" className="text-kumo-default" href={safeBillingUrl(entry.upstreamBillingUrl)} target="_blank" rel="noopener noreferrer">#{entry.upstreamOrderId}</KumoLink> : <span>#{entry.upstreamOrderId}</span>) : <Text variant="secondary">{upstreamOrderStateLabel(entry.upstreamOrderState)}</Text>}</div></div>:<><AdminTableCopyText value={entry.title} label="事项标题"/>{kind==="expiring"&&entry.instanceId?<AdminTableCopyText value={entry.number} label="事项编号"><Link to={`${adminBase}/customers/${encodeURIComponent(entry.customerId)}/instances/${encodeURIComponent(entry.instanceId)}`}>{entry.number}</Link></AdminTableCopyText>:<AdminTableCopyText value={entry.number} label="事项编号"/>}</>}</Table.Cell>{["manual-products","expiring"].includes(kind!)?<Table.Cell>{entry.ipAddress ? <div className="flex items-center gap-1">{entry.instanceId ? <Link to={`${adminBase}/customers/${encodeURIComponent(entry.customerId)}/instances/${encodeURIComponent(entry.instanceId)}`}>{entry.ipAddress}</Link> : entry.ipAddress}<InlineCopyText className="w-fit leading-[normal]" value={entry.ipAddress} labels={{copyAction:"复制 IP",copied:"已复制"}}>{"复制"}</InlineCopyText></div> : (entry.instanceId ? "未获取" : "未关联产品")}</Table.Cell>:null}{kind==="refunds"?<><Table.Cell>{entry.machines?.length?entry.machines.map(machine=><p key={machine.id}>{machine.hostname?<AdminTableCopyText value={machine.hostname} label="主机名"><Link to={`${adminBase}/customers/${encodeURIComponent(entry.customerId)}/instances/${encodeURIComponent(machine.id)}`} state={{todoReturn:`${adminBase}/todos/${kind}?${params}`}}>{machine.hostname}</Link></AdminTableCopyText>:"未获取"}</p>):"未获取"}</Table.Cell><Table.Cell>{entry.machines?.length?entry.machines.map(machine=><div className="flex items-center gap-1" key={machine.id}>{machine.ipAddress?<><Link  to={`${adminBase}/customers/${encodeURIComponent(entry.customerId)}/instances/${encodeURIComponent(machine.id)}`} state={{todoReturn:`${adminBase}/todos/${kind}?${params}`}}>{machine.ipAddress}</Link><InlineCopyText className="w-fit leading-[normal]" value={machine.ipAddress} labels={{copyAction:"复制 IP",copied:"已复制"}}>{"复制"}</InlineCopyText></>:"未获取"}</div>):"未获取"}</Table.Cell><Table.Cell>{entry.machines?.length?entry.machines.map(machine=><p key={machine.id}><AdminTableCopyText value={machine.id} label="实例 ID"><Link  to={`${adminBase}/customers/${encodeURIComponent(entry.customerId)}/instances/${encodeURIComponent(machine.id)}`} state={{todoReturn:`${adminBase}/todos/${kind}?${params}`}}>{machine.id}</Link></AdminTableCopyText></p>):"未获取"}</Table.Cell></>:null}<Table.Cell>{kind==="refunds"?(entry.customerRealName?<AdminTableCopyText value={entry.customerRealName} label="客户姓名"><Link  to={`${adminBase}/customers/${encodeURIComponent(entry.customerId)}/profile`}>{entry.customerRealName}</Link></AdminTableCopyText>:"未实名"):["manual-products","expiring"].includes(kind!)&&entry.customerId&&entry.customerId!=="0"?<AdminTableCopyText value={entry.customerId} label="用户 ID"><Link  to={`${adminBase}/customers/${encodeURIComponent(entry.customerId)}/profile`}><span className="flex flex-col items-start"><span>{entry.customerRealName || "未实名"}</span><span>{entry.customerId}</span></span></Link></AdminTableCopyText>:<>{["manual-products","expiring"].includes(kind!)?(entry.customerRealName||"未实名"):entry.customerName}<AdminTableCopyText value={entry.customerId} label="用户 ID"/></>}</Table.Cell><Table.Cell>{sources[entry.source] ?? entry.source}</Table.Cell><Table.Cell>{["provisioning","expiring","manual-products"].includes(kind!)?<MachineStatusBadge status={entry.status} label={status(kind!,entry.status,entry.automaticCertification)}/>:<Badge variant={kind==="certifications" ? ({"0":"neutral","1":"warning","2":"success","3":"error"} as const)[entry.status as "0"|"1"|"2"|"3"] ?? "neutral" : "neutral"}>{kind==="tickets"?(ticketStatuses.data?.find(s=>s.id===entry.status)?.name??"未知工单状态"):status(kind!, entry.status, entry.automaticCertification)}</Badge>}</Table.Cell><Table.Cell>{kind==="expiring"?<TodoRenewalAmount row={entry}/>:kind==="refunds"&&!history?(entry.refundableAmount!==undefined?`¥${entry.refundableAmount}`:"待核算"):entry.amount ? `¥${entry.amount}` : "—"}</Table.Cell>{kind==="manual-products"?<>
          <Table.Cell>
            <div className="grid gap-1">
              <Badge variant={manualKindBadge(entry.kind)}>{manualKindLabel(entry.kind)}</Badge>
              {entry.changeNo ? <span className="text-sm text-kumo-subtle">#{entry.changeNo}</span> : null}
            </div>
          </Table.Cell>
          <Table.Cell><span className="block w-40 max-w-40 truncate text-sm" title={entry.targetName || undefined}>{entry.targetName || "—"}</span></Table.Cell>
          <Table.Cell><span className="block w-56 max-w-56 break-all text-sm" title={entry.reason || undefined}>{entry.reason || "—"}</span></Table.Cell>
        </>:null}<Table.Cell>{date(entry.createdAt)}<div><Text variant="secondary">{kind==="expiring"?expiryDate(entry.expiresAt):kind==="manual-products"?expiryRemaining(entry.expiresAt,expiryNow): history ? "历史记录已归档" : `已等待 ${waiting(entry.createdAt, items.data?.sampledAt ?? "")}`}</Text></div></Table.Cell>{kind==="expiring"?<Table.Cell><TodoExpiryNotificationStatus row={entry}/></Table.Cell>:null}{kind!=="manual-products"?<Table.Cell>{entry.lastAdminId === "0" ? "系统任务" : entry.lastAdminId || "暂无本入口操作"}</Table.Cell>:null}<Table.Cell>{kind==="manual-products"?manual.actions(entry):<div className="flex flex-wrap gap-2">{kind !== "refunds" || history ? <Button variant="secondary" onClick={() => setSelected(entry)}>查看详情</Button> : entry.source !== "application" ? <Button variant="secondary" onClick={() => setSelected(entry)}>核查退款</Button> : null}{!history && kind === "certifications" && entry.source === "certification" && entry.status === "1" ? <TodoCertificationActions row={entry} /> : null}{!history && kind === "refunds" && entry.source === "application" && entry.actions?.includes("review_refund_application") ? <PendingRefundActions row={entry} onDone={() => setSelected(undefined)} /> : null}</div>}</Table.Cell></Table.Row>)}</Table.Body></Table></LayerCard>
      </PageState>
      {(items.data?.total ?? 0) > 0 ? <Pagination page={page} setPage={value => patch("page", String(value))} perPage={pageSize} totalCount={items.data?.total ?? 0} /> : null}<Text variant="secondary">共 {items.data?.total ?? "—"} 项 · 更新于 {date(items.data?.sampledAt ?? "")}{items.data?.cutoffAt?` · 到期范围截止 ${date(items.data.cutoffAt)}（北京时间）`:""}</Text>
    </>}
    <Dialog.Root open={Boolean(selected?.id)&&kind!=="manual-products"} onOpenChange={open => { if (!open) setSelected(undefined); }}><Dialog className="grid max-h-[85vh] gap-4 overflow-y-auto p-8"><Dialog.Title>待办详情</Dialog.Title><Dialog.Description>核对业务对象后进入对应业务页面处理，操作沿用业务权限与安全校验。</Dialog.Description><PageState loading={detail.isLoading} error={detail.error ? getApiMessage(detail.error) : null}>{row ? <DefinitionList rows={[{ label: "事项", value: row.title }, { label: "编号", value: row.number }, { label: "客户", value: `${row.customerName} · ${row.customerId}` }, { label: "来源 / 阶段", value: `${sources[row.source]} · ${status(kind ?? "", row.status, row.automaticCertification)}` }, { label: "金额", value: row.amount ? `¥${row.amount}` : "—" }, { label: "订单 ID", value: row.orderId || "—" }, { label: "实例 ID", value: row.instanceId || "—" }, { label: "创建时间", value: date(row.createdAt) },...(kind==="expiring"&&row.expiresAt?[{ label: "到期时间", value: expiryDate(row.expiresAt) }]:[]), { label: "更新时间", value: date(row.updatedAt) }]} /> : null}</PageState>{!history && row?.source === "marketplace" && row.actions?.includes("review_withdrawal") && kind === "withdrawals" ? <TodoMarketWithdrawal row={row} onDone={() => setSelected(undefined)} /> : null}{!history&&row&&row.actions?.includes("verify_manual_refund")&&kind==="refunds"&&row.source!=="application"?<TodoRefundReview row={row} onDone={()=>setSelected(undefined)}/>:null}{row?.source==="application"&&(history||row.actions?.includes("review_refund_application"))?<TodoRefundApplication row={row} readOnly={history} onDone={()=>setSelected(undefined)}/>:null}{row && kind?<TodoAuditHistory kind={kind} source={row.source} id={row.id}/>:null}{row?.source==="instance"&&kind==="expiring"?<TodoExpiryReminder id={row.id} history={history}/>:null}{row?.source==="order"&&kind==="manual-products"?<TodoProductProblems id={row.id} orderItem readOnly={history||!row.actions?.includes("inspect_product")}/>:null}{row?.source === "instance" && kind!=="expiring"?<TodoProductProblems id={row.id} readOnly={history||!row.actions?.includes("inspect_product")}/>:null}{!history && row?.source === "invite" && row.actions?.includes("review_invite") ? <TodoInviteReview row={row} onDone={() => setSelected(undefined)} /> : null}{!history && row?.source === "balance" && row.actions?.includes("review_withdrawal") ? <TodoWithdrawalReview id={row.id} onDone={() => setSelected(undefined)} /> : null}{!history && row?.source === "offline" && row.actions?.includes("review_offline") ? <TodoOfflineReview id={row.id} onDone={() => setSelected(undefined)} /> : null}<div className="flex justify-end gap-3"><Button variant="secondary" onClick={() => setSelected(undefined)}>关闭</Button>{row?.href && row.actions?.includes("open_business") ? <Link to={row.href} state={{ todoReturn: `${adminBase}/todos/${kind}?${params}` }}><Button>进入业务处理</Button></Link> : null}</div></Dialog></Dialog.Root>
  </div>;
}
