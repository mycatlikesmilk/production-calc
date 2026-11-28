(function(root){
const uiText=(message,values=[])=>globalThis.FactoryI18n?globalThis.FactoryI18n.t(message,values):message.replace(/\{(\d+)\}/g,(_,i)=>String(values[i]));

 const model=typeof module!=='undefined'?require('./model.js'):root.FactoryModel;
 const eps=1e-7,passive=n=>['preview','portal','script','splitter','collector','counter'].includes(n.kind);
 function node(n,c,off=false){
  if(off||n.disabled)return {color:'gray',label:uiText("Отключён")};
  if(c.errors?.[n.id])return {color:'red',label:uiText("Ошибка данных"),title:c.errors[n.id]};
  if(n.efficiency===0||n.baseEfficiency===0)return {color:'blue',label:uiText("Пауза")};
  if(n.fuelExpanded===true&&n.inputs.some(r=>r.fuelConsumer&&(c.inputs[r.id]?.energyRequired||0)-(c.inputs[r.id]?.energyReceived||0)>Math.max(eps,(c.inputs[r.id]?.energyRequired||0)*1e-8)))return {color:'fuel',label:uiText('Не хватает топлива')};
  const descendants=n=>n.kind==='container'?n.content.nodes.flatMap(descendants):[n];
  const required=(n.kind==='container'?descendants(n).filter(v=>c.goals?.[v.id]?.specified):[n]).flatMap(v=>v.outputs.filter(r=>(r.requirement??0)>0));
  if(required.length){
   const progress=Math.max(0,Math.min(100,...required.map(r=>(c.outputs[r.id]?.actualRate||0)/r.requirement*100)));
   const met=c.goals?.[n.id]?.met??progress>=100-eps;
   return {color:met?'green':'orange',label:met?uiText("Цель достигнута"):uiText("Цель не достигнута"),progress,remaining:100-progress};
  }
  const load=c.utilization?.[n.id]??0;
  return {color:load>=1-eps?'green':'orange',label:uiText("Загрузка"),load:load*100};
 }
 // Charge a shared consumer's unmet demand to its connected suppliers once.
 // Passive nodes forward this demand backwards, without becoming consumers.
 function demands(nodes,edges,c){
  const ins=new Map(),outs=new Map(),incoming=new Map(),outgoing=new Map();
  for(const n of nodes){for(const r of n.inputs)ins.set(r.id,{n,r});for(const r of n.outputs)outs.set(r.id,{n,r});}
  for(const e of edges){if(!ins.has(e.to)||!outs.has(e.from))continue;
   const variants=c.outputs[e.from]?.variants,semantic=typeof module!=='undefined'?require('./semantics.js'):root.FactorySemantics;
   if(variants?.length&&!variants.some(v=>semantic.accepts(v.variant,ins.get(e.to).r)))continue;
   if(!incoming.has(e.to))incoming.set(e.to,new Set());incoming.get(e.to).add(e.from);
   if(!outgoing.has(e.from))outgoing.set(e.from,new Set());outgoing.get(e.from).add(e.to);
  }
  function input(id,seen){
   const info=ins.get(id),e=c.inputs[id];if(!info||!e||info.n.disabled)return 0;
   const {n}=info;
   if(n.kind==='sink')return n.sinkMode==='limited'?n.limit||1:e.actualRate||0;
   if(!passive(n))return e.rate||0;
   const needed=n.outputs.reduce((sum,r)=>sum+output(r.id,seen),0),received=n.inputs.reduce((sum,r)=>sum+(c.inputs[r.id]?.received||0),0);
   return n.inputs.length===1?needed:(e.received||0)+Math.max(0,needed-received)/n.inputs.length;
  }
  const memo=new Map();
  function output(id,seen=new Set()){
   if(seen.has(id))return 0;if(memo.has(id))return memo.get(id);const next=new Set(seen);next.add(id);
   let demand=c.outputs[id]?.sent||0;
   for(const target of outgoing.get(id)||[]){const missing=Math.max(0,input(target,next)-(c.inputs[target]?.received||0));demand+=missing/(incoming.get(target)?.size||1);}
   memo.set(id,demand);return demand;
  }
  return Object.fromEntries([...outs.keys()].map(id=>[id,output(id)]));
 }
 function port(n,row,side,c,needed){
  const e=c[side]?.[row.id]||{},actual=e.actualRate||0,energy=!!row.fuelConsumer||!!row.virtualFuel?.energyOnly||e.variants?.some(v=>v.variant.fuel?.energyOnly),difference=(a,b)=>energy?model.balancedDifference(a,b):a-b;
  if(side==='inputs'){
   const supplied=e.received??actual,required=e.rate||0;
   return {color:difference(supplied,required)>=-eps?'green':'orange',label:difference(supplied,required)>=-eps?uiText("Вход обеспечен"):uiText("Недостаточно на входе"),required,supplied};
  }
  const consumer=needed[row.id]??(row.members?row.members.reduce((s,id)=>s+(needed[id]||0),0):0),required=row.requirement||0;
  const goalMet=difference(actual,required)>=-eps,consumerMet=difference(actual,consumer)>=-eps,surplus=Math.max(0,difference(actual,e.sent||0));
  let color,label;
  if(!goalMet){color='orange';label=uiText("Требование не достигнуто");}
  else if(!consumerMet){color=required>0?'cyan':'orange';label=required>0?uiText("Требование достигнуто, потребителю не хватает"):uiText("Недостаточно для потребителя");}
  else if(surplus>eps){color='purple';label=uiText("Есть неиспользованный излишек");}
  else {color='green';label=uiText("Выход обеспечен");}
  return {color,label,actual,consumer,required,surplus};
 }
 const api={node,demands,port};if(typeof module!=='undefined')module.exports=api;else root.FactoryIndicators=api;
})(globalThis);
