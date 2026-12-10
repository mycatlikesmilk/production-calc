// Rates are stored in items/second. Connections share finite supply and demand.
(function(root) {
  // Flow optimization permits a tiny relative slack; do not present it as a
  // real deficit/surplus when subtracting large energy or power quantities.
  const balancedDifference=(a,b)=>Math.abs(a-b)<=Math.max(1e-8,Math.max(Math.abs(a),Math.abs(b))*1e-9)?0:a-b;
  const rate = (node, row) => row.operationRate!==undefined ? (node.disabled||!(node.efficiency??100)||!(node.baseEfficiency??100)?0:row.operationRate*node.machines*(node.efficiency??100)/(node.operationEfficiency??node.efficiency??100)) : (node.disabled?0:row.amount) * (row.chance??100) / 100 * node.machines * (node.efficiency ?? 100) / 100 * (node.baseEfficiency ?? 100) / 100 / node.seconds;
  function calculate(nodes, edges, includeCuts=false) {
    const inputs = Object.create(null), outputs = Object.create(null), flows = Object.create(null), totals = Object.create(null);
    for (const n of nodes) {
      for (const row of n.inputs) inputs[row.id] = { rate: rate(n,row), received: 0, node:n.id, item:row.item,descriptor:row };
      for (const row of n.outputs) outputs[row.id] = { rate: rate(n,row), sent: 0, node:n.id, item:row.item,descriptor:row };
    }
    const valid = edges.filter(e => {
      const a=outputs[e.from],b=inputs[e.to];if(!a||!b||a.node===b.node)return false;
      if(a.descriptor.variant){const semantic=typeof module!=='undefined'?require('./semantics.js'):root.FactorySemantics;return semantic.accepts(a.descriptor.variant,b.descriptor);}
      return a.item.trim().toLowerCase()===b.item.trim().toLowerCase();
    });
    for (const e of valid) flows[e.id] = 0;
    // Repeated fair sharing redistributes unused allocations after a consumer fills.
    for (let pass=0; pass<100; pass++) {
      const active = valid.filter(e => outputs[e.from].rate-outputs[e.from].sent>1e-9 && inputs[e.to].rate-inputs[e.to].received>1e-9);
      if (!active.length) break;
      const countsOut=Object.create(null), countsIn=Object.create(null);
      for (const e of active) {countsOut[e.from]=(countsOut[e.from]||0)+1;countsIn[e.to]=(countsIn[e.to]||0)+1;}
      const allocations=active.map(e=>[e,Math.min((outputs[e.from].rate-outputs[e.from].sent)/countsOut[e.from],(inputs[e.to].rate-inputs[e.to].received)/countsIn[e.to])]);
      for (const [e,amount] of allocations) {outputs[e.from].sent+=amount;inputs[e.to].received+=amount;flows[e.id]+=amount;}
    }
    // Fair sharing is a starting allocation, not a final one: an occupied input
    // may need a different supplier so another input can use its only source.
    // Reverse residual arcs let us undo earlier allocations and maximize supply
    // over the actual connections, while keeping fair splits when already optimal.
    const graph=[[],[]],source=0,sink=1,outVertices=new Map(),inVertices=new Map();
    const vertex=()=>{graph.push([]);return graph.length-1;};
    function residual(from,to,capacity,flow){
      const forward={to,reverse:graph[to].length,left:Math.max(0,capacity-flow)};
      const backward={to:from,reverse:graph[from].length,left:flow};
      graph[from].push(forward);graph[to].push(backward);return backward;
    }
    for(const [id,entry] of Object.entries(outputs)){const v=vertex();outVertices.set(id,v);residual(source,v,entry.rate,entry.sent);}
    for(const [id,entry] of Object.entries(inputs)){const v=vertex();inVertices.set(id,v);residual(v,sink,entry.rate,entry.received);}
    const flowArcs=valid.map(e=>residual(outVertices.get(e.from),inVertices.get(e.to),Infinity,flows[e.id]));
    while(true){
      const parent=new Int32Array(graph.length).fill(-1),arcIndex=new Int32Array(graph.length),queue=[source];parent[source]=source;
      for(let head=0;head<queue.length&&parent[sink]===-1;head++){
        const v=queue[head];
        for(let i=0;i<graph[v].length;i++){
          const arc=graph[v][i];if(arc.left<=1e-9||parent[arc.to]!==-1)continue;
          parent[arc.to]=v;arcIndex[arc.to]=i;queue.push(arc.to);if(arc.to===sink)break;
        }
      }
      if(parent[sink]===-1)break;
      let amount=Infinity;
      for(let v=sink;v!==source;v=parent[v])amount=Math.min(amount,graph[parent[v]][arcIndex[v]].left);
      for(let v=sink;v!==source;v=parent[v]){const arc=graph[parent[v]][arcIndex[v]];arc.left=Math.max(0,arc.left-amount);graph[v][arc.reverse].left+=amount;}
    }
    for(const entry of Object.values(outputs))entry.sent=0;
    for(const entry of Object.values(inputs))entry.received=0;
    valid.forEach((e,i)=>{const amount=flowArcs[i].left;flows[e.id]=amount;outputs[e.from].sent+=amount;inputs[e.to].received+=amount;});
    for (const entry of [...Object.values(inputs),...Object.values(outputs)]) {
      const key=entry.item.trim().toLowerCase();
      totals[key] ||= {item:entry.item,produced:0,consumed:0,shortage:0,surplus:0};
      if ('sent' in entry) {totals[key].produced+=entry.rate;totals[key].surplus+=Math.max(0,entry.rate-entry.sent);}
      else {totals[key].consumed+=entry.rate;totals[key].shortage+=Math.max(0,entry.rate-entry.received);}
    }
    const result={inputs,outputs,flows,totals:Object.values(totals)};
    if(includeCuts){
      const reached=new Set([source]),queue=[source];for(let head=0;head<queue.length;head++)for(const arc of graph[queue[head]])if(arc.left>1e-9&&!reached.has(arc.to)){reached.add(arc.to);queue.push(arc.to);}
      const parent=Int32Array.from({length:graph.length},(_,i)=>i),find=v=>{while(parent[v]!==v){parent[v]=parent[parent[v]];v=parent[v];}return v;};
      for(const edge of valid)parent[find(outVertices.get(edge.from))]=find(inVertices.get(edge.to));
      const cuts=new Map(),cutFor=vertex=>{const key=find(vertex);if(!cuts.has(key))cuts.set(key,{inputs:[],outputs:[],demand:0,supply:0});return cuts.get(key);};
      for(const [id,v] of inVertices)if(!reached.has(v)){const cut=cutFor(v);cut.inputs.push(id);cut.demand+=inputs[id].rate;}
      for(const [id,v] of outVertices)if(!reached.has(v)){const cut=cutFor(v);cut.outputs.push(id);cut.supply+=outputs[id].rate;}
      result.routingCuts=[...cuts.values()].filter(c=>c.demand-c.supply>1e-8);
    }
    return result;
  }
  function calculateActual(nodes,edges){
    if(nodes.some(n=>["splitter","collector","counter"].includes(n.kind)||n.calculationMode==="backward"||n.kind==="source"&&n.sourceMode==="demand"))return (typeof module!=="undefined"?require("./routing.js"):root.FactoryRouting).calculate(nodes,edges,{rate});
    const planned=calculate(nodes,edges),size=nodes.length;
    if(!size)return {...planned,utilization:Object.create(null),planned};
    const solver=typeof module!=='undefined'?require('./solver.js'):root.FactorySolver;
    const index=new Map(nodes.map((n,i)=>[n.id,i])),constraints=[],bounds=[],known=new Set();
    const weights=Float64Array.from(nodes,n=>['preview','portal','sink','script'].includes(n.kind)?0:1),hasPreview=nodes.some(n=>['preview','portal','sink','script'].includes(n.kind));
    for(let i=0;i<size;i++){const a=new Float64Array(size);a[i]=1;constraints.push(a);bounds.push(((nodes[i].efficiency??100)*(nodes[i].baseEfficiency??100))===0?0:1);}
    const groups=new Map();nodes.forEach((n,i)=>{if(n.activityGroup){if(!groups.has(n.activityGroup))groups.set(n.activityGroup,[]);groups.get(n.activityGroup).push(i);}});
    for(const group of groups.values())if(group.length>1){const a=new Float64Array(size);for(const i of group)a[i]=1;constraints.push(a);bounds.push(1);}
    const target=nodes.map(n=>n.inputs.reduce((f,r)=>{const e=planned.inputs[r.id];return e.rate>0?Math.min(f,e.received/e.rate):f;},((n.efficiency??100)*(n.baseEfficiency??100))===0?0:1));
    const allocation=f=>calculate(nodes.map((n,i)=>({...n,efficiency:(n.efficiency??100)*f[i]})),edges,true);
    // Propagate finite supplies through passive portal hops before choosing the
    // fair-share target. Otherwise both downstream consumers look fully supplied
    // in the nominal graph and the equal-distance LP may favor just one of them.
    if(nodes.some(n=>n.kind==='portal')){
      const transit=new Float64Array(size).fill(1);
      for(let pass=0;pass<size;pass++){
        const available=allocation(transit);let changed=false;
        for(let i=0;i<size;i++)if(!weights[i]){const factor=nodes[i].inputs.reduce((f,row)=>Math.min(f,planned.inputs[row.id].rate>0?available.inputs[row.id].received/planned.inputs[row.id].rate:0),transit[i]);if(factor<transit[i]-1e-9){transit[i]=factor;changed=true;}}
        if(!changed)break;
      }
      const available=allocation(transit);for(let i=0;i<size;i++)target[i]=nodes[i].inputs.reduce((f,row)=>Math.min(f,planned.inputs[row.id].rate>0?available.inputs[row.id].received/planned.inputs[row.id].rate:0),target[i]);
    }
    function addCuts(result){
      let added=0;
      for(const cut of result.routingCuts){
        const a=new Float64Array(size);
        for(const id of cut.inputs){const e=planned.inputs[id];a[index.get(e.node)]+=e.rate;}
        for(const id of cut.outputs){const e=planned.outputs[id];a[index.get(e.node)]-=e.rate;}
        const scale=Math.max(...a.map(Math.abs));if(!scale)continue;
        for(let i=0;i<size;i++)a[i]/=scale;
        const key=Array.from(a,v=>v.toPrecision(12)).join(',');if(known.has(key))continue;
        known.add(key);constraints.push(a);bounds.push(0);added++;
      }
      return added;
    }
    let factors=new Float64Array(size).fill(1),actual,optimum;
    while(true){
      const answer=solver.solve(constraints,bounds,weights);
      if(!answer)throw Error(uiText("Не удалось рассчитать фактическое производство"));
      factors=answer.solution.map(v=>Math.max(0,Math.min(1,v)));optimum=Array.from(factors).reduce((s,v,i)=>s+v*weights[i],0);actual=allocation(factors);
      if(!addCuts(actual))break;
    }
    // Among equally productive allocations, keep the existing fair split where
    // possible instead of arbitrarily giving all scarce material to one recipe.
    while(true){
      const A=constraints.map(row=>{const a=new Float64Array(size*2);a.set(row);return a;}),b=[...bounds],c=new Float64Array(size*2);
      const total=new Float64Array(size*2);for(let i=0;i<size;i++)total[i]=-weights[i];A.push(total);b.push(-optimum);
      for(let i=0;i<size;i++){
        const above=new Float64Array(size*2),below=new Float64Array(size*2);above[i]=1;above[size+i]=-1;below[i]=-1;below[size+i]=-1;A.push(above,below);b.push(target[i],-target[i]);c[size+i]=-weights[i];
      }
      const answer=solver.solve(A,b,c);if(!answer)break;
      let chosen=answer;
      if(hasPreview){const distance=new Float64Array(size*2),objective=new Float64Array(size*2);let minimum=0;for(let i=0;i<size;i++){distance[size+i]=weights[i];minimum+=weights[i]*answer.solution[size+i];if(!weights[i])objective[i]=1;}const extraA=[...A,distance],extraB=[...b,minimum];if(nodes.some(n=>n.kind==='sink')){const sinkObjective=new Float64Array(size*2);for(let i=0;i<size;i++)if(nodes[i].kind==='sink')sinkObjective[i]=1;const consumed=solver.solve(extraA,extraB,sinkObjective);if(consumed){const floor=Float64Array.from(sinkObjective,v=>-v);extraA.push(floor);extraB.push(-consumed.solution.reduce((s,v,i)=>s+v*sinkObjective[i],0));chosen=consumed;}}const withPreview=solver.solve(extraA,extraB,objective);if(withPreview)chosen=withPreview;}
      const candidate=chosen.solution.slice(0,size).map(v=>Math.max(0,Math.min(1,v))),result=allocation(candidate);
      if(addCuts(result))continue;
      factors=candidate;actual=result;break;
    }
    const utilization=Object.create(null);nodes.forEach((n,i)=>utilization[n.id]=factors[i]);
    const availability=calculate(nodes.map((n,i)=>({...n,outputs:n.outputs.map(r=>({...r,amount:r.amount*factors[i]}))})),edges);
    for(const [id,e] of Object.entries(actual.inputs)){e.actualRate=e.rate;e.rate=planned.inputs[id].rate;e.available=Math.max(e.received,availability.inputs[id].received);e.shortage=Math.max(0,e.rate-e.available);}
    for(const [id,e] of Object.entries(actual.outputs)){e.actualRate=e.rate;e.rate=planned.outputs[id].rate;}
    const goals=Object.create(null);
    for(const n of nodes){
      const required=n.outputs.filter(r=>(r.requirement??0)>0);
      const met=required.length>0&&required.every(r=>actual.outputs[r.id].actualRate+1e-7>=r.requirement);
      goals[n.id]={specified:required.length>0,met};
      for(const r of n.inputs){const e=actual.inputs[r.id];e.physicalShortage=e.shortage;if(met)e.shortage=0;}
      for(const r of n.outputs)actual.outputs[r.id].shortage=Math.max(0,(r.requirement??0)-actual.outputs[r.id].actualRate);
    }
    actual.totals=totalsForNodes(actual,new Set(nodes.map(n=>n.id)));
    return {...actual,utilization,planned,goals};
  }
  function chains(nodes, edges) {
    const owners = new Map(), neighbors = new Map(nodes.map(n=>[n.id,new Set()]));
    for(const n of nodes)for(const row of [...n.inputs,...n.outputs])owners.set(row.id,n.id);
    for(const e of edges){const a=owners.get(e.from),b=owners.get(e.to);if(a&&b){neighbors.get(a).add(b);neighbors.get(b).add(a);}}
    const visited=new Set(), groups=[];
    for(const n of nodes){
      if(visited.has(n.id))continue;
      const memberIds=new Set(),stack=[n.id];visited.add(n.id);
      while(stack.length){const id=stack.pop();memberIds.add(id);for(const next of neighbors.get(id)){if(!visited.has(next)){visited.add(next);stack.push(next);}}}
      const members=nodes.filter(node=>memberIds.has(node.id));
      const links=edges.filter(e=>memberIds.has(owners.get(e.from))&&memberIds.has(owners.get(e.to)));
      groups.push({id:n.id,nodes:members,edges:links,calculation:calculate(members,links)});
    }
    return groups;
  }
  // Intermediate points are persisted in canvas coordinates, independently of pan/zoom.
  function wireGeometry(a,b,points=[],radius=0){
    const path=[a,...points,b].filter((p,i,all)=>!i||Math.hypot(p.x-all[i-1].x,p.y-all[i-1].y)>1e-8),segments=[];let pen=path[0];
    const line=to=>{const length=Math.hypot(to.x-pen.x,to.y-pen.y);if(length>1e-8)segments.push({type:'line',a:pen,b:to,length});pen=to;};
    for(let i=1;i<path.length-1;i++){
      const prev=path[i-1],cur=path[i],next=path[i+1],before=Math.hypot(prev.x-cur.x,prev.y-cur.y),after=Math.hypot(next.x-cur.x,next.y-cur.y),u={x:(prev.x-cur.x)/before,y:(prev.y-cur.y)/before},v={x:(next.x-cur.x)/after,y:(next.y-cur.y)/after},angle=Math.acos(Math.max(-1,Math.min(1,u.x*v.x+u.y*v.y)));
      if(!(radius>0)||angle<1e-6||Math.PI-angle<1e-6){line(cur);continue;}
      const cut=Math.min(radius/Math.tan(angle/2),before/2,after/2),r=cut*Math.tan(angle/2),entry={x:cur.x+u.x*cut,y:cur.y+u.y*cut},exit={x:cur.x+v.x*cut,y:cur.y+v.y*cut},bisector=Math.hypot(u.x+v.x,u.y+v.y),center={x:cur.x+(u.x+v.x)/bisector*r/Math.sin(angle/2),y:cur.y+(u.y+v.y)/bisector*r/Math.sin(angle/2)},sweep=(-u.x*v.y+u.y*v.x)>0?1:0,start=Math.atan2(entry.y-center.y,entry.x-center.x);let delta=Math.atan2(exit.y-center.y,exit.x-center.x)-start;
      if(sweep&&delta<0)delta+=2*Math.PI;if(!sweep&&delta>0)delta-=2*Math.PI;
      line(entry);segments.push({type:'arc',a:entry,b:exit,center,r,start,delta,sweep,length:Math.abs(delta)*r});pen=exit;
    }
    if(path.length>1)line(path.at(-1));return {start:path[0],segments,length:segments.reduce((sum,s)=>sum+s.length,0)};
  }
  function wirePath(a,b,points=[],radius=0){
    if(!(radius>0))return [a,...points,b].map((p,i)=>`${i?'L':'M'} ${p.x} ${p.y}`).join(' ');
    const g=wireGeometry(a,b,points,radius);return `M ${g.start.x} ${g.start.y}`+g.segments.map(s=>s.type==='line'?` L ${s.b.x} ${s.b.y}`:` A ${s.r} ${s.r} 0 0 ${s.sweep} ${s.b.x} ${s.b.y}`).join('');
  }
  function wirePointAt(g,distance){
    let left=Math.max(0,Math.min(g.length,distance));for(const s of g.segments){if(left<=s.length+1e-8){const t=Math.min(1,left/s.length);if(s.type==='line')return {x:s.a.x+(s.b.x-s.a.x)*t,y:s.a.y+(s.b.y-s.a.y)*t,tx:(s.b.x-s.a.x)/s.length,ty:(s.b.y-s.a.y)/s.length};const angle=s.start+s.delta*t,sign=Math.sign(s.delta);return {x:s.center.x+s.r*Math.cos(angle),y:s.center.y+s.r*Math.sin(angle),tx:-Math.sin(angle)*sign,ty:Math.cos(angle)*sign};}left-=s.length;}return {...g.start,tx:1,ty:0};
  }
  function wireMidpoint(path,radius=0){const g=wireGeometry(path[0],path.at(-1),path.slice(1,-1),radius);return wirePointAt(g,g.length/2);}
  function wireFlowArrows(path,radius=0,width=8){
    const g=wireGeometry(path[0],path.at(-1),path.slice(1,-1),radius);if(g.length<1e-6)return '';
    width=Math.min(Math.max(.5,width),g.length*.7);
    const head=Math.min(width*.6,g.length*.25),gap=Math.max(1.3,width*.32),count=Math.max(1,Math.min(600,Math.round((g.length-head+gap)/(Math.max(20,width*2.6)-head+gap)))),length=(g.length+(head-gap)*(count-1))/count,pitch=length-head+gap,parts=[];
    for(let i=0;i<count;i++){
      const start=i*pitch,end=start+length,bodyEnd=end-head,samples=Math.max(1,Math.min(64,Math.ceil((bodyEnd-start)/4))),rail=[];
      for(let j=0;j<=samples;j++)rail.push(wirePointAt(g,start+(bodyEnd-start)*j/samples));
      const side=(p,sign)=>({x:p.x-p.ty*width/2*sign,y:p.y+p.tx*width/2*sign}),vertices=[...rail.map(p=>side(p,1)),wirePointAt(g,end),...rail.slice().reverse().map(p=>side(p,-1)),wirePointAt(g,start+head)];
      parts.push(vertices.map((p,j)=>`${j?'L':'M'} ${p.x} ${p.y}`).join(' ')+' Z');
    }
    return parts.join(' ');
  }
  const snap=(value,step=24)=>Math.round(value/step)*step;
  const snapCenter=(value,step=24)=>snap(value-step/2,step)+step/2;
  function nodeLayout(node,step=24){
    if(node.kind==='frame')return {width:node.width,height:node.height,rows:0,firstPortY:0,rowHeight:0};
    if(node.kind==='passive')return {width:7*step,height:(1+Math.max(2,node.passiveResources?.length||0))*step,rows:0,firstPortY:0,rowHeight:0};
    if(node.kind==='note')return {width:(node.widthCells||12)*step,height:Math.max(1,node.heightCells||1,String(node.text||'').split('\n').length)*step,rows:0,firstPortY:0,rowHeight:0};
    if(node.kind==='counter')return {width:7*step,height:3*step,rows:1,firstPortY:1.5*step,rowHeight:0};
    if(['splitter','collector'].includes(node.kind)){const rows=node.inputs.length+node.outputs.length;return {width:10*step,height:(3+rows)*step,rows,firstPortY:2.5*step,rowHeight:step};}
    if(node.kind==='script')return {width:10*step,height:5*step,rows:1,firstPortY:1.5*step,rowHeight:0};
    if(node.kind==='source'&&node.fuelSource)return {width:7*step,height:6*step,rows:1,firstPortY:3.5*step,rowHeight:0};
    if(node.kind==='sink'&&node.fuelSink)return {width:7*step,height:7*step,rows:1,firstPortY:2.5*step,rowHeight:0};
    if(node.kind==='source'||node.kind==='sink')return {width:7*step,height:3*step,rows:1,firstPortY:1.5*step,rowHeight:0};
    if(node.kind==='portal')return {width:7*step,height:3*step,rows:1,firstPortY:1.5*step,rowHeight:0};
    if(node.kind==='preview')return {width:7*step,height:3*step,rows:1,firstPortY:1.5*step,rowHeight:0};
    if(node.collapsed){const inputs=visualRows(node,'inputs'),fuel=inputs.filter(r=>r.fuelConsumer).length,base=Math.max(inputs.length-fuel,node.outputs.length),rows=base+fuel;return {width:10*step,height:(2+2*rows+(fuel?1:0))*step,rows,firstPortY:1.5*step,rowHeight:2*step};}
    
    const inputs=visualRows(node,'inputs'),fuel=inputs.filter(r=>r.fuelConsumer).length,base=Math.max(1,inputs.length-fuel,node.outputs.length),rows=base+fuel;
    if(node.kind==='container')return {width:15*step,height:5*(rows+1)*step,rows,firstPortY:6.5*step,rowHeight:5*step};
    return {width:15*step,height:(6+((node.editable===true||node.editable!==false&&(!node.typeId||!node.recipeId))?2:0)+6*rows+(fuel?1:0))*step,rows,firstPortY:7.5*step,rowHeight:6*step};
  }
  function visualRows(node,side){const rows=(node[side]||[]).filter(r=>!r.fuelConsumer||node.fuelExpanded===true),byId=new Map(rows.map(row=>[row.id,row])),result=[];for(const id of node.portOrder?.[side]||[])if(byId.has(id)){result.push(byId.get(id));byId.delete(id);}const ordered=result.concat(rows.filter(row=>byId.has(row.id)));return ordered.filter(r=>!r.fuelConsumer).concat(ordered.filter(r=>r.fuelConsumer));}
  function reorderRow(node,side,rowId,index){if(!['inputs','outputs'].includes(side))return false;const rows=visualRows(node,side),from=rows.findIndex(row=>row.id===rowId);if(from<0)return false;const to=Math.max(0,Math.min(rows.length-1,index));if(from===to)return false;const [row]=rows.splice(from,1);rows.splice(to,0,row);node.portOrder={...node.portOrder,[side]:rows.map(row=>row.id)};return true;}
  function portPosition(node,type,index,step=24){
    const layout=nodeLayout(node,step),side=type==='output'?'outputs':'inputs',row=node[side]?.[index];if(row){if(row.fuelConsumer&&node.fuelExpanded!==true)return null;index=visualRows(node,side).findIndex(value=>value.id===row.id);if(row.fuelConsumer){const normal=visualRows(node,'inputs').filter(r=>!r.fuelConsumer).length,base=Math.max(node.collapsed?0:1,normal,node.outputs.length);index+=base-normal;}}
    const fuelOffset=row?.fuelConsumer?step:0;
    return {x:node.x+(type==='output'?layout.width:0),y:node.y+layout.firstPortY+fuelOffset+(index+(['splitter','collector'].includes(node.kind)&&type==='output'?node.inputs.length:0))*layout.rowHeight};
  }
  function insertPointIndex(path,p){
    let index=0,distance=Infinity;
    for(let i=0;i<path.length-1;i++){
      const a=path[i],b=path[i+1],dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy;
      const t=length?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/length)):0;
      const d=(p.x-a.x-t*dx)**2+(p.y-a.y-t*dy)**2;
      if(d<distance){distance=d;index=i;}
    }
    return index;
  }
  function totalsForNodes(calculation,nodeIds){
    const totals=new Map();
    function total(key,item,category='items',baseItem=item){key=category+':'+key;if(!totals.has(key))totals.set(key,{key,item,baseItem,category,produced:0,consumed:0,shortage:0,surplus:0});return totals.get(key);}
    for(const entry of [...Object.values(calculation.inputs),...Object.values(calculation.outputs)]){
      if(!nodeIds.has(entry.node))continue;
      if(entry.category==='fuel'&&entry.fuelDemand){for(const d of entry.fuelDemand){const semantic=typeof module!=='undefined'?require('./semantics.js'):root.FactorySemantics,v=d.variant,t=total(v?.key||String(d.item).trim().toLowerCase(),v?semantic.label(v):d.item,'fuel',v?.base||d.baseItem);if(d.unit||v?.fuel?.energyOnly)t.unit=d.unit||'W';t.consumed+=d.required;t.shortage+=d.shortage;}continue;}
      if(entry.variants){
        const semantic=typeof module!=='undefined'?require('./semantics.js'):root.FactorySemantics;
        for(const v of entry.variants){const t=total(v.variant.key,semantic.label(v.variant),entry.category||'items',v.variant.base);if(v.variant.fuel?.energyOnly)t.unit='W';if('sent' in entry){if(!entry.passThrough)t.produced+=v.rate;const sent=v.sent-(entry.fuelSentByVariant?.[v.variant.key]||0);t.surplus+=Math.max(0,v.variant.fuel?.energyOnly?balancedDifference(v.rate,sent):v.rate-sent);}else if(!entry.passThrough)t.consumed+=v.rate;}
        if((entry.shortage??0)>1e-7){const v=entry.variants.length===1?entry.variants[0].variant:entry.variants.length===0?entry.unmatchedVariant:null;total(v?.key||entry.item.trim().toLowerCase(),v?semantic.label(v):entry.item,entry.category||'items',v?.base||entry.item).shortage+=entry.shortage;}
        continue;
      }
      const t=total(entry.item.trim().toLowerCase(),entry.item,entry.category||'items');
      if('sent' in entry){const produced=entry.actualRate??entry.rate;t.produced+=produced;t.surplus+=Math.max(0,produced-entry.sent+(entry.fuelSent||0));t.shortage+=entry.shortage??0;}
      else {t.consumed+=entry.actualRate??entry.rate;t.shortage+=entry.shortage??Math.max(0,entry.rate-entry.received);}
    }
    return [...totals.values()];
  }
  function duplicate(node,makeId) {
    const copy=JSON.parse(JSON.stringify(node));
    const ids=new Map();
    function visit(n){ids.set(n.id,makeId());n.id=ids.get(n.id);for(const row of [...n.inputs,...n.outputs]){ids.set(row.id,makeId());row.id=ids.get(row.id);}if(n.kind==='container'){for(const child of n.content.nodes)visit(child);for(const e of n.content.edges){ids.set(e.id,makeId());e.id=ids.get(e.id);}}}
    function remap(n){if(n.portOrder)for(const side of ['inputs','outputs'])if(n.portOrder[side])n.portOrder[side]=n.portOrder[side].map(id=>ids.get(id)||id);for(const row of [...n.inputs,...n.outputs])if(row.members)row.members=row.members.map(id=>ids.get(id)||id);if(n.kind==='container'){n.exposed=(n.exposed||[]).map(id=>ids.get(id)||id);for(const e of n.content.edges){e.from=ids.get(e.from)||e.from;e.to=ids.get(e.to)||e.to;}for(const child of n.content.nodes)remap(child);}}
    visit(copy);remap(copy);copy.x+=48;copy.y+=48;
    return copy;
  }
  function pathMidpoint(points){
    if(!points.length)return {x:0,y:0};
    const lengths=points.slice(1).map((p,i)=>Math.hypot(p.x-points[i].x,p.y-points[i].y));let left=lengths.reduce((s,v)=>s+v,0)/2;
    for(let i=0;i<lengths.length;i++){if(left<=lengths[i]&&lengths[i]>0){const t=left/lengths[i];return {x:points[i].x+(points[i+1].x-points[i].x)*t,y:points[i].y+(points[i+1].y-points[i].y)*t};}left-=lengths[i];}
    return {...points[0]};
  }
  const api={balancedDifference,wireGeometry,wirePointAt,wireMidpoint,wireFlowArrows,visualRows,reorderRow,calculate,calculateActual,rate,chains,wirePath,duplicate,snap,snapCenter,nodeLayout,portPosition,insertPointIndex,totalsForNodes,pathMidpoint};
  if (typeof module!=='undefined') module.exports=api; else root.FactoryModel=api;
})(globalThis);
