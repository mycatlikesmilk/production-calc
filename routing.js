// Flow variables keep routing ports independent while conserving each item variant.
(function(root){
 const kinds=['splitter','collector','counter'];
 function calculate(nodes,edges,model){
  const solver=typeof module!=='undefined'?require('./solver.js'):root.FactorySolver;
  const passive=n=>['preview','portal','script',...kinds].includes(n.kind),router=n=>kinds.includes(n.kind);
  const inputs=new Map(),outputs=new Map();nodes.forEach((n,i)=>{n.inputs.forEach(r=>inputs.set(r.id,{n,r,i}));n.outputs.forEach(r=>outputs.set(r.id,{n,r,i}));});
  const links=edges.filter(e=>outputs.has(e.from)&&inputs.has(e.to));
  const groups=[];
  for(const n of nodes.filter(router)){
   const side=n.kind==='collector'?'inputs':'outputs';
   for(const r of n[side]){const priority=r.priority||1;let g=groups.find(g=>g.id===(n.activityGroup||n.id)&&g.priority===priority);if(!g){g={id:n.activityGroup||n.id,priority,ports:new Map()};groups.push(g);}const original=r.routingPort||r.id;if(!g.ports.has(original))g.ports.set(original,[]);g.ports.get(original).push(...links.map((e,j)=>(side==='inputs'?e.to===r.id:e.from===r.id)?nodes.length+j:-1).filter(j=>j>=0));}
  }
  const pairs=[];for(const g of groups){const ps=[...g.ports.values()];for(let i=0;i<ps.length;i++)for(let j=i+1;j<ps.length;j++)pairs.push([ps[i],ps[j]]);}
  const hasDemand=nodes.some(n=>n.kind==='source'&&n.sourceMode==='demand');
  const freeBase=nodes.length+links.length,pairBase=freeBase+(hasDemand?links.length:0);
  const count=pairBase+pairs.length,A=[],b=[];
  const vector=()=>new Float64Array(count),add=(v,bound)=>{A.push(v);b.push(bound);},eq=v=>{add(v,0);add(Float64Array.from(v,x=>-x),0);};
  const flow=(r,side)=>{const v=vector();links.forEach((e,j)=>{if((side==='inputs'?e.to:e.from)===r.id)v[nodes.length+j]=1;});return v;};
  const activityGroups=new Map();
  nodes.forEach((n,i)=>{
   const cap=vector();cap[i]=1;add(cap,n.disabled?0:1);
   if(!n.inputs.length&&n.calculationMode!=='backward'&&!n.disabled&&((n.efficiency??100)*(n.baseEfficiency??100))>0){const floor=vector();floor[i]=-1;add(floor,-1);}
   if(n.activityGroup&&!router(n)){if(!activityGroups.has(n.activityGroup))activityGroups.set(n.activityGroup,[]);activityGroups.get(n.activityGroup).push(i);}
   if(router(n)){
    const balance=vector();for(const r of n.inputs){const v=flow(r,'inputs');v.forEach((x,j)=>balance[j]+=x);add(v,model.rate(n,r));}for(const r of n.outputs){const v=flow(r,'outputs');v.forEach((x,j)=>balance[j]-=x);add(v,model.rate(n,r));}eq(balance);
   }else{
    for(const r of n.inputs){const v=flow(r,'inputs');v[i]=-model.rate(n,r);if(n.calculationMode==='backward')add(v,0);else eq(v);}
    for(const r of n.outputs){const v=flow(r,'outputs');v[i]=-model.rate(n,r);add(v,0);}
   }
  });
  if(hasDemand){
   links.forEach((e,j)=>{const v=vector();v[freeBase+j]=1;v[nodes.length+j]=-1;add(v,0);});
   for(const n of nodes){
    const incoming=vector(),outgoing=vector(),normalOut=vector();
    links.forEach((e,j)=>{if(inputs.get(e.to).n===n)incoming[freeBase+j]=1;if(outputs.get(e.from).n===n){outgoing[freeBase+j]=1;normalOut[nodes.length+j]=1;}});
    if(n.kind==='source'&&n.sourceMode==='demand'){outgoing.forEach((_,j)=>outgoing[j]-=normalOut[j]);eq(outgoing);}
    else if(passive(n)){incoming.forEach((x,j)=>outgoing[j]-=x);eq(outgoing);}
    else {eq(outgoing);if(n.kind==='sink'&&n.sinkMode!=='limited')eq(incoming);}
   }
  }
  for(const ids of activityGroups.values()){const v=vector();ids.forEach(i=>v[i]=1);const n=nodes[ids[0]];if(n.calculationMode==='backward'){const target=n.planningFactor??1;add(v,target);add(Float64Array.from(v,x=>-x),-target);}else add(v,1);}
  pairs.forEach(([left,right],i)=>{const v=vector();left.forEach(j=>v[j]++);right.forEach(j=>v[j]--);const inverse=Float64Array.from(v,x=>-x);v[pairBase+i]=-1;inverse[pairBase+i]=-1;add(v,0);add(inverse,0);});
  let answer;
  function optimize(c){const next=solver.solve(A,b,c);if(!next)throw Error(uiText("Не удалось рассчитать маршрутизацию"));answer=next;const value=next.solution.reduce((s,x,i)=>s+x*c[i],0);const tolerance=Math.min(1e-8,Math.max(1e-14,Math.abs(value)*1e-10));add(Float64Array.from(c,x=>-x),-value+tolerance);}
  // Priority is strict, including when an output leads to a sink. Equal tiers
  // share their feasible flow before any lower tier may use the remaining supply.
  for(const priority of [...new Set(groups.map(g=>g.priority))].sort((a,b)=>a-b)){
   const c=vector();for(const g of groups.filter(g=>g.priority===priority))for(const ids of g.ports.values())ids.forEach(i=>c[i]++);optimize(c);
   const fair=vector();pairs.forEach(([left],i)=>{if(groups.some(g=>g.priority===priority&&[...g.ports.values()].includes(left)))fair[pairBase+i]=-1;});if(fair.some(x=>x))optimize(fair);
  }
  const useful=vector();nodes.forEach((n,i)=>{if(!passive(n)&&n.kind!=='sink')useful[i]=n.inputs.reduce((s,r)=>s+model.rate(n,r),0);});optimize(useful);
  const supplied=vector();links.forEach((e,j)=>{if(inputs.get(e.to).n.calculationMode==='backward')supplied[nodes.length+j]=1;});if(supplied.some(x=>x))optimize(supplied);
  const consumed=vector();nodes.forEach((n,i)=>{if(n.kind==='sink')consumed[i]=n.inputs.reduce((s,r)=>s+model.rate(n,r),0);});optimize(consumed);
  // Remove gratuitous circulation through portals and routers.
  const shortest=vector();links.forEach((_,j)=>shortest[nodes.length+j]=-1);optimize(shortest);
  const values=links.map((_,j)=>Math.max(0,answer.solution[nodes.length+j]));
  // Circulation around a loop of passive ports carries no supplied material.
  // Cancel it explicitly; finite recipe activity is not part of this cleanup.
  for(let pass=0;pass<links.length;pass++){
   const visiting=new Set(),done=new Set(),path=[],pathNodes=[];let cycle=null;
   function visit(n){
    visiting.add(n);pathNodes.push(n);
    for(let j=0;j<links.length&&!cycle;j++)if(values[j]>1e-7&&outputs.get(links[j].from).n===n){const next=inputs.get(links[j].to).n;if(!passive(next))continue;
     if(visiting.has(next)){cycle=[...path.slice(pathNodes.indexOf(next)),j];break;}
     if(!done.has(next)){path.push(j);visit(next);path.pop();}
    }
    visiting.delete(n);pathNodes.pop();done.add(n);
   }
   for(const n of nodes)if(!cycle&&passive(n)&&!done.has(n))visit(n);
   if(!cycle)break;const reduce=Math.min(...cycle.map(j=>values[j]));cycle.forEach(j=>values[j]=Math.max(0,values[j]-reduce));
  }
  const result={inputs:{},outputs:{},flows:{},utilization:{}};
  const amount=(r,side)=>links.reduce((s,e,j)=>s+((side==='inputs'?e.to:e.from)===r.id?values[j]:0),0);
  nodes.forEach((n,i)=>{const f=passive(n)&&!router(n)?Math.min(1,...n.inputs.map(r=>model.rate(n,r)>0?amount(r,'inputs')/model.rate(n,r):0)):Math.max(0,Math.min(1,answer.solution[i]));result.utilization[n.id]=router(n)?0:f;
   for(const r of n.inputs){const received=amount(r,'inputs'),rate=model.rate(n,r);result.inputs[r.id]={node:n.id,item:r.item,rate,actualRate:router(n)?received:rate*f,received,available:received,shortage:Math.max(0,rate-received)};}
   for(const r of n.outputs){const sent=amount(r,'outputs'),rate=model.rate(n,r);result.outputs[r.id]={node:n.id,item:r.item,rate,actualRate:router(n)?sent:rate*f,sent};}
  });links.forEach((e,j)=>result.flows[e.id]=values[j]);return result;
 }
 const api={kinds,calculate};if(typeof module!=='undefined')module.exports=api;else root.FactoryRouting=api;
})(globalThis);
