(function(root){
const uiText=(message,values=[])=>globalThis.FactoryI18n?globalThis.FactoryI18n.t(message,values):message.replace(/\{(\d+)\}/g,(_,i)=>String(values[i]));

 function channel(n){return typeof n.channel==='string'?n.channel.trim():'';}
 function links(nodes){const portals=nodes.filter(n=>n.kind==='portal'),edges=[];for(const from of portals.filter(n=>n.direction==='in'))for(const to of portals.filter(n=>n.direction==='out'&&channel(n)&&channel(n)===channel(from)))edges.push({id:'@portal:'+from.id+':'+to.id,from:from.outputs[0].id,to:to.inputs[0].id,portal:true});return edges;}
 function related(nodes,id){const result=[];function walk(list,path,names){for(const n of list){if(n.kind==='portal'&&channel(n)===id)result.push({node:n,path:[...path],location:[uiText("Схема"),...names].join(' / ')});if(n.kind==='container')walk(n.content.nodes,[...path,n.id],[...names,n.name]);}}walk(nodes,[],[]);return result;}
 const api={channel,links,related};if(typeof module!=='undefined')module.exports=api;else root.FactoryPortals=api;
})(globalThis);
