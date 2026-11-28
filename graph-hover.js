(function(root){
 const key=value=>String(value||'').trim().toLowerCase();
 function related(nodes,edges,primary,itemsForEdge=null){
  const ports=new Map(nodes.flatMap(n=>[...n.inputs,...n.outputs].map(r=>[r.id,{node:n.id,item:r.item}]))),result={primaryNodes:new Set(),primaryEdges:new Set(),nodes:new Set(),edges:new Set()};
  const endpoints=e=>[ports.get(e.from)?.node,ports.get(e.to)?.node].filter(Boolean),add=e=>{result.edges.add(e.id);for(const id of endpoints(e))result.nodes.add(id);};
  if(primary?.node){const n=nodes.find(n=>n.id===primary.node);if(!n||n.kind==='frame')return result;result.primaryNodes.add(n.id);for(const edge of edges)if(endpoints(edge).includes(n.id))result.edges.add(edge.id);}
  if(primary?.edge){const first=edges.find(e=>e.id===primary.edge);if(!first)return result;result.primaryEdges.add(first.id);const anchors=new Set(endpoints(first)),itemKeys=e=>new Set((itemsForEdge?.(e)||[ports.get(e.from)?.item]).map(key).filter(Boolean)),items=itemKeys(first);for(const id of anchors)result.nodes.add(id);
   for(const edge of edges)if(edge.id!==first.id&&endpoints(edge).some(id=>anchors.has(id))&&[...itemKeys(edge)].some(item=>items.has(item)))add(edge);
  }
  return result;
 }
 if(typeof module!=='undefined'){module.exports={related};return;}
 let primary=null,queued=false;
 function clear(){primary=null;for(const el of document.querySelectorAll('.hover-primary,.hover-related'))el.classList.remove('hover-primary','hover-related');}
 function refresh(){
  if(!primary||document.documentElement.dataset.hoverHighlights!=='on'){clear();return;}for(const el of document.querySelectorAll('.hover-primary,.hover-related'))el.classList.remove('hover-primary','hover-related');
  const visible=state.edges.filter(e=>portPoint(e.from)&&portPoint(e.to)),selection=related(state.nodes,visible,primary,e=>{const values=calculation?.outputs[e.from]?.variants?.map(v=>v.variant.base);return values?.length?values:[portInfo(e.from)?.row.item];});
  const mark=(ids,attribute,cls)=>{for(const id of ids)for(const el of document.querySelectorAll('['+attribute+'="'+CSS.escape(id)+'"]'))el.classList.add(cls);};mark(selection.nodes,'data-node','hover-related');mark(selection.edges,'data-edge','hover-related');mark(selection.primaryNodes,'data-node','hover-primary');mark(selection.primaryEdges,'data-edge','hover-primary');
 }
 const viewport=document.getElementById('viewport');viewport.addEventListener('pointerover',e=>{if(brush||drag||document.documentElement.dataset.hoverHighlights!=='on'){clear();return;}const node=e.target.closest('[data-node]'),edge=e.target.closest('[data-edge]'),next=node?{node:node.dataset.node}:edge?{edge:edge.dataset.edge}:null;if(primary?.node===next?.node&&primary?.edge===next?.edge)return;primary=next;refresh();});viewport.addEventListener('pointerleave',clear);
 const observer=new MutationObserver(()=>{if(!primary||queued)return;queued=true;requestAnimationFrame(()=>{queued=false;refresh();});});for(const id of ['nodes','wires'])observer.observe(document.getElementById(id),{childList:true});
 new MutationObserver(()=>{if(document.documentElement.dataset.hoverHighlights!=='on')clear();}).observe(document.documentElement,{attributes:true,attributeFilter:['data-hover-highlights']});
 root.FactoryGraphHover={related,refresh,clear};
})(globalThis);
