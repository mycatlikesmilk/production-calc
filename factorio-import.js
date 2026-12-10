// Exchange formats used by the Factorio companion mod. Clipboard reading
// happens only after a paste action.
(function(){
 const FORMAT='potok.factorio.machine',ITEM_FORMAT='potok.factorio.item',SOURCE_ID='factorio-imports';
 const text=(message,values=[])=>globalThis.FactoryI18n?.t(message,values)||message.replace(/\{(\d+)\}/g,(_,i)=>String(values[i]));
 const name=(value,label)=>{if(typeof value!=='string'||!value.trim()||value.trim().length>80)throw Error(text('Некорректное название: {0}',[label]));return value.trim();};
 const number=(value,label,min=0,max=1e12)=>{if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)throw Error(text('Некорректное число: {0}',[label]));return value;};
 const optionalColor=value=>/^#[0-9a-f]{6}$/i.test(value||'')?value:undefined;
 function decode(raw){
  if(typeof raw!=='string'||raw.length>200000)return null;
  const trimmed=raw.trim();if(!trimmed.startsWith('{')||!trimmed.includes(FORMAT))return null;
  let value;try{value=JSON.parse(trimmed);}catch{throw Error(text('Данные Factorio в буфере повреждены'));}
  if(value?.format!==FORMAT)return null;
  if(value.version!==1)throw Error(text('Версия данных Factorio не поддерживается'));
  if(!value.machine||!value.recipe||!Array.isArray(value.recipe.inputs)||!Array.isArray(value.recipe.outputs))throw Error(text('В данных Factorio нет машины или рецепта'));
  const machine={id:name(value.machine.id,'machine.id'),name:name(value.machine.name||value.machine.id,'machine.name'),baseCraftingSpeed:number(value.machine.baseCraftingSpeed,'baseCraftingSpeed',.000001,100),effectiveCraftingSpeed:number(value.machine.effectiveCraftingSpeed,'effectiveCraftingSpeed',0,10000),categories:Array.isArray(value.machine.categories)?value.machine.categories.map(v=>name(v,'category')).slice(0,100):[]};
  const recipe={id:name(value.recipe.id,'recipe.id'),name:name(value.recipe.name||value.recipe.id,'recipe.name'),category:name(value.recipe.category||'crafting','recipe.category'),seconds:number(value.recipe.seconds,'recipe.seconds',.000001,1e9)};
  const row=(entry,side)=>{if(!entry||typeof entry!=='object')throw Error(text('Некорректный предмет рецепта'));const item=name(entry.item,side+' item'),amount=number(entry.amount,side+' amount',side==='input' ? 0.000001 : 0,1e9),result={item,amount};if(side==='output'&&entry.yieldParts!==undefined){if(!Array.isArray(entry.yieldParts)||!entry.yieldParts.length||entry.yieldParts.length>100)throw Error(text('Некорректный составной выпуск'));result.yieldParts=entry.yieldParts.map(part=>({min:number(part.min,'min',0,1e9),max:number(part.max,'max',0,1e9),chance:number(part.chance,'chance',0,100)}));}else if(amount<=0)throw Error(text('Нулевой выпуск предмета'));return result;};
  recipe.inputs=value.recipe.inputs.map(v=>row(v,'input'));recipe.outputs=value.recipe.outputs.map(v=>row(v,'output'));
  if(recipe.inputs.length+recipe.outputs.length>100||!recipe.outputs.length)throw Error(text('Слишком много предметов или нет выхода рецепта'));
  machine.categories=[...new Set([...machine.categories,recipe.category])];
  const percent=machine.effectiveCraftingSpeed/machine.baseCraftingSpeed*100;if(percent>10000)throw Error(text('Скорость этой машины превышает лимит эффективности 10000%'));
  return {machine,recipe,percent,typeColor:optionalColor(value.machine.color),recipeColor:optionalColor(value.recipe.color)};
 }
 function importNode(data,point){
  if(state.nodes.length>=500)throw Error(text('Максимум 500 узлов'));
  const sets=librarySets(),existing=sets.find(source=>source.id===SOURCE_ID),sourceId=existing?.id||(!sets.some(source=>source.id===SOURCE_ID)?SOURCE_ID:uid());
  if(!existing&&sets.length>=32)throw Error(text('Максимум 32 библиотеки'));
  const source=existing?{...existing,data:structuredClone(existing.data)}:{id:sourceId,name:'Factorio',enabled:true,data:{items:[],recipes:[],nodeTypes:[]}};
  const library=source.data,typeId=sourceId+':type:'+data.machine.id,recipeId=sourceId+':recipe:'+data.recipe.id;
  const typeIndex=library.nodeTypes.findIndex(type=>type.id===typeId),oldType=library.nodeTypes[typeIndex];
  const type={...oldType,id:typeId,name:data.machine.name,baseEfficiency:data.machine.baseCraftingSpeed*100,acceptAllRecipes:false,processTypes:data.machine.categories,...(data.typeColor?{color:data.typeColor}:{})};
  if(typeIndex<0)library.nodeTypes.push(type);else library.nodeTypes[typeIndex]=type;
  const recipeIndex=library.recipes.findIndex(recipe=>recipe.id===recipeId),oldRecipe=library.recipes[recipeIndex];
  const recipe={...oldRecipe,id:recipeId,typeId,name:data.recipe.name,seconds:data.recipe.seconds,processType:data.recipe.category,processTypes:[data.recipe.category],inputs:data.recipe.inputs,outputs:data.recipe.outputs,...(data.recipeColor?{color:data.recipeColor}:{})};
  if(recipeIndex<0)library.recipes.push(recipe);else library.recipes[recipeIndex]=recipe;
  const known=new Set(library.items.map(item=>FactoryLibrary.key(item.name)));
  for(const row of [...recipe.inputs,...recipe.outputs])if(!known.has(FactoryLibrary.key(row.item))){library.items.push({name:row.item,color:FactoryLibrary.defaultColor(row.item)});known.add(FactoryLibrary.key(row.item));}
  source.data=FactoryLibrary.normalize(library);source.enabled=true;
  const nextSets=[...sets.filter(entry=>entry.id!==source.id),source],catalog=FactoryLibrary.catalog(nextSets,true),canonical=catalog.typeAliases[typeId]||typeId,savedRecipe=catalog.recipes.find(entry=>entry.id===recipeId);
  if(!savedRecipe)throw Error(text('Не удалось сохранить рецепт Factorio'));
  const node=FactoryLibrary.instantiate(savedRecipe,uid,catalog,canonical);node.efficiency=data.percent;node.editable=false;node.collapsed=true;
  const position=point||worldPoint(lastPointer);Object.assign(node,position.free?{x:position.x,y:position.y}:snapPoint(position));
  state.librarySets=nextSets;state.activeLibraryId=source.id;state.library=source.data;libraryCatalogCache=[null,null];calculationSignature=null;
  state.nodes.push(node);selected=new Set([node.id]);selectedEdge=null;nodeInspector=null;rememberNodeType(catalog.nodeTypes.find(entry=>entry.id===canonical));
  render();renderLibrary();save();notifyInfo(text('Импортировано из Factorio: {0}',[data.machine.name]));
  return true;
 }
 async function pasteFromClipboard(point){
  if(!navigator.clipboard?.readText){notifyError(text('Нет доступа к буферу обмена. Вставьте данные через меню «Помощь → Вставить данные Factorio».'));return false;}
  try{
   const data=decode(await navigator.clipboard.readText());
   if(!data)throw Error(text('В буфере обмена нет данных мода Factorio'));
   return importNode(data,point);
  }catch(error){notifyError(error.message);return false;}
 }
 function decodeItem(raw){
  if(typeof raw!=='string'||raw.length>200000)return null;
  const trimmed=raw.trim();if(!trimmed.startsWith('{')||!trimmed.includes(ITEM_FORMAT))return null;
  let value;try{value=JSON.parse(trimmed);}catch{throw Error(text('Данные Factorio в буфере повреждены'));}
  if(value?.format!==ITEM_FORMAT)return null;
  if(value.version!==1)throw Error(text('Версия данных Factorio не поддерживается'));
  const entry=value.item;if(!entry||typeof entry!=='object')throw Error(text('Некорректный предмет рецепта'));
  return {id:name(entry.id,'item.id'),name:name(entry.name||entry.id,'item.name')};
 }
 function importItem(entry){
  const sets=librarySets(),existing=sets.find(source=>source.id===SOURCE_ID),sourceId=existing?.id||SOURCE_ID;
  if(!existing&&sets.length>=32)throw Error(text('Максимум 32 библиотеки'));
  const source=existing?{...existing,data:structuredClone(existing.data)}:{id:sourceId,name:'Factorio',enabled:true,data:{items:[],recipes:[],nodeTypes:[]}};
  if(!source.data.items.some(item=>FactoryLibrary.key(item.name)===FactoryLibrary.key(entry.name)))source.data.items.push({name:entry.name,color:FactoryLibrary.defaultColor(entry.name)});
  source.data=FactoryLibrary.normalize(source.data);source.enabled=true;
  state.librarySets=[...sets.filter(value=>value.id!==source.id),source];state.activeLibraryId=source.id;state.library=source.data;libraryCatalogCache=[null,null];calculationSignature=null;
  render();renderLibrary();updateItemSuggestions();save();notifyInfo(text('Импортирован предмет Factorio: {0}',[entry.name]));return true;
 }
 async function pasteAnythingFromClipboard(){
  if(!navigator.clipboard?.readText)return false;
  try{
   const raw=await navigator.clipboard.readText(),item=decodeItem(raw);
   if(item)return importItem(item);
   const machine=decode(raw);return machine?importNode(machine):false;
  }catch(error){if(error?.name==='NotAllowedError'&&selectionClipboard)return false;notifyError(error.message);return true;}
 }
 function openManual(){
  let dialog=document.getElementById('factorio-import-dialog');
  if(!dialog){dialog=document.createElement('dialog');dialog.id='factorio-import-dialog';dialog.innerHTML=`<form method="dialog"><div class="popover-heading"><strong>${text('Импорт из Factorio')}</strong><button type="button" data-close-factorio>×</button></div><p class="metadata-note">${text('Вставьте сюда текст из окна мода Factorio.')}</p><textarea id="factorio-import-text" rows="8" spellcheck="false" aria-label="${text('Данные Factorio')}"></textarea><div class="dialog-actions"><button type="submit">${text('Создать узел')}</button></div></form>`;document.body.append(dialog);dialog.querySelector('[data-close-factorio]').onclick=()=>dialog.close();dialog.querySelector('form').onsubmit=e=>{e.preventDefault();try{const data=decode(dialog.querySelector('textarea').value);if(!data)throw Error(text('Это не данные мода Factorio'));importNode(data);dialog.close();}catch(error){notifyError(error.message);}};}
  dialog.querySelector('textarea').value='';dialog.showModal();dialog.querySelector('textarea').focus();
 }
 window.FactoryFactorioImport={pasteFromClipboard,pasteAnythingFromClipboard,decode,decodeItem,importNode,importItem,openManual};
})();
