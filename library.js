(function(root){
const uiText=(message,values=[])=>globalThis.FactoryI18n?globalThis.FactoryI18n.t(message,values):message.replace(/\{(\d+)\}/g,(_,i)=>String(values[i]));

 const formulas=typeof module!=='undefined'?require('./formulas.js'):root.FactoryFormulas;
 const semantic=typeof module!=='undefined'?require('./semantics.js'):root.FactorySemantics;
 const consumption=typeof module!=='undefined'?require('./consumption.js'):root.FactoryConsumption;
 const icons=typeof module!=='undefined'?require('./icons.js'):root.FactoryIcons;
 const key=name=>String(name).trim().toLowerCase();
 const allNodes=nodes=>nodes.flatMap(n=>n.kind==='container'?[n,...allNodes(n.content.nodes)]:[n]);
 const palette=['#86b875','#c69b67','#79aec7','#ca858f','#aa92ca','#d1b85e','#68b5a0','#b3a592'];
 function defaultColor(name){let hash=0;for(const ch of key(name))hash=(hash*31+ch.codePointAt(0))>>>0;return palette[hash%palette.length];}
 function processingTypes(value){if(!Array.isArray(value)||value.length>100||value.some(name=>typeof name!=='string'||!name.trim()||name.trim().length>80))throw Error(uiText("Укажите типы обработки названиями до 80 символов"));return [...new Map(value.map(name=>[key(name),name.trim()])).values()];}
 function recipeTypes(recipe){
  const values=recipe.recipeProcessTypes??((recipe.x!==undefined||recipe.machines!==undefined)?undefined:recipe.processTypes),types=processingTypes(values??[recipe.processType??recipe.name??'General']);if(!types.length)throw Error(uiText('Укажите хотя бы один тип обработки'));return types;
 }
 function subtype(type,id,name){return (type?.subtypes||[]).find(s=>s.id===id)||(name?(type?.subtypes||[]).find(s=>key(s.name)===key(name)):undefined);}
 function machineName(type,subtypeId){const variant=subtype(type,subtypeId);return type.name+(variant?' · '+variant.name:'');}
 function normalizeSubtypes(type){
  if(type.subtypes===undefined)return [];if(!Array.isArray(type.subtypes)||type.subtypes.length>100)throw Error(uiText('Максимум 100 подтипов'));
  const ids=new Set(),names=new Set();return type.subtypes.map(s=>{if(!s||typeof s.id!=='string'||!s.id||s.id.length>150||ids.has(s.id)||typeof s.name!=='string'||!s.name.trim()||s.name.trim().length>80||names.has(key(s.name)))throw Error(uiText('Некорректный или повторяющийся подтип'));ids.add(s.id);names.add(key(s.name));const baseEfficiency=s.baseEfficiency??type.baseEfficiency??100;if(!Number.isFinite(baseEfficiency)||baseEfficiency<0||baseEfficiency>10000)throw Error(uiText('Базовая эффективность: от 0 до 10000%'));const icon=icons.normalize(s.icon);return formulas.preserve(s,{id:s.id,name:s.name.trim(),baseEfficiency,...(s.efficiencyUnit==='factor'?{efficiencyUnit:'factor'}:{}),...(s.consumers!==undefined?{consumers:consumption.normalize(s.consumers)}:{}),...(icon?{icon}:{})});});
 }
 function machineSettings(type,subtypeId){if(type.abstract!==undefined&&typeof type.abstract!=='boolean')throw Error(uiText('Некорректное требование подтипа'));const baseEfficiency=subtype(type,subtypeId)?.baseEfficiency??type.baseEfficiency??100;if(!Number.isFinite(baseEfficiency)||baseEfficiency<0||baseEfficiency>10000)throw Error(uiText("Базовая эффективность: от 0 до 10000%"));if(type.acceptAllRecipes!==undefined&&typeof type.acceptAllRecipes!=='boolean')throw Error(uiText("Некорректная совместимость узла"));return {consumers:consumption.normalize(subtype(type,subtypeId)?.consumers??type.consumers??[]),baseEfficiency,acceptAllRecipes:type.acceptAllRecipes??false,processTypes:processingTypes(type.processTypes??[type.name])};}
 function canProcess(type,recipe){if(!type||type.typeId===null&&!type.id)return true;if(type.acceptAllRecipes)return true;const categories=new Set(recipeTypes(recipe).map(key));return (type.processTypes??[type.processType||type.name]).some(name=>categories.has(key(name)));}
 function itemAppearance(item){
  const raw=item.appearance??{};if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error(uiText('Некорректный стиль предмета'));
  const borderStyle=raw.borderStyle??'none',borderColor=raw.borderColor??item.color??'#888888',lineWidth=raw.lineWidth??1.8,lineStyle=raw.lineStyle??'solid',borderWidth=raw.borderWidth??0,cornerRadius=raw.cornerRadius??0;
  if(!Number.isFinite(cornerRadius)||cornerRadius<0||cornerRadius>1000||!Number.isFinite(borderWidth)||borderWidth<0||borderWidth>12||!['none','solid','dashed','dotted'].includes(borderStyle)||!/^#[0-9a-f]{6}$/i.test(borderColor)||!Number.isFinite(lineWidth)||lineWidth<.5||lineWidth>12||!['solid','dashed','dotted','dash-dot','flow'].includes(lineStyle))throw Error(uiText('Некорректный стиль предмета'));
  return {borderStyle,borderColor,borderWidth,lineWidth,lineStyle,cornerRadius};
 }
 function normalizeTransports(rows=[]){
  if(!Array.isArray(rows)||rows.length>500)throw Error(uiText('Некорректные транспортные профили'));const ids=new Set(),names=new Set();
  function variant(r){if(!r||typeof r.id!=='string'||!r.id||r.id.length>500||typeof r.name!=='string'||!r.name.trim()||r.name.length>80||!Number.isFinite(r.rate)||r.rate<=0||r.rate>1e12)throw Error(uiText('Укажите уникальное название и положительную скорость транспорта'));const icon=icons.normalize(r.icon);return formulas.preserve(r,{id:r.id,name:r.name.trim(),rate:r.rate,...(icon?{icon}:{})});}
  return rows.map(r=>{const base=variant(r);if(ids.has(r.id)||names.has(key(r.name)))throw Error(uiText('Укажите уникальное название и положительную скорость транспорта'));ids.add(r.id);names.add(key(r.name));if(r.abstract!==undefined&&typeof r.abstract!=='boolean')throw Error(uiText('Некорректное требование подтипа'));if(r.subtypes!==undefined){if(!Array.isArray(r.subtypes)||r.subtypes.length>100)throw Error(uiText('Максимум 100 подтипов'));const subIds=new Set(),subNames=new Set();base.subtypes=r.subtypes.map(v=>{const item=variant(v);if(subIds.has(item.id)||subNames.has(key(item.name)))throw Error(uiText('Некорректный или повторяющийся подтип'));subIds.add(item.id);subNames.add(key(item.name));return item;});}if(r.abstract!==undefined)base.abstract=r.abstract;return base;});
 }
 function normalize(data){
  if(!data||!Array.isArray(data.items)||!Array.isArray(data.recipes)||data.items.length>5000||data.recipes.length>500)throw Error(uiText("Некорректная библиотека"));
  const transports=normalizeTransports(data.transports),variables=formulas.variables(data.variables);
  const names=new Set(),ids=new Set();
  if(!Array.isArray(data.nodeTypes??[])||(data.nodeTypes??[]).length>500)throw Error(uiText("Некорректные типы узлов"));
  const typeIds=new Set(),typeNames=new Set(),nodeTypes=(data.nodeTypes||[]).map(t=>{if(typeof t.id!=='string'||!t.id||typeIds.has(t.id)||typeof t.name!=='string'||!t.name.trim()||t.name.length>80||typeNames.has(key(t.name)))throw Error(uiText("Некорректный или повторяющийся тип узла"));typeIds.add(t.id);typeNames.add(key(t.name));if(t.color!==undefined&&!/^#[0-9a-f]{6}$/i.test(t.color))throw Error(uiText('Некорректный цвет узла'));const icon=icons.normalize(t.icon);return {id:t.id,name:t.name.trim(),...machineSettings(t),...(t.efficiencyUnit==='factor'?{efficiencyUnit:'factor'}:{}),...(t.abstract!==undefined?{abstract:t.abstract}:{}),...(t.subtypes!==undefined?{subtypes:normalizeSubtypes(t)}:{}),...(t.color?{color:t.color}:{}),...(icon?{icon}:{})};});
  const items=data.items.map(item=>{if(typeof item.name!=='string'||!item.name.trim()||item.name.length>80||!/^#[0-9a-f]{6}$/i.test(item.color)||names.has(key(item.name)))throw Error(uiText("Некорректный предмет или повторное название"));names.add(key(item.name));const extra={};if(item.appearance!==undefined)extra.appearance=itemAppearance(item);if(item.fuel)extra.fuel=consumption.fuel(item.fuel);if(item.tags)extra.tags=semantic.tags(item.tags);if(item.data)extra.data=semantic.data(item.data);const icon=icons.normalize(item.icon);return {name:item.name.trim(),color:item.color,...(icon?{icon}:{}),...extra};});
  const positive=v=>typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=1e12;
  const recipes=data.recipes.map(r=>{
   if(typeof r.id!=='string'||!r.id||ids.has(r.id)||typeof r.name!=='string'||!r.name.trim()||!positive(r.seconds)||!Array.isArray(r.inputs)||!Array.isArray(r.outputs)||r.inputs.length+r.outputs.length>100)throw Error(uiText("Некорректный рецепт библиотеки"));
   ids.add(r.id);const row=item=>{if(typeof item.item!=='string'||!item.item.trim()||item.item.length>80||!(positive(item.amount)||(item.amount===0&&Array.isArray(item.yieldParts))))throw Error(uiText("Некорректный предмет рецепта"));return {item:item.item.trim(),amount:item.amount};};
   if(r.quantityMode!==undefined&&!['cycle','time'].includes(r.quantityMode))throw Error(uiText('Некорректный режим количества'));
   if(r.color!==undefined&&!/^#[0-9a-f]{6}$/i.test(r.color))throw Error(uiText("Некорректный цвет рецепта"));
   const icon=icons.normalize(r.icon);let preferred=r.typeId;
   if(r.processType===undefined&&r.processTypes===undefined&&!nodeTypes.some(type=>type.id===preferred)){
    let type=nodeTypes.find(type=>key(type.name)===key(r.name));if(!type){let id=preferred||'type:'+key(r.name),suffix=1;while(nodeTypes.some(type=>type.id===id))id='type:'+key(r.name)+':'+suffix++;type={id,name:r.name.trim().slice(0,80),baseEfficiency:100,acceptAllRecipes:false,processTypes:[r.name.trim().slice(0,80)]};nodeTypes.push(type);}preferred=type.id;
   }
   const processTypes=processingTypes(r.processTypes??[r.processType??nodeTypes.find(type=>type.id===preferred)?.name??r.name]);if(!processTypes.length)throw Error(uiText('Укажите хотя бы один тип обработки'));const processType=processTypes[0];
   const normalized=semantic.validateNode({...r,inputs:r.inputs.map((v,i)=>({...v,...row(v),id:'i'+i})),outputs:r.outputs.map((v,i)=>({...v,...row(v),id:'o'+i}))});
   const input=v=>({...row(v),...(v.followSource?{followSource:true}:{}),...(v.acceptTags.length?{acceptTags:v.acceptTags}:{}),...(Object.keys(v.matchData).length?{matchData:v.matchData}:{})});
   const output=v=>({...row(v),...(v.yieldParts?{yieldParts:v.yieldParts}:{}),...(v.action==='create'&&v.chance!==100?{chance:v.chance}:{}),...(v.action==='modify'?{action:'modify',sourceInput:v.sourceInput}:{}),...(v.change.script||v.change.label||v.change.tagsAdd.length||v.change.tagsRemove.length||Object.keys(v.change.data).length?{change:v.change}:{})});
   return {id:r.id,name:r.name.trim(),processType,processTypes,seconds:r.seconds,...(r.quantityMode==='time'?{quantityMode:'time'}:{}),inputs:normalized.inputs.map(input),outputs:normalized.outputs.map(output),...(icon?{icon}:{}),...(r.color?{color:r.color}:{}),...(preferred?{typeId:String(preferred)}:{}),...(r.subtitle?{subtitle:r.subtitle}:{}),...(normalized.resources?.length?{resources:JSON.parse(JSON.stringify(normalized.resources))}:{})};
  });return formulas.preserve(data,{items,recipes,nodeTypes,...(transports.length?{transports}:{}),...(variables.length?{variables}:{})});
 }
 function ensureItems(library,nodes=[]){
  const known=new Set(library.items.map(i=>key(i.name)));
  for(const n of [...allNodes(nodes),...library.recipes].filter(n=>!['container','source','sink','preview','portal','splitter','collector','counter','note','frame','passive'].includes(n.kind)))for(const r of [...n.inputs,...n.outputs])if(!['modify','pass'].includes(r.action)&&!r.acceptTags?.length&&!r.followSource&&!known.has(key(r.item))){library.items.push({name:r.item.trim(),color:defaultColor(r.item)});known.add(key(r.item));}
  for(const type of library.nodeTypes||[])for(const owner of [type,...(type.subtypes||[])])for(const c of owner.consumers||[])if(c.kind==='item'&&!known.has(key(c.name))){library.items.push({name:c.name,color:defaultColor(c.name)});known.add(key(c.name));}
  return library;
 }
 function ensureTypes(library,nodes=[]){
  library.nodeTypes??=[];
  const ensure=(id,name)=>{name=name.slice(0,80);let type=library.nodeTypes.find(t=>t.id===id)||library.nodeTypes.find(t=>key(t.name)===key(name));if(!type){let newId=id||'type:'+key(name),suffix=1;while(library.nodeTypes.some(t=>t.id===newId))newId='type:'+key(name)+':'+suffix++;type={id:newId,name,baseEfficiency:100,acceptAllRecipes:false,processTypes:[name]};library.nodeTypes.push(type);}return type.id;};
  for(const r of library.recipes)if(!r.processType&&!r.processTypes?.length){r.typeId=ensure(r.typeId,r.name);r.processType=library.nodeTypes.find(type=>type.id===r.typeId).name;}
  for(const n of allNodes(nodes))if(!['preview','portal','container','source','sink','script','splitter','collector','counter','note','frame','passive'].includes(n.kind)){const saved=library.recipes.find(r=>r.id===n.recipeId);if(n.typeId===null&&!saved?.typeId)continue;n.typeId=ensure(n.typeId||saved?.typeId,n.name);}
  return library;
 }
 function snapshot(n,id){const source={...n,inputs:n.inputs.filter(r=>!r.consumerId),id,processTypes:recipeTypes(n)};if(n.x!==undefined||n.machines!==undefined)source.icon=n.recipeIcon;return normalize({items:[],recipes:[source]}).recipes[0];}
 function instantiate(r,makeId,library,typeId,subtypeId){
  const recipe=snapshot(r,r.id),recipeIcon=recipe.icon;delete recipe.subtitle;delete recipe.icon;
  const compatible=(library?.nodeTypes||[]).filter(type=>canProcess(type,recipe)),hint=typeId??r.sourceTypeId??r.typeId,canonical=library?.typeAliases?.[hint]||hint;
  const type=compatible.find(type=>type.id===canonical)||(!typeId?compatible[0]:null);if(library&&!type)throw Error(uiText("Нет совместимого типа узла для этого рецепта"));
  if(type?.abstract&&!subtypeId)throw Error(uiText('Для этого типа необходимо выбрать подтип'));if(subtypeId&&!subtype(type,subtypeId))throw Error(uiText('Подтип не найден'));const variant=type?subtype(type,subtypeId):undefined;
  const settings=type?machineSettings(type,subtypeId):{baseEfficiency:100,acceptAllRecipes:!recipe.typeId,processTypes:recipeTypes(recipe)};
  return {...recipe,...settings,...(variant?{subtypeId:variant.id,subtypeName:variant.name}:{}),recipeProcessTypes:recipeTypes(recipe),...(!recipe.color&&type?.color?{color:type.color}:{}),typeId:type?(type.sourceTypeId||type.id):r.sourceTypeId||recipe.typeId||null,...(recipeIcon?{recipeIcon}:{}),name:type?machineName(type,subtypeId):recipe.name,recipeName:recipe.name,id:makeId(),recipeId:r.id,calculationMode:'backward',machines:1,efficiency:100,x:0,y:0,inputs:recipe.inputs.map(r=>({...r,id:makeId()})),outputs:recipe.outputs.map(r=>({...r,id:makeId()}))};
 }

 function merge(current,incoming){
  const a=ensureTypes(normalize(current)),b=ensureTypes(normalize(incoming)),items=new Map(a.items.map(i=>[key(i.name),i])),recipes=new Map(a.recipes.map(r=>[r.id,r]));
  const types=new Map(a.nodeTypes.map(t=>[t.id,t]));for(const t of b.nodeTypes){const existing=[...types.values()].find(v=>key(v.name)===key(t.name));if(existing){if(t.icon)existing.icon=t.icon;if(t.color)existing.color=t.color;if(t.subtypes)existing.subtypes=t.subtypes;if(t.abstract!==undefined)existing.abstract=t.abstract;if(t.consumers)existing.consumers=t.consumers;for(const r of b.recipes)if(r.typeId===t.id)r.typeId=existing.id;}else types.set(t.id,t);}
  for(const i of b.items)items.set(key(i.name),i);for(const r of b.recipes)recipes.set(r.id,r);
  return ensureItems(ensureTypes(normalize({items:[...items.values()],recipes:[...recipes.values()],nodeTypes:[...types.values()],transports:[...new Map([...(a.transports||[]),...(b.transports||[])].map(p=>[key(p.name),p])).values()],variables:[...new Map([...(a.variables||[]),...(b.variables||[])].map(v=>[v.name,v])).values()]})));
 }
 function renameItem(library,nodes,oldName,newName){
  const old=key(oldName),name=newName.trim();if(!name||name.length>80)throw Error(uiText("Введите название до 80 символов"));
  if(key(name)!==old&&library.items.some(i=>key(i.name)===key(name)))throw Error(uiText("Предмет с таким названием уже есть"));
  const item=library.items.find(i=>key(i.name)===old);if(!item)throw Error(uiText("Предмет не найден"));
  item.name=name;for(const type of library.nodeTypes||[])for(const owner of [type,...(type.subtypes||[])])for(const c of owner.consumers||[])if(c.kind==='item'&&key(c.name)===old)c.name=name;for(const n of [...allNodes(nodes),...library.recipes])for(const r of [...n.inputs,...n.outputs])if(key(r.item)===old)r.item=name;
 }
 function itemUsage(library,nodes,name){
  const uses=n=>[...n.inputs,...n.outputs].some(r=>!['modify','pass'].includes(r.action)&&!r.acceptTags?.length&&!r.followSource&&key(r.item)===key(name));
  const types=(library.nodeTypes||[]).filter(type=>[type,...(type.subtypes||[])].some(owner=>(owner.consumers||[]).some(c=>c.kind==='item'&&key(c.name)===key(name)))).map(type=>({id:type.id,name:type.name}));
  return {...(types.length?{types}:{}),nodes:allNodes(nodes).filter(n=>n.kind!=='container'&&uses(n)).map(n=>({id:n.id,name:n.name,subtitle:n.subtitle||''})),recipes:library.recipes.filter(uses).map(r=>({id:r.id,name:r.name,subtitle:r.subtitle||''}))};
 }
 function renameType(library,nodes,id,value){
  const type=library.nodeTypes.find(t=>t.id===id),name=value.trim();
  if(!type)throw Error(uiText("Тип узла не найден"));
  if(!name||name.length>80)throw Error(uiText("Введите название типа до 80 символов"));
  if(library.nodeTypes.some(t=>t.id!==id&&key(t.name)===key(name)))throw Error(uiText("Тип узла с таким названием уже есть"));
  const old=type.name;type.name=name;
  for(const n of allNodes(nodes))if(n.kind!=='preview'&&n.typeId===id){if(n.name===old)n.name=name;else if(n.subtypeName&&n.name===old+' · '+n.subtypeName)n.name=name+' · '+n.subtypeName;}
 }
 function deleteType(library,nodes,id){
  if(!library.nodeTypes.some(t=>t.id===id))throw Error(uiText("Тип узла не найден"));
  const usedNodes=allNodes(nodes).filter(n=>n.kind!=='preview'&&n.typeId===id),recipes=[];
  if(usedNodes.length||recipes.length)throw Error([usedNodes.length?uiText("Используется в узлах: ")+usedNodes.map(n=>'«'+n.name+'»').join(', '):'',recipes.length?uiText("Используется в рецептах: ")+recipes.map(r=>'«'+r.name+'»').join(', '):''].filter(Boolean).join('. ')+uiText(". Сначала смените их тип или удалите их."));
  library.nodeTypes=library.nodeTypes.filter(t=>t.id!==id);for(const recipe of library.recipes)if(recipe.typeId===id)delete recipe.typeId;
 }
 function applyRecipe(n,r,makeId){
  if(n.kind==='preview'||!canProcess(n,r))throw Error(uiText("Узел не поддерживает тип обработки этого рецепта"));
  const next=instantiate(r,makeId),mapping=new Map();
  for(const type of ['inputs','outputs']){const free=[...next[type]];for(const old of n[type]){const i=free.findIndex(row=>key(row.item)===key(old.item)&&(row.action||'create')===(old.action||'create'));if(i>=0){const matched=free.splice(i,1)[0];mapping.set(old.id,matched.id);if(old.transport)matched.transport=JSON.parse(JSON.stringify(old.transport));if(type==='outputs'&&old.requirement!==undefined)matched.requirement=old.requirement;}}}
  if(n.portOrder)for(const side of ['inputs','outputs'])if(n.portOrder[side])n.portOrder[side]=n.portOrder[side].map(id=>mapping.get(id)).filter(Boolean);
  for(const row of n.inputs.filter(r=>r.consumerId)){next.inputs.push(row);mapping.set(row.id,row.id);}n.inputs=next.inputs;n.outputs=next.outputs;n.seconds=next.seconds;n.quantityMode=r.quantityMode||'cycle';if(n.formulas)delete n.formulas.seconds;if(next.formulas?.seconds){n.formulas??={};n.formulas.seconds=next.formulas.seconds;}if(next.color)n.color=next.color;else delete n.color;if(next.recipeIcon)n.recipeIcon=next.recipeIcon;else delete n.recipeIcon;delete n.subtitle;n.resources=next.resources||[];n.recipeId=r.id;n.recipeName=r.name;n.processType=r.processType||next.processType;n.recipeProcessTypes=recipeTypes(r);return mapping;
 }
 function editRecipe(library,id,draft,nodes,edges,makeId,apply=true,typeAliases={}){
  if(!library.recipes.some(r=>r.id===id))throw Error(uiText("Рецепт не найден"));
  const clean={...draft,id};delete clean.subtitle;const recipe=snapshot(clean,id);

  const updatedNodes=JSON.parse(JSON.stringify(nodes));let updatedEdges=edges.map(e=>({...e}));
  for(const node of allNodes(updatedNodes))if(node.recipeId===id){
   if(!canProcess(node,recipe)){delete node.recipeId;delete node.recipeName;continue;}
   if(!apply){node.recipeName=recipe.name;if(recipe.icon)node.recipeIcon=recipe.icon;else delete node.recipeIcon;continue;}
   const old=new Set([...node.inputs,...node.outputs].map(r=>r.id)),mapping=applyRecipe(node,{...recipe,typeId:node.typeId},makeId);
   updatedEdges=updatedEdges.flatMap(e=>{if((old.has(e.from)&&!mapping.has(e.from))||(old.has(e.to)&&!mapping.has(e.to)))return [];return [{...e,from:mapping.get(e.from)||e.from,to:mapping.get(e.to)||e.to}];});
   for(const container of allNodes(updatedNodes).filter(n=>n.kind==='container')){
    container.content.edges=container.content.edges.flatMap(e=>{if((old.has(e.from)&&!mapping.has(e.from))||(old.has(e.to)&&!mapping.has(e.to)))return [];return [{...e,from:mapping.get(e.from)||e.from,to:mapping.get(e.to)||e.to}];});
    container.exposed=(container.exposed||[]).flatMap(id=>old.has(id)?mapping.has(id)?[mapping.get(id)]:[]:[id]);
    for(const r of [...container.inputs,...container.outputs])r.members=r.members.flatMap(id=>old.has(id)?mapping.has(id)?[mapping.get(id)]:[]:[id]);
   }
  }
  const updatedLibrary={...library,items:JSON.parse(JSON.stringify(library.items)),recipes:library.recipes.map(r=>r.id===id?recipe:r)};ensureItems(updatedLibrary);
  return {library:updatedLibrary,nodes:updatedNodes,edges:updatedEdges,recipe};
 }
 function normalizeSets(project){
  if(project.librarySets===undefined){const data=ensureTypes(ensureItems(normalize(project.library||{items:[],recipes:[],nodeTypes:[]})),project.nodes||[]);return {librarySets:[{id:'project-library',name:'Project library',enabled:true,data}],activeLibraryId:'project-library',library:data};}
  if(!Array.isArray(project.librarySets)||!project.librarySets.length||project.librarySets.length>32)throw Error(uiText("Допустимо от 1 до 32 библиотек"));
  const ids=new Set();const librarySets=project.librarySets.map(source=>{
   if(!source||typeof source.id!=='string'||!source.id||ids.has(source.id)||typeof source.name!=='string'||!source.name.trim()||source.name.length>80||typeof source.enabled!=='boolean')throw Error(uiText("Некорректная библиотека проекта"));ids.add(source.id);
   return {id:source.id,name:source.name.trim(),enabled:source.enabled,...(typeof source.catalogFile==='string'&&source.catalogFile.length<=255&&!/[\/\\?#\u0000-\u001f]/.test(source.catalogFile)?{catalogFile:source.catalogFile}:{}),data:ensureTypes(ensureItems(normalize(source.data)))};
  });
  for(const field of ['nodeTypes','recipes','transports','variables']){const entityIds=new Set();for(const source of librarySets)for(const entry of source.data[field]||[]){if(entityIds.has(entry.id))throw Error(uiText("Повторяющийся идентификатор в библиотеках проекта"));entityIds.add(entry.id);}}
  const active=librarySets.find(source=>source.id===project.activeLibraryId)||librarySets[0];return {librarySets,activeLibraryId:active.id,library:active.data};
 }
 function catalog(sources,fallback=false){
  // Canonical type IDs include disabled libraries so toggling never changes identity.
  const canonical=new Map(),aliases=new Map();
  for(const source of sources)for(const type of source.data.nodeTypes){const name=key(type.name);if(!canonical.has(name))canonical.set(name,type.id);aliases.set(type.id,canonical.get(name));}
  const items=new Map(),types=new Map(),recipes=new Map(),transports=new Map(),variables=new Map();
  for(const source of sources.filter(s=>s.enabled)){
   for(const variable of source.data.variables||[])variables.set(variable.name,variable);
   for(const profile of source.data.transports||[])transports.set(key(profile.name),profile);
   for(const item of source.data.items)items.set(key(item.name),item);
   for(const type of source.data.nodeTypes)types.set(aliases.get(type.id),{...type,id:aliases.get(type.id),sourceTypeId:type.id});
   for(const recipe of source.data.recipes){const typeId=aliases.get(recipe.typeId)||recipe.typeId;for(const category of recipeTypes(recipe))recipes.set(key(category)+'\0'+key(recipe.name),{recipe:{...recipe,typeId,sourceTypeId:recipe.typeId},category});}
  }
  if(fallback)for(const source of [...sources].reverse()){
   for(const profile of source.data.transports||[])if(!transports.has(key(profile.name)))transports.set(key(profile.name),profile);
   for(const item of source.data.items)if(!items.has(key(item.name)))items.set(key(item.name),item);
   for(const type of source.data.nodeTypes)if(!types.has(aliases.get(type.id)))types.set(aliases.get(type.id),{...type,id:aliases.get(type.id)});
  }
  const combined=new Map();for(const {recipe} of recipes.values())if(!combined.has(recipe.id)){const processTypes=recipeTypes(recipe).filter(type=>recipes.get(key(type)+'\0'+key(recipe.name))?.recipe.id===recipe.id);combined.set(recipe.id,{...recipe,processTypes,processType:processTypes[0]});}
  const transportAliases={};for(const source of sources)for(const p of source.data.transports||[])if(transports.has(key(p.name)))transportAliases[p.id]=transports.get(key(p.name)).id;
  return {items:[...items.values()],nodeTypes:[...types.values()],recipes:[...combined.values()],transports:[...transports.values()],variables:[...variables.values()],transportAliases,typeAliases:Object.fromEntries(aliases)};
 }
 function attach(sources,raw,name,makeId){
  if(sources.length>=32)throw Error(uiText("Максимум 32 библиотеки"));
  const data=ensureTypes(ensureItems(normalize(raw))),id=makeId(),types=new Map(data.nodeTypes.map(t=>[t.id,id+':type:'+t.id]));
  for(const variable of data.variables||[])variable.id=id+':variable:'+variable.id;
  for(const profile of data.transports||[])profile.id=id+':transport:'+profile.id;
  for(const type of data.nodeTypes)type.id=types.get(type.id);
  for(const recipe of data.recipes){recipe.id=id+':recipe:'+recipe.id;recipe.typeId=types.get(recipe.typeId);}
  const title=String(name||raw.name||'Library').trim().slice(0,80)||'Library';return {id,name:title,enabled:true,data};
 }
 const api={normalizeTransports,subtype,machineName,normalizeSubtypes,recipeTypes,itemAppearance,processingTypes,machineSettings,canProcess,normalizeSets,catalog,attach,key,defaultColor,normalize,ensureItems,ensureTypes,snapshot,instantiate,merge,renameItem,itemUsage,renameType,deleteType,applyRecipe,editRecipe};
 if(typeof module!=='undefined')module.exports=api;else root.FactoryLibrary=api;
})(globalThis);
