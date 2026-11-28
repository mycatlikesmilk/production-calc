(function(root){
 const key=v=>String(v).trim().toLowerCase();
 function records(sources,nodes){
  const result=[],add=(object,values,kind,location,required,set)=>result.push({object,values:[...new Map(values.filter(Boolean).map(v=>[key(v),v])).values()],kind,location,required,set});
  for(const source of sources){for(const recipe of source.data.recipes||[])add(recipe,recipe.processTypes??[recipe.processType||'General'],'recipe',source.name+' · '+recipe.name,true,values=>{recipe.processTypes=values;recipe.processType=values[0];});for(const type of source.data.nodeTypes||[])add(type,type.processTypes||[],'type',source.name+' · '+type.name,false,values=>type.processTypes=values);}
  function visit(ns,path=''){for(const n of ns){if(n.kind==='container'){visit(n.content.nodes,path+n.name+' / ');continue;}if(n.kind)continue;add(n,n.processTypes||[],'node-type',path+n.name,false,values=>n.processTypes=values);if(n.recipeProcessTypes||n.processType)add(n,n.recipeProcessTypes??[n.processType],'node-recipe',path+n.name,true,values=>{n.recipeProcessTypes=values;n.processType=values[0];});}}
  visit(nodes);return result;
 }
 function list(sources,nodes){const entries=new Map();for(const r of records(sources,nodes))for(const name of r.values){const k=key(name);if(!entries.has(k))entries.set(k,{name,uses:[]});entries.get(k).uses.push({kind:r.kind,location:r.location});}return [...entries.values()].sort((a,b)=>a.name.localeCompare(b.name));}
 function update(sources,nodes,name,replacement=null){
  const target=key(name),next=replacement?.trim();if(replacement!==null&&(!next||next.length>80))throw Error('Name must contain 1–80 characters');const changes=records(sources,nodes).filter(r=>r.values.some(v=>key(v)===target)).map(r=>({r,values:[...new Map(r.values.flatMap(v=>key(v)===target?(next?[next]:[]):[v]).map(v=>[key(v),v])).values()]}));
  const blocked=changes.filter(c=>c.r.required&&!c.values.length);if(blocked.length){const error=Error('Processing type is required: '+blocked.map(c=>c.r.location).join(', '));error.locations=blocked.map(c=>c.r.location);throw error;}
  for(const c of changes)c.r.set(c.values);return changes.length;
 }
 const api={list,update};if(typeof module!=='undefined')module.exports=api;else root.FactoryProcessingTypes=api;
})(globalThis);
