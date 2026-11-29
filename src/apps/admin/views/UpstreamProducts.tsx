import {ScopedTable as Table} from '../../../shared/components/ScopedTable';
import { isAxiosError } from "axios";
import { connectWithConfirmation } from "../../../shared/utils/upstreamConnect";
import { useAdminAuthStore } from "../../../shared/stores/staffAuth";
import { useEffect, useMemo, useState } from "react";
import { Banner, Button, Input, LayerCard, Select, Switch} from "@cloudflare/kumo";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { upstreamProductsApi } from "../../../shared/api/upstreamProducts";
import { adminProductsApi } from "../../../shared/api/adminProducts";
import { getApiMessage } from "../../../shared/api/request";
import { PageHeader } from "../../../shared/components/PageHeader";
import { PageState } from "../../../shared/components/PageState";
import { UpstreamCatalogComparison, type ComparisonProduct } from "./UpstreamCatalogComparison";
import { Dialog } from "../../../shared/components/Dialog";

export function UpstreamProducts() {
 const adminId=useAdminAuthStore(state=>state.user?.id);
 const qc=useQueryClient();const [supplierId,setSupplierId]=useState("");const [notice,setNotice]=useState("");const [guardBusy,setGuardBusy]=useState(false);const [showMetrics,setShowMetrics]=useState(false);
 const suppliers=useQuery({queryKey:["admin","upstream-suppliers"],queryFn:upstreamProductsApi.suppliers});
 useEffect(()=>{if(!supplierId&&suppliers.data?.length)setSupplierId(suppliers.data.find(x=>x.status===1)?.id??suppliers.data[0]!.id)},[supplierId,suppliers.data]);
 const catalog=useQuery({queryKey:["admin","upstream-comparison-catalog",supplierId],queryFn:()=>upstreamProductsApi.comparisonCatalog(supplierId),enabled:Boolean(supplierId),staleTime:60_000,retry:false,refetchOnWindowFocus:false});
 const mappings=useQuery({queryKey:["admin","upstream-all-mappings"],queryFn:()=>upstreamProductsApi.allMappings(""),refetchOnWindowFocus:false});
 const local=useQuery({queryKey:["admin","products","comparison"],queryFn:()=>adminProductsApi.list(),refetchOnWindowFocus:false});
 const groups=useQuery({queryKey:["admin","upstream-local-groups"],queryFn:upstreamProductsApi.groups});
 const traffic=useQuery({queryKey:["admin","upstream-request-metrics"],queryFn:upstreamProductsApi.metrics,enabled:showMetrics,refetchInterval:showMetrics?5000:false});
 const guard=useQuery({queryKey:["admin","upstream-loss-guard"],queryFn:upstreamProductsApi.lossGuard});
 const matching=(mappings.data??[]).filter(x=>x.supplierId===supplierId);
 const supplier=suppliers.data?.find(x=>x.id===supplierId);
 const packagesSupported=Boolean(supplier?.packages);
 const [connectAs,setConnectAs]=useState<"line"|"package">("line");
 // 取消对接、同步、改名、隐藏都先用 localId/supplierId/upstreamId 回查唯一映射，
 // 所以上游侧的行也必须带上这三个字段，否则 findLink 恒为 0 条并误报"商品关联已变化"。
 const upstreamRows:ComparisonProduct[]=(catalog.data?.items??[]).map(p=>{
  const m=matching.find(x=>String(x.upstreamProductId)===String(p.upstreamProductId)&&x.mode==="sync"&&x.productId!=="0"&&x.productId);
  const counterpart=m?local.data?.items.find(x=>x.id===m.productId):undefined;
  return {id:p.upstreamProductId,name:p.name,groupId:p.groupId,price:m?.cost??null,mapped:Boolean(m),counterpartName:counterpart?.name,
   localId:m?.productId,supplierId:m?.supplierId,upstreamId:m?String(m.upstreamProductId):undefined,deletable:m?.deletable??false,hidden:counterpart?.hidden};
 });
 const localRows=useMemo<ComparisonProduct[]>(()=> (local.data?.items??[]).map(p=>{const links=(mappings.data??[]).filter(x=>x.productId===p.id);const m=links.length===1?links[0]:undefined;return {id:p.id,localId:p.id,groupId:p.groupId,name:p.name,price:p.price,mapped:Boolean(m),supplierId:m?.supplierId,upstreamId:m?.upstreamProductId,counterpartName:m?.name,deletable:m?.deletable??false,hidden:p.hidden}}),[local.data,mappings.data]);
 const unknown=upstreamRows.filter(p=>!(catalog.data?.categories??[]).some(c=>c.id===p.groupId)).length;
 const refresh=async()=>{const results=await Promise.all([mappings.refetch(),local.refetch(),groups.refetch()]);if(results.some(x=>x.isError))setNotice("操作已完成，但部分列表刷新失败，请手动刷新后核对。");await qc.invalidateQueries({queryKey:["products"]})};
 const findLink=async(p:ComparisonProduct)=>{
  const key=(value:unknown)=>String(value??"").trim();
  const all=await upstreamProductsApi.allMappings("");
  const links=all.filter(x=>key(x.productId)===key(p.localId)&&key(x.supplierId)===key(p.supplierId)&&key(x.upstreamProductId)===key(p.upstreamId));
  if(links.length===1)return links[0]!;
  throw new Error(links.length===0?"该商品当前没有唯一的对接记录（可能已被取消），请刷新后核对":"该商品存在多条重复对接记录，请刷新后联系管理员清理");
 };
 const connect=async(p:ComparisonProduct,groupId:string)=>{
  setNotice("");if(!adminId)throw new Error("管理员会话未就绪，请刷新后重试");
  const source=catalog.data?.items.find(x=>x.upstreamProductId===p.id);if(!source)throw new Error("上游目录已变化，请刷新后重试");
  // Package mode publishes one local product per supplier package under a group named
  // after the line, so the whole line arrives as a second-level category.
  if(connectAs==="package"){
   try{
    const result=await upstreamProductsApi.connect(supplierId,[source],groupId,"package");
    await refresh();
    setNotice(`已按套餐对接：共生成 ${result.count} 个商品，规格即上游套餐。`);
    return;
   }catch(error){await refresh();throw error;}
  }
  try {
   const result=await connectWithConfirmation({key:`ddyidc-upstream-connect:${adminId}:${supplierId}:${p.id}`,supplierId,upstreamProductId:p.id,storage:window.localStorage,
    list:()=>upstreamProductsApi.allMappings(supplierId),
    create:()=>upstreamProductsApi.create({supplierId,upstreamProductId:Number(p.id),name:source.name,description:source.description,productGroupId:groupId,profitType:2,profitValue:0,renewProfitType:2,renewProfitValue:0,upgradeProfitType:2,upgradeProfitValue:0,priceBasis:"upstream",mode:"sync",autoSetup:true}),
    uncertain:error=>isAxiosError(error)&&(!error.response||error.response.status>=500||error.response.status===408),
    onReconciling:()=>setNotice("请求响应未确认，正在查询对接结果，请稍候…")});
   await refresh();if(result.recovered)setNotice("已核对：商品已对接成功，未重复提交。");else if(result.existing)setNotice("该商品已经对接，已刷新现有映射。");
  } catch(error) {setNotice("");await refresh();throw error;}
 };
 const disconnect=async(p:ComparisonProduct)=>{setNotice("");const m=await findLink(p);if(!m.deletable){await refresh();throw new Error("该商品存在订单或机器关联，禁止删除，请改为隐藏")};try{await upstreamProductsApi.remove([m.id])}catch(e){await refresh();throw e};await refresh()};
 const sync=async(p:ComparisonProduct)=>{setNotice("");const m=await findLink(p);const result=await upstreamProductsApi.sync(m.id);await refresh();setNotice(`同步完成：价格变更 ${result.summary.price}，库存变更 ${result.summary.stock}，规格变更 ${result.summary.specification}。`)};
 const hide=async(p:ComparisonProduct)=>{setNotice("");const m=await findLink(p);await upstreamProductsApi.hidden(m.id,true);await refresh()};
 const [renaming,setRenaming]=useState<{id:string;name:string;description:string}|null>(null);
 const [renameBusy,setRenameBusy]=useState(false);
 const openRename=async(p:ComparisonProduct)=>{setNotice("");try{const m=await findLink(p);setRenaming({id:m.id,name:m.name,description:m.description??""})}catch(e){setNotice(getApiMessage(e))}};
 const submitRename=async()=>{
  if(!renaming)return;
  const m=(mappings.data??[]).find(x=>x.id===renaming.id);
  if(!m){setNotice("映射已变化，请刷新后重试");return}
  const name=renaming.name.trim();
  if(!name){setNotice("商品名称不能为空");return}
  setRenameBusy(true);
  try{
   await upstreamProductsApi.update(m.id,{supplierId:m.supplierId,upstreamProductId:Number(m.upstreamProductId),name,description:renaming.description,productGroupId:m.productGroupId,profitType:m.profitType,profitValue:m.profitValue,renewProfitType:m.renewProfitType,renewProfitValue:m.renewProfitValue,upgradeProfitType:m.upgradeProfitType,upgradeProfitValue:m.upgradeProfitValue,priceBasis:m.priceBasis,mode:m.mode,autoSetup:m.autoSetup});
   setRenaming(null);await refresh();setNotice("已保存：商品名称与描述已更新，价格与配置不变。");
  }catch(e){setNotice(getApiMessage(e))}
  finally{setRenameBusy(false)}
 };
 const fatal=[suppliers,catalog,mappings,local,groups].find(q=>q.error&&!q.data)?.error;
 return <>
  <PageHeader title="供应商映射" description="左侧查看上游完整商品目录，右侧对比全部本地商品。拖入右侧二级分类可直接对接。" actions={<Button variant="secondary" loading={catalog.isFetching||mappings.isFetching||local.isFetching} onClick={()=>{void Promise.all([catalog.refetch(),refresh()])}}>刷新目录</Button>}/>
  <LayerCard className="mb-4 flex flex-wrap items-end justify-between gap-4 px-4 py-3"><Select label="供应商" value={supplierId} onValueChange={v=>{setSupplierId(v??"");setNotice("")}} items={Object.fromEntries((suppliers.data??[]).map(x=>[x.id,`${x.name}（${x.type}）`]))}/>{packagesSupported&&<Select label="对接方式" value={connectAs} onValueChange={v=>setConnectAs(v==="package"?"package":"line")} items={{line:"按线路（一个商品 + 多个规格）",package:"按套餐（每个套餐一个商品）"}}/>}<Switch label="亏本交易拦截" checked={guard.data?.enabled??false} disabled={guardBusy||!guard.data} onCheckedChange={v=>{setGuardBusy(true);void upstreamProductsApi.setLossGuard(v).then(()=>guard.refetch()).catch(e=>setNotice(getApiMessage(e))).finally(()=>setGuardBusy(false))}}/></LayerCard>
  {notice&&<div className="mb-4"><Banner title="操作提示" description={notice}/></div>}
  {(catalog.data?.warning||unknown>0)&&<div className="mb-4"><Banner variant="alert" title="部分上游分类信息未返回" description={catalog.data?.warning||`${unknown} 个商品未返回可识别分类层级，仍完整保留在未分组中。`}/></div>}
  <PageState loading={suppliers.isLoading||catalog.isLoading||mappings.isLoading||local.isLoading||groups.isLoading} error={fatal?getApiMessage(fatal):null} empty={!suppliers.isLoading&&!suppliers.data?.length} emptyTitle="请先添加供应商">
   {supplierId&&<UpstreamCatalogComparison key={supplierId} upstreamCategories={catalog.data?.categories??[]} upstreamProducts={upstreamRows} localCategories={groups.data??[]} localProducts={localRows} onConnect={connect} onDisconnect={disconnect} onHide={hide} onSync={sync} onRename={openRename}/>}
  </PageState>
  <div className="mt-4"><Button variant="secondary" onClick={()=>setShowMetrics(v=>!v)}>{showMetrics?"收起访问统计":"访问统计"}</Button></div>
  {showMetrics&&<LayerCard className="mt-3 overflow-auto px-4 py-3"><h2 className="mb-3 font-semibold">上游访问频率</h2>{traffic.error&&<Banner variant="error" title="统计读取失败" description={getApiMessage(traffic.error)}/>}<Table tableId="apps/admin/views/UpstreamProducts.tsx:1"><Table.Header><Table.Row><Table.Head>供应商</Table.Head><Table.Head>最近1分钟</Table.Head><Table.Head>最近5分钟</Table.Head><Table.Head>最近15分钟</Table.Head><Table.Head>平均间隔（秒）</Table.Head></Table.Row></Table.Header><Table.Body>{(traffic.data?.items??[]).map(x=><Table.Row key={x.supplierId}><Table.Cell>{x.name}</Table.Cell><Table.Cell>{x.oneMinute}</Table.Cell><Table.Cell>{x.fiveMinutes}</Table.Cell><Table.Cell>{x.fifteenMinutes}</Table.Cell><Table.Cell>{x.averageInterval?.toFixed(2)??"—"}</Table.Cell></Table.Row>)}</Table.Body></Table></LayerCard>}
  <Dialog.Root open={Boolean(renaming)} onOpenChange={open=>{if(!open&&!renameBusy)setRenaming(null)}}>
   <Dialog size="base" className="grid gap-4 p-8">
    <div><Dialog.Title>修改商品名称</Dialog.Title><Dialog.Description>只改本地展示的名称与描述，供应商编号、价格与配置保持不变。</Dialog.Description></div>
    <Input label="商品名称" value={renaming?.name??""} maxLength={200} onChange={event=>setRenaming(current=>current?{...current,name:event.target.value}:current)}/>
    <Input label="商品描述" value={renaming?.description??""} maxLength={2000} onChange={event=>setRenaming(current=>current?{...current,description:event.target.value}:current)}/>
    <div className="flex justify-end gap-2"><Button variant="secondary" disabled={renameBusy} onClick={()=>setRenaming(null)}>取消</Button><Button loading={renameBusy} disabled={!renaming?.name.trim()} onClick={()=>{void submitRename()}}>保存</Button></div>
   </Dialog>
  </Dialog.Root>

 </>;
}
