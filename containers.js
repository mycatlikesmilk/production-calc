(function(root){
const uiText=(message,values=[])=>globalThis.FactoryI18n?globalThis.FactoryI18n.t(message,values):message.replace(/\{(\d+)\}/g,(_,i)=>String(values[i]));

 const M=typeof module!=='undefined'?require('./model.js'):root.FactoryModel;
 const S=typeof module!=='undefined'?require('./semantics.js'):root.FactorySemantics;
 const P=typeof module!=='undefined'?require('./portals.js'):root.FactoryPortals;
 const F=typeof module!=='undefined'?require('./frames.js'):root.FactoryFrames;
 const key=v=>String(v).trim().toLowerCase();
 const cache=new WeakMap();
 const depth=nodes=>nodes.reduce((d,n)=>Math.max(d,n.kind==='container'?1+depth(n.content.nodes):0),0);
 function allNodes(nodes){return nodes.flatMap(n=>n.kind==='container'?[n,...allNodes(n.content.nodes)]:[n]);}
 function scenes(scene){return [scene,...scene.nodes.filter(n=>n.kind==='container').flatMap(n=>scenes(n.content))];}
 function groupFactor(n){return n.multiplierGroup?.multiplier??1;}
 function disabledInScene(n,nodes,inherited=false){return inherited||!!n.disabled||nodes.some(f=>f.kind==='frame'&&f.disabled&&F.contains(f,n));}
 function buildingCount(nodes,inherited=1,disabled=false){return nodes.reduce((sum,n)=>{const off=disabledInScene(n,nodes,disabled),factor=inherited*groupFactor(n);return sum+(off?0:n.kind==='container'?buildingCount(n.content.nodes,factor):!n.kind?(n.machines??1)*factor:0);},0);}
 function buildingCounts(nodes,selection=null,typeName=n=>n.name){
 const counts=new Map();
 function visit(ns,inherited=1,included=selection===null,disabled=false){for(const n of ns){const off=disabledInScene(n,ns,disabled),factor=inherited*groupFactor(n),take=included||!!selection?.has(n.id);if(n.kind==='container'){if(!off)visit(n.content.nodes,factor,take,off);continue;}if(n.kind||!take||off)continue;const name=typeName(n),id=key(name);if(!counts.has(id))counts.set(id,{name,count:0});counts.get(id).count+=(n.machines??1)*factor;}}
 visit(nodes);return [...counts.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
 function assignGroup(nodes,ids,group){for(const n of allNodes(nodes))if(ids.has(n.id)||(group&&n.multiplierGroup?.id===group.id)){if(group)n.multiplierGroup={...group};else delete n.multiplierGroup;}}
 function flatten(nodes,edges,inherited=1){
  const leaves=[],containers=[],raw=[],ports=new Map(),owners=new Map(),visualDisabled={};
  function visit(ns,es,disabled=false,multiplier=inherited){raw.push(...es);for(const n of ns){const off=disabledInScene(n,ns,disabled);visualDisabled[n.id]=off;if(n.kind==='container'){visit(n.content.nodes,n.content.edges,off,multiplier*groupFactor(n));const ids=new Set(allNodes(n.content.nodes).filter(v=>v.kind!=='container').map(v=>v.id));containers.push({node:n,ids,disabled:off});for(const r of [...n.inputs,...n.outputs])ports.set(r.id,r.members.flatMap(id=>ports.get(id)||[id]));}else if(!['note','frame'].includes(n.kind)){leaves.push({...n,...(!n.kind?{machines:n.machines*multiplier*groupFactor(n)}:{}),...(off?{disabled:true}:{})});for(const r of [...n.inputs,...n.outputs])owners.set(r.id,n.id);}}}
  visit(nodes,edges);raw.push(...P.links(leaves));const links=[],parts=new Map();
  for(const e of raw){const from=ports.get(e.from)||[e.from],to=ports.get(e.to)||[e.to],ids=[];for(const a of from)for(const b of to){const id=from.length===1&&to.length===1&&!ports.has(e.from)&&!ports.has(e.to)?e.id:e.id+'@'+ids.length;links.push({id,from:a,to:b});ids.push(id);}parts.set(e.id,ids);}
  return {nodes:leaves,edges:links,ports,owners,containers,parts,visualDisabled};
 }
 function refresh(node,library,inherited=1){
  if(node.kind!=='container')return;
  const multiplier=inherited*groupFactor(node);
  for(const n of node.content.nodes)refresh(n,library,multiplier);
  const signature=JSON.stringify([multiplier,allNodes(node.content.nodes).map(n=>[n.id,n.kind,n.disabled,n.x,n.y,n.width,n.height,n.fuelExpanded,n.calculationMode,n.sourceMode,n.sinkMode,n.limit,n.channel,n.direction,n.seconds,n.machines,n.efficiency,n.baseEfficiency,n.multiplierGroup,n.inputs,n.outputs,n.resources,n.consumers,n.passiveResources]),scenes(node.content).map(s=>s.edges.map(e=>[e.id,e.from,e.to])),node.exposed,library.items]);if(cache.get(node)===signature)return;
  const flat=flatten(node.content.nodes,node.content.edges,multiplier),actual=S.calculate(flat.nodes,flat.edges,library);
  const prepared=flat.nodes.map(n=>({...n,disabled:false,inputs:n.inputs.filter(r=>!r.fuelConsumer).map(r=>n.kind==='sink'?{...r,amount:actual.inputs[r.id]?.actualRate||0}:n.calculationMode==='backward'?{...r,amount:r.amount*S.backwardFactor(n)}:r),outputs:n.outputs.map(r=>({...r,...(n.calculationMode==='backward'?{amount:r.amount*S.backwardFactor(n)}:{}),variant:actual.outputs[r.id]?.variants[0]?.variant||(!['modify','pass'].includes(r.action)?S.baseVariant(r,library):undefined)}))}));
  const nominal=M.calculate(prepared,flat.edges),groups={inputs:new Map(),outputs:new Map()};
  for(const n of node.content.nodes)for(const side of ['inputs','outputs'])for(const r of n[side]){
   if(r.fuelConsumer&&n.fuelExpanded!==true)continue;
   const ids=flat.ports.get(r.id)||[r.id],entries=ids.map(id=>r.fuelConsumer?actual[side][id]:nominal[side][id]).filter(Boolean);
   let amount=entries.reduce((sum,e)=>sum+(side==='inputs'&&actual.goals[e.node]?.met&&n.calculationMode!=='backward'?0:Math.max(0,e.rate-(side==='inputs'?e.received:e.sent))),0);
   if(side==='outputs')amount=Math.max(amount,ids.reduce((sum,id)=>{const e=actual.outputs[id];return sum+Math.max(0,(e?.actualRate||0)-(e?.sent||0));},0));
   if((node.exposed||[]).includes(r.id))amount=Math.max(amount,entries.reduce((sum,e)=>sum+e.rate,0),n.kind==='sink'||r.unbounded?1:0);
   const k=key(r.item)+(side==='inputs'?JSON.stringify([r.acceptTags||[],r.matchData||{},!!r.followSource,r.fuelConsumer]):'');
   if(!groups[side].has(k))groups[side].set(k,{item:r.item,amount:0,members:[],unbounded:side==='inputs',...(side==='inputs'?{acceptTags:r.acceptTags||[],matchData:r.matchData||{},followSource:!!r.followSource,...(r.fuelConsumer?{fuelConsumer:r.fuelConsumer}:{})}:{})});
   const group=groups[side].get(k);group.amount+=amount;group.members.push(r.id);group.unbounded=group.unbounded&&(n.kind==='sink'||!!r.unbounded);if(side==='outputs')group.action='pass';
  }
  for(const side of ['inputs','outputs']){
   const old=node[side]||[],used=new Set();node[side]=[...groups[side].values()].filter(r=>r.amount>1e-7).map((r,i)=>{const prior=old.find(o=>!used.has(o.id)&&key(o.item)===key(r.item)&&o.members?.some(id=>r.members.includes(id)))||old.find(o=>!used.has(o.id)&&o.members?.some(id=>r.members.includes(id)));let id=prior?.id||node.id+':'+side+':'+encodeURIComponent(key(r.item))+':'+i;if(!prior)while(used.has(id)||old.some(r=>r.id===id))id+='-';used.add(id);return {...r,id,...(prior?.transport?{transport:prior.transport}:{})};});
  }
  cache.set(node,signature);
 }
 function refreshScene(scene,library){for(const s of scenes(scene))for(const n of s.nodes)if(n.kind==='container'){const connected=new Set(s.edges.flatMap(e=>[e.from,e.to]));n.exposed=[...new Set([...(n.exposed||[]),...[...n.inputs,...n.outputs].filter(r=>connected.has(r.id)).flatMap(r=>r.members)])];}for(const n of scene.nodes)refresh(n,library);for(const s of scenes(scene)){const ins=new Map(s.nodes.flatMap(n=>n.inputs.map(r=>[r.id,r]))),outs=new Map(s.nodes.flatMap(n=>n.outputs.map(r=>[r.id,r])));s.edges=s.edges.filter(e=>{const a=outs.get(e.from),b=ins.get(e.to);return a&&b&&(b.acceptTags?.length||b.followSource||['modify','pass'].includes(a.action)||key(a.item)===key(b.item));});}}
 function group(scene,ids,makeId,library){
  const nodes=scene.nodes.filter(n=>ids.has(n.id));if(!nodes.length)throw Error(uiText("Выделите узлы для контейнера"));
  if(depth(nodes)>=8)throw Error(uiText("Максимум 8 уровней контейнеров"));
  const ports=new Set(nodes.flatMap(n=>[...n.inputs,...n.outputs].map(r=>r.id))),internal=scene.edges.filter(e=>ports.has(e.from)&&ports.has(e.to)),external=scene.edges.filter(e=>ports.has(e.from)!==ports.has(e.to));
  const x=Math.min(...nodes.map(n=>n.x)),y=Math.min(...nodes.map(n=>n.y));
  const container={id:makeId(),kind:'container',name:'Container',seconds:1,machines:1,efficiency:100,x,y,inputs:[],outputs:[],resources:[],origin:{x,y},exposed:[...new Set(external.flatMap(e=>[e.from,e.to].filter(id=>ports.has(id))))],content:{nodes,edges:internal,view:{x:0,y:0,zoom:1}}};
  refresh(container,library);
  const redirect=(id,side)=>container[side].find(r=>r.members.includes(id))?.id||id;
  scene.edges=scene.edges.filter(e=>!internal.includes(e)).map(e=>({...e,from:ports.has(e.from)?redirect(e.from,'outputs'):e.from,to:ports.has(e.to)?redirect(e.to,'inputs'):e.to}));scene.nodes=[...scene.nodes.filter(n=>!ids.has(n.id)),container];return container;
 }
 function ungroup(scene,id,makeId){
  const c=scene.nodes.find(n=>n.id===id&&n.kind==='container');if(!c)throw Error(uiText("Контейнер не найден"));
  const multiplier=groupFactor(c);for(const n of allNodes(c.content.nodes))if(!n.kind)n.machines*=multiplier;
  const dx=c.x-(c.origin?.x||0),dy=c.y-(c.origin?.y||0);for(const n of c.content.nodes){n.x+=dx;n.y+=dy;}
  for(const e of c.content.edges)e.points=(e.points||[]).map(p=>({x:p.x+dx,y:p.y+dy}));
  const resolve=(id,side)=>c[side].find(r=>r.id===id)?.members||[id];
  scene.edges=scene.edges.flatMap(e=>{let first=true;return resolve(e.from,'outputs').flatMap(from=>resolve(e.to,'inputs').map(to=>{const id=first?e.id:makeId();first=false;return {...e,id,from,to};}));}).concat(c.content.edges);
  scene.nodes=scene.nodes.filter(n=>n.id!==id).concat(c.content.nodes);return c.content.nodes.map(n=>n.id);
 }
 function calculate(nodes,edges,library){
  const flat=flatten(nodes,edges),r=S.calculate(flat.nodes,flat.edges,library);
  r.machineCounts=Object.fromEntries(flat.nodes.map(n=>[n.id,n.kind?1:n.machines]));
  r.disabledNodes={...flat.visualDisabled,...Object.fromEntries(flat.nodes.map(n=>[n.id,!!n.disabled]))};for(const c of flat.containers)r.disabledNodes[c.node.id]=c.disabled;
  const baseFlows={...r.flows};for(const [id,parts] of flat.parts)r.flows[id]=parts.reduce((sum,p)=>sum+(baseFlows[p]||0),0);
  for(const {node:c,ids} of flat.containers){
   const internal=e=>ids.has(flat.owners.get(e.from))&&ids.has(flat.owners.get(e.to));
   for(const side of ['inputs','outputs'])for(const row of c[side]){
    const memberIds=new Set(flat.ports.get(row.id)||[]),variants=new Map();let actualRate=0,sent=0;
    const add=(v,rate,sent=0)=>{if(!variants.has(v.key))variants.set(v.key,{variant:v,rate:0,sent:0});const entry=variants.get(v.key);entry.rate+=rate;entry.sent+=sent;};
    if(side==='outputs')for(const id of memberIds){const e=r.outputs[id];if(!e)continue;actualRate+=e.actualRate;for(const v of e.variants)add(v.variant,v.rate);}
    for(const edge of flat.edges){const flow=baseFlows[edge.id]||0;
     if(side==='inputs'&&memberIds.has(edge.to)&&!ids.has(flat.owners.get(edge.from))){actualRate+=flow;for(const v of r.variantFlows[edge.id]||[])add(v.variant,v.rate);}
     if(side==='outputs'&&memberIds.has(edge.from)){if(internal(edge)){actualRate-=flow;for(const v of r.variantFlows[edge.id]||[])add(v.variant,-v.rate);}else{sent+=flow;for(const v of r.variantFlows[edge.id]||[])add(v.variant,0,v.rate);}}
    }
    actualRate=Math.max(0,actualRate);const shortage=side==='inputs'?Math.min(row.amount,[...memberIds].reduce((sum,id)=>sum+(r.inputs[id]?.shortage||0),0)):0;const entry={node:c.id,item:row.item,rate:row.unbounded?actualRate:row.amount,actualRate,variants:[...variants.values()].filter(v=>v.rate>1e-7),shortage};
    if(side==='inputs'){entry.received=actualRate;entry.available=actualRate;}else entry.sent=sent;
    r[side][row.id]=entry;
   }
   r.resourcesByNode[c.id]=flat.nodes.filter(n=>ids.has(n.id)).flatMap(n=>r.resourcesByNode[n.id]||[]);
   const leafs=flat.nodes.filter(n=>ids.has(n.id)),goals=leafs.map(n=>r.goals[n.id]).filter(g=>g.specified);r.goals[c.id]={specified:goals.length>0,met:goals.length>0&&goals.every(g=>g.met)};
   const failure=leafs.map(n=>r.errors[n.id]).find(Boolean);if(failure)r.errors[c.id]=uiText("Внутри контейнера: ")+failure;
   r.utilization[c.id]=leafs.length?leafs.reduce((s,n)=>s+r.utilization[n.id],0)/leafs.length:1;
  }
  const ids=new Set(nodes.map(n=>n.id));r.totals=M.totalsForNodes(r,ids);r.globalTotals=S.resourceTotals(r,ids);return r;
 }
 const api={groupFactor,buildingCount,buildingCounts,assignGroup,allNodes,scenes,depth,flatten,refresh,refreshScene,group,ungroup,calculate};if(typeof module!=='undefined')module.exports=api;else root.FactoryContainers=api;
})(globalThis);
