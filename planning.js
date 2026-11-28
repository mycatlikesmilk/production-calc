(function(root){
 const model=typeof module!=='undefined'?require('./model.js'):root.FactoryModel;
 const solver=typeof module!=='undefined'?require('./solver.js'):root.FactorySolver;
 const semantics=typeof module!=='undefined'?require('./semantics.js'):root.FactorySemantics;
 const passive=n=>['preview','portal','script','splitter','collector','counter'].includes(n.kind);
 const text=s=>root.FactoryI18n?root.FactoryI18n.t(s):s;
 function fit(nodes,edges,nodeId,instanceMachines=1,library={items:[]},calculation=null){
  const n=nodes.find(n=>n.id===nodeId);if(!n||n.kind)throw Error(text('Выберите производственный узел'));
  if(!(n.efficiency??100)||!(n.baseEfficiency??100))throw Error(text('При нулевой эффективности подобрать машины нельзя'));
  const one={...n,disabled:false,machines:n.machines/instanceMachines},requirements=n.outputs.filter(r=>(r.requirement||0)>0);
  if(requirements.length){let count=0;for(const r of requirements){const rate=model.rate(one,r);if(rate<=0)throw Error(text('Требуемый предмет не производится'));count=Math.max(count,r.requirement/rate);}return {count,mode:'requirements'};}
  const ins=new Map(nodes.flatMap(node=>node.inputs.map(row=>[row.id,{node,row}]))),outs=new Map(nodes.flatMap(node=>node.outputs.map(row=>[row.id,{node,row}])));
  const calculated=calculation||semantics.calculate(nodes,edges,library);
  const valid=edges.filter(e=>ins.has(e.to)&&outs.has(e.from)&&!ins.get(e.to).node.disabled&&!outs.get(e.from).node.disabled).flatMap(e=>(calculated.outputs[e.from]?.variants||[]).filter(v=>semantics.accepts(v.variant,ins.get(e.to).row)).map(v=>({...e,variant:v.variant})));
  const targets=new Set(),visited=new Set();
  function visit(port){if(visited.has(port))return;visited.add(port);for(const e of valid.filter(e=>e.from===port)){const {node,row}=ins.get(e.to);if(node.id===n.id)continue;if(passive(node))node.outputs.forEach(r=>visit(r.id));else if(node.kind!=='sink'||node.sinkMode==='limited')targets.add(row.id);}}
  n.outputs.forEach(r=>visit(r.id));if(!targets.size)throw Error(text('Нет требований или заданного потребления после узла'));
  // Keep only paths that can feed a requested input, including alternative
  // suppliers and passive routing. Recipe supply is nominal by design.
  const relevant=new Set(),pending=[...targets],seen=new Set();
  while(pending.length){const id=pending.pop();if(seen.has(id))continue;seen.add(id);for(const e of valid.filter(e=>e.to===id)){relevant.add(e);const source=outs.get(e.from);if(passive(source.node))pending.push(...source.node.inputs.map(r=>r.id));}}
  const links=[...relevant],size=1+links.length,A=[],b=[],v=()=>new Float64Array(size),add=(row,bound)=>{A.push(row);b.push(bound);};
  function reservedElsewhere(output){
   const terminals=new Map(),seen=new Set();
   function walk(id){if(seen.has(id))return;seen.add(id);for(const edge of valid.filter(e=>e.from===id)){const target=ins.get(edge.to);if(passive(target.node))target.node.outputs.forEach(r=>walk(r.id));else if(!targets.has(edge.to)&&target.node.id!==n.id&&(target.node.kind!=='sink'||target.node.sinkMode==='limited'))terminals.set(edge.to,{...target,variant:edge.variant});}}
   walk(output.id);return [...terminals.values()].reduce((sum,{node,row,variant})=>sum+(node.kind==='sink'?node.limit:row.fuelConsumer?row.fuelConsumer.power*node.machines/(variant.fuel?.energy||1):model.rate(node,row)),0);
  }
  let total=0;
  for(const id of targets){const {node,row}=ins.get(id),constraint=v();const demand=node.kind==='sink'?node.limit:row.fuelConsumer?row.fuelConsumer.power*node.machines:model.rate(node,row);total+=demand;
   links.forEach((e,i)=>{if(e.to!==id)return;constraint[i+1]=row.fuelConsumer?-(e.variant.fuel?.energy||0):-1;});add(constraint,-demand);
  }
  const involved=new Set(links.flatMap(e=>[ins.get(e.to).node,outs.get(e.from).node]));
  for(const node of involved){
   if(passive(node)){
    for(const name of new Set(links.filter(e=>ins.get(e.to).node===node||outs.get(e.from).node===node).map(e=>e.variant.base.trim().toLowerCase()))){const balance=v();links.forEach((e,i)=>{if(e.variant.base.trim().toLowerCase()!==name)return;if(ins.get(e.to).node===node)balance[i+1]++;if(outs.get(e.from).node===node)balance[i+1]--;});add(balance,0);add(Float64Array.from(balance,x=>-x),0);}
   }else for(const row of node.outputs){const capacity=v();links.forEach((e,i)=>{if(e.from===row.id)capacity[i+1]=1;});if(node.id===n.id){capacity[0]=-model.rate(one,row);add(capacity,0);}else add(capacity,node.kind==='source'&&node.sourceMode==='demand'?Math.max(1,total):Math.max(0,model.rate(node,row)-reservedElsewhere(row)));}
  }
  const objective=v();objective[0]=-1;const answer=solver.solve(A,b,objective);if(!answer)throw Error(text('Не удалось подобрать машины для подключённых потребителей'));
  const count=Math.max(0,answer.solution[0]);if(!Number.isFinite(count)||count>1e9)throw Error(text('Необходимое число машин слишком велико'));return {count,mode:'consumers'};
 }
 function devices(actual,planned,capacity,machines=1){if(!Number.isFinite(capacity)||capacity<=0)throw Error(text('Производительность транспорта должна быть больше нуля'));if(!Number.isFinite(machines)||machines<0)throw Error(text('Некорректное количество машин'));const count=value=>machines>0?Math.max(0,Math.ceil(value/machines/capacity-1e-9)):0;return {actual:count(actual),planned:count(planned)};}
 function hasConsumer(nodes,edges,nodeId){
  const start=nodes.find(node=>node.id===nodeId),inputs=new Map(nodes.flatMap(node=>node.inputs.map(row=>[row.id,node]))),outgoing=new Map(),visited=new Set();
  if(!start)return false;for(const edge of edges){if(!outgoing.has(edge.from))outgoing.set(edge.from,[]);outgoing.get(edge.from).push(edge.to);}
  function visit(port){if(visited.has(port))return false;visited.add(port);for(const target of outgoing.get(port)||[]){const node=inputs.get(target);if(!node||node.disabled||node.id===nodeId)continue;if(passive(node)){if(node.outputs.some(row=>visit(row.id)))return true;}else if(node.kind!=='sink'||node.sinkMode==='limited')return true;}return false;}
  return start.outputs.some(row=>visit(row.id));
 }
 function fitForward(nodes,edges,nodeId,instanceMachines=1,library={items:[]}){
  const actual=semantics.calculate(nodes,edges,library),fuel=new Set(nodes.flatMap(n=>n.inputs.filter(r=>r.fuelConsumer).map(r=>r.id))),variants={outputs:{}};
  const reversed=nodes.map(n=>{
   const target=n.id===nodeId,relay=passive(n),outputs=n.inputs.filter(r=>!r.fuelConsumer).map(r=>{const amount=relay||target?r.amount:(n.kind==='sink'&&n.sinkMode!=='limited'?0:actual.inputs[r.id]?.actualRate||0),row={...r,amount,action:'create',chance:100,requirement:0};delete row.yieldParts;if(!target)delete row.operationRate;variants.outputs[r.id]={variants:actual.inputs[r.id]?.variants?.length?actual.inputs[r.id].variants:[{variant:semantics.baseVariant(row,library)}]};return row;}),inputs=target?[]:n.outputs.map(r=>({id:r.id,item:actual.outputs[r.id]?.variants?.[0]?.variant.base||r.item,amount:relay?r.amount:actual.outputs[r.id]?.actualRate||0,followSource:relay,acceptTags:[],matchData:{}}));
   return target?{...n,inputs:[],outputs}:relay?{...n,kind:'counter',inputs,outputs}:{id:n.id,name:n.name,seconds:1,machines:1,efficiency:100,baseEfficiency:100,inputs,outputs,disabled:n.disabled};
  });
  return fit(reversed,edges.filter(e=>!fuel.has(e.to)).map(e=>({...e,from:e.to,to:e.from})),nodeId,instanceMachines,library,variants);
 }
 function fitChain(nodes,edges,startId,instanceCounts,library={items:[]},options={}){
  const work=JSON.parse(JSON.stringify(nodes)),byId=new Map(work.map(n=>[n.id,n])),start=byId.get(startId);if(!start||start.kind)throw Error(text('Выберите производственный узел'));
  const fullLoadTarget=options.fullLoadTarget===true;if(fullLoadTarget)for(const row of start.outputs)row.requirement=model.rate(start,row);
  const mode=fullLoadTarget||start.calculationMode==='backward'?'backward':'forward',owners=new Map(work.flatMap(n=>[...n.inputs,...n.outputs].map(r=>[r.id,n.id]))),fuel=new Set(work.flatMap(n=>n.inputs.filter(r=>r.fuelConsumer&&n.fuelExpanded!==true).map(r=>r.id))),links=edges.filter(e=>owners.has(e.from)&&owners.has(e.to)&&!fuel.has(e.to)).map(e=>mode==='backward'?[owners.get(e.to),owners.get(e.from)]:[owners.get(e.from),owners.get(e.to)]),reachable=new Set([startId]),pending=[startId];
  while(pending.length){const id=pending.shift();for(const [a,b] of links)if(a===id&&!reachable.has(b)){reachable.add(b);pending.push(b);}}
  const degree=new Map([...reachable].map(id=>[id,0]));for(const [a,b] of links)if(reachable.has(a)&&reachable.has(b))degree.set(b,degree.get(b)+1);const queue=[...reachable].filter(id=>!degree.get(id)),order=[];while(queue.length){const id=queue.shift();order.push(id);for(const [a,b] of links)if(a===id&&degree.has(b)){degree.set(b,degree.get(b)-1);if(!degree.get(b))queue.push(b);}}
  if(order.length!==reachable.size)throw Error(text('В цепочке есть цикл. Для неё подбирайте машины по отдельности'));
  for(const id of order)if(!byId.get(id).kind)byId.get(id).calculationMode=mode;
  const changes=[];for(const id of order){const n=byId.get(id);if(n.kind)continue;n.calculationMode=mode;const previous=instanceCounts[id]??n.machines,multiplier=n.machines/previous;if(n.disabled){changes.push({id,count:previous,calculationMode:mode,fitted:false});continue;}
   let result;if(mode==='forward'&&!n.outputs.some(r=>(r.requirement||0)>0)){if(!n.inputs.some(r=>!r.fuelConsumer)){changes.push({id,count:previous,calculationMode:mode,fitted:false});continue;}result=fitForward(work,edges,id,previous,library);}else result=fit(work,edges,id,previous,library);
   const count=result.count<=1e-9?previous:Math.ceil(result.count-1e-8);if(!Number.isFinite(count)||count<.001||count>1e9)throw Error(text('Необходимое число машин вне допустимого диапазона'));n.machines=count*multiplier;changes.push({id,count,calculationMode:mode,...(fullLoadTarget&&id===startId?{fitted:false}:{})});
  }
  return changes;
 }
 const api={fit,fitForward,fitChain,devices,hasConsumer};if(typeof module!=='undefined')module.exports=api;else root.FactoryPlanning=api;
})(globalThis);
