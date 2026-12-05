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
 const api={fit,devices};if(typeof module!=='undefined')module.exports=api;else root.FactoryPlanning=api;
})(globalThis);
