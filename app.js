const uiText=(message,values=[])=>globalThis.FactoryI18n?globalThis.FactoryI18n.t(message,values):message.replace(/\{(\d+)\}/g,(_,i)=>String(values[i]));
const $=s=>document.querySelector(s);
const uid=()=>globalThis.crypto?.randomUUID?.()||`id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const item=(name,amount=1)=>({id:uid(),item:name,amount});
const STORAGE='potok-factory-v1',GRID=24;
function example(){return {version:1,projectId:uid(),name:'Untitled',nodes:[],edges:[],theme:'dark',unit:'s',balanceMode:'compact',chainNames:{},library:{items:[],recipes:[],nodeTypes:[]},canvas:FactoryCanvas.normalize(),view:{x:0,y:0,zoom:1}};}
function validate(s,depth=0,ids=new Set()){
 if(depth>8)throw Error(uiText("Максимум 8 уровней контейнеров"));
 if(!s||s.version!==1||!Array.isArray(s.nodes)||!Array.isArray(s.edges)||s.nodes.length>500||s.edges.length>5000)throw Error(uiText("Неверный формат схемы"));
 const ins=new Map(),outs=new Map();
 const checkId=v=>{if(typeof v!=='string'||!v||ids.has(v))throw Error(uiText("Некорректные идентификаторы"));ids.add(v);};
 const positive=v=>typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=1e12;
 for(const n of s.nodes){
  checkId(n.id);
   if(n.multiplierGroup!==undefined){const g=n.multiplierGroup;if(!g||typeof g.id!=='string'||!g.id||g.id.length>150||typeof g.name!=='string'||!g.name.trim()||g.name.length>100||!Number.isInteger(g.multiplier)||g.multiplier<1||g.multiplier>1000000)throw Error(uiText('Некорректная группа узлов'));}

  if(ids.size>10000)throw Error(uiText("Слишком много элементов в схеме"));
  if(n.kind==='container'){
   if(!n.content||!Array.isArray(n.content.nodes)||!Array.isArray(n.content.edges))throw Error(uiText("Некорректное содержимое контейнера"));
   if(!Array.isArray(n.exposed??[])||(n.exposed||[]).some(id=>typeof id!=='string'))throw Error(uiText("Некорректные порты контейнера"));
   if(!n.origin||![n.origin.x,n.origin.y].every(Number.isFinite))n.origin={x:n.x,y:n.y};
   const inner=validate({...s,nodes:n.content.nodes,edges:n.content.edges,view:n.content.view},depth+1,ids);n.content={nodes:inner.nodes,edges:inner.edges,view:inner.view};s.library=inner.library;FactoryContainers.refresh(n,FactoryLibrary.catalog(inner.librarySets,true));
  }
  if(typeof n.name!=='string'||!n.name.trim()||!positive(n.seconds)||!positive(n.machines)||!Number.isFinite(n.x)||!Number.isFinite(n.y)||!Array.isArray(n.inputs)||!Array.isArray(n.outputs)||n.inputs.length+n.outputs.length>(n.kind==='container'?1000:100))throw Error(uiText("Некорректный рецепт"));
  if(n.subtypeId!==undefined&&(typeof n.subtypeId!=='string'||!n.subtypeId||n.subtypeId.length>150))throw Error(uiText('Подтип не найден'));if(n.subtypeName!==undefined&&(typeof n.subtypeName!=='string'||n.subtypeName.length>80))throw Error(uiText('Некорректный подтип'));
  if(n.recipeProcessTypes!==undefined){n.recipeProcessTypes=FactoryLibrary.processingTypes(n.recipeProcessTypes);if(!n.recipeProcessTypes.length)throw Error(uiText('Укажите хотя бы один тип обработки'));n.processType=n.recipeProcessTypes[0];}
  n.efficiency??=100;if(n.baseEfficiency!==undefined&&(!Number.isFinite(n.baseEfficiency)||n.baseEfficiency<0||n.baseEfficiency>10000))throw Error(uiText("Базовая эффективность: от 0 до 10000%"));
  if(n.fuelExpanded!==undefined&&typeof n.fuelExpanded!=='boolean')throw Error(uiText('Некорректное состояние топлива'));
  if(n.editable!==undefined&&typeof n.editable!=='boolean')throw Error(uiText('Некорректное состояние редактирования узла'));
  if(n.disabled!==undefined&&typeof n.disabled!=='boolean')throw Error(uiText("Некорректное состояние узла"));
  if(n.icon!==undefined)n.icon=FactoryIcons.normalize(n.icon);if(n.recipeIcon!==undefined)n.recipeIcon=FactoryIcons.normalize(n.recipeIcon);
  if(n.collapsed!==undefined&&typeof n.collapsed!=='boolean')throw Error(uiText("Некорректный режим сворачивания узла"));
 if(n.portOrder!==undefined){if(!n.portOrder||typeof n.portOrder!=='object'||Array.isArray(n.portOrder)||['inputs','outputs'].some(side=>n.portOrder[side]!==undefined&&(!Array.isArray(n.portOrder[side])||n.portOrder[side].length>100||n.portOrder[side].some(id=>typeof id!=='string'))))throw Error(uiText('Некорректный порядок предметов'));for(const side of ['inputs','outputs'])if(n.portOrder[side])n.portOrder[side]=FactoryModel.visualRows(n,side).map(row=>row.id);}
  if(n.color!==undefined&&!/^#[0-9a-f]{6}$/i.test(n.color))throw Error(uiText("Некорректный цвет узла"));
  if(typeof n.efficiency!=='number'||!Number.isFinite(n.efficiency)||n.efficiency<0||n.efficiency>10000)throw Error(uiText("Эффективность должна быть от 0 до 10000%"));
  for(const [rows,map] of [[n.inputs,ins],[n.outputs,outs]])for(const r of rows){checkId(r.id);if(typeof r.item!=='string'||!r.item.trim()||!(positive(r.amount)||(rows===n.outputs&&r.amount===0&&Array.isArray(r.yieldParts))))throw Error(uiText("Некорректный предмет"));map.set(r.id,{node:n.id,row:r,kind:n.kind,direction:n.direction});}
  for(const r of n.outputs)if(!Number.isFinite(r.requirement??0)||(r.requirement??0)<0||(r.requirement??0)>1e12)throw Error(uiText("Некорректное требование выпуска"));
  if(n.kind!=='container')FactorySemantics.validateNode(n);
  // Preserve coordinates placed with Shift, including after reload.
 }
 const pairs=new Set();
 for(const e of s.edges){
  checkId(e.id);const a=outs.get(e.from),b=ins.get(e.to),pair=e.from+'|'+e.to;
  if((a?.kind==='portal'&&a.direction!=='out')||(b?.kind==='portal'&&b.direction!=='in'))throw Error(uiText("Связь подключена к скрытой стороне портала"));
  if(!a||!b||a.node===b.node||pairs.has(pair)||(!b.row.acceptTags?.length&&!b.row.followSource&&!['modify','pass'].includes(a.row.action)&&a.row.item.trim().toLowerCase()!==b.row.item.trim().toLowerCase()))throw Error(uiText("Некорректная связь"));
  if(e.cornerRadius!==undefined&&(!Number.isFinite(e.cornerRadius)||e.cornerRadius<0||e.cornerRadius>1000))throw Error(uiText('Некорректный радиус углов'));
  if(e.lineCapacity!==undefined&&(!Number.isFinite(e.lineCapacity)||e.lineCapacity<=0||e.lineCapacity>1e12))throw Error(uiText('Некорректная вместимость линии'));
  pairs.add(pair);e.style='straight';e.points??=[];
  if(!Array.isArray(e.points)||e.points.length>100||e.points.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)))throw Error(uiText("Некорректные точки связи"));
  e.points=e.points.map(p=>({x:p.x,y:p.y}));if(e.labelOffset&&(!Number.isFinite(e.labelOffset.x)||!Number.isFinite(e.labelOffset.y)))throw Error(uiText("Некорректное положение подписи связи"));
 }
 if(depth===0&&(typeof s.projectId!=='string'||!s.projectId||s.projectId.length>150))s.projectId=uid();
 s.name=typeof s.name==='string'&&s.name.trim()?s.name.trim().slice(0,120):'Untitled';
 s.unit=s.unit==='m'?'m':'s';s.theme=s.theme==='dark'?'dark':'light';
 s.balanceMode=s.balanceMode==='detailed'?'detailed':'compact';
 const display=s.balanceDisplay;s.balanceDisplay={colors:display?.colors===true,showBalancedCompact:display?.showBalancedCompact===true,hover:display?.hover!==false,minimized:display?.minimized===true,height:Number.isFinite(display?.height)&&display.height>=100&&display.height<=8000?display.height:undefined,heights:Object.fromEntries(['compact','detailed'].filter(k=>Number.isFinite(display?.heights?.[k])&&display.heights[k]>=100&&display.heights[k]<=8000).map(k=>[k,display.heights[k]])),hidden:Array.isArray(display?.hidden)?display.hidden.filter(v=>typeof v==='string'&&v.length<2000).slice(0,10000):[]};
 s.canvas=FactoryCanvas.normalize(s.canvas);
 Object.assign(s,FactoryLibrary.normalizeSets(s));
 for(const n of s.nodes)if(n.kind==='preview'&&s.edges.filter(e=>e.to===n.inputs[0].id).length>1)throw Error(uiText("В предпросмотр можно подключить только один предмет"));
 s.chainNames=Object.fromEntries(Object.entries(s.chainNames||{}).filter(([,v])=>typeof v==='string').map(([k,v])=>[k,v.slice(0,80)]));
 if(!s.view||![s.view.x,s.view.y,s.view.zoom].every(Number.isFinite))s.view={x:0,y:0,zoom:1};
 if(depth===0){const groups=new Map();for(const n of FactoryContainers.allNodes(s.nodes)){const g=n.multiplierGroup;if(!g)continue;const previous=groups.get(g.id);if(previous&&(previous.name!==g.name||previous.multiplier!==g.multiplier))throw Error(uiText('Некорректная группа узлов'));groups.set(g.id,g);}}
 s.view.zoom=Math.max(.2,Math.min(2,s.view.zoom));return s;
}
let state,storageOK=true;
let navigation=[];
try{const saved=localStorage.getItem(STORAGE);state=saved?validate(JSON.parse(saved)):example();}catch{state=example();storageOK=false;}
let selected=new Set(),selectedEdge=null,hoveredId=null,drag=null,connection=null,brush=null,spaceDown=false,altDown=false,calculation;
const plannedRateRows=new Set();
let selectedWirePoints=new Map();
let typePickerIntent=null,machineTypeDraft=null,machineTypeCreating=false,machineTypeCreateIntent=null;
let recentTypeNames=[];try{const saved=JSON.parse(localStorage.getItem('potok-recent-node-types')||'[]');if(Array.isArray(saved))recentTypeNames=saved.filter(n=>typeof n==='string').slice(0,5);}catch{}
let calculationSignature=null;
let libraryCatalogCache=[null,null];
let nodeInspector=null,reorderRowsEnabled=false;try{reorderRowsEnabled=localStorage.getItem('potok-reorder-rows')==='1';}catch{}
let lastPointer={clientX:window.innerWidth/2,clientY:window.innerHeight/2},suppressClick=false;
let numericPrecision=3;try{const saved=localStorage.getItem('potok-number-precision');if(saved!==null&&Number.isInteger(Number(saved))&&Number(saved)>=0&&Number(saved)<=12)numericPrecision=Number(saved);}catch{}
const viewport=$('#viewport');
function roundedInputValue(value){return Number(Number(value).toFixed(numericPrecision));}
const number=n=>(Math.abs(n)<.5*Math.pow(10,-numericPrecision)?0:n).toLocaleString(globalThis.FactoryI18n?.locale||'ru-RU',{maximumFractionDigits:numericPrecision});
const fmt=n=>number(n*(state.unit==='m'?60:1));
const unit=()=>state.unit==='m'?uiText("мин"):uiText("с");
const requirementValue=v=>v?Number((v*(state.unit==='m'?60:1)).toPrecision(12)):'';
const displayName=n=>n.name;
const itemColor=name=>availableLibrary(true).items.find(i=>FactoryLibrary.key(i.name)===FactoryLibrary.key(name))?.color||FactoryLibrary.defaultColor(name);
const itemAppearance=name=>FactoryLibrary.itemAppearance(availableLibrary(true).items.find(i=>FactoryLibrary.key(i.name)===FactoryLibrary.key(name))||{color:itemColor(name)});
const wireDash=style=>({solid:'none',dashed:'8 5',dotted:'1 5','dash-dot':'8 4 1 4',flow:'none',none:'none'})[style];
function outputItemName(id){return calculation?.outputs[id]?.variants?.[0]?.variant.base||portInfo(id)?.row.item||'';}
const outputColor=id=>itemColor(calculation?.outputs[id]?.variants?.[0]?.variant.base||portInfo(id)?.row.item||'');
const iconHTML=value=>FactoryIcons.html(value);
const optionIcon=value=>value?'data-icon="'+esc(value)+'"':'';
function decorateUI(){if(typeof FactoryUIIcons!=='undefined')FactoryUIIcons.decorate(document);window.FactoryFormulaFields?.decorate();}
const nodeIcon=n=>n.icon||FactoryLibrary.subtype(libraryType(n.typeId),n.subtypeId,n.subtypeName)?.icon||libraryType(n.typeId)?.icon;
const nodeIconDisplay=(n,fallback='◇')=>{const type=!n.kind?libraryType(n.typeId):null,variant=type?FactoryLibrary.subtype(type,n.subtypeId,n.subtypeName):null,kind=({source:'source',sink:'sink',script:'code',portal:'portal',preview:'eye',splitter:'splitter',collector:'collector',counter:'counter',passive:'coins',container:'box'})[n.kind]||'box',base=type?.icon||n.icon,baseHTML=iconHTML(base)||(typeof FactoryUIIcons!=='undefined'?FactoryUIIcons.html(kind):fallback);return '<span class="node-icon-button node-icon-display" aria-label="'+esc(uiText('Иконки типа и подтипа'))+'"><span class="node-base-icon" title="'+esc(type?.name||n.name)+'">'+baseHTML+'</span>'+(variant?.icon?'<span class="node-subtype-icon" title="'+esc(variant.name)+'">'+iconHTML(variant.icon)+'</span>':'')+'</span>';};
const itemIcon=r=>{const entry=calculation?.outputs[r.id]||calculation?.inputs[r.id],names=[...new Set((entry?.variants||[]).map(v=>v.variant.base))],generic=r.followSource||['modify','pass'].includes(r.action);if(generic&&names.length>1)return undefined;const name=generic&&names.length===1?names[0]:r.item;return availableLibrary(true).items.find(i=>FactoryLibrary.key(i.name)===FactoryLibrary.key(name))?.icon;};
const itemIconSlot=r=>`<span class="item-icon-slot" data-item-icon="${esc(r.id)}">${iconHTML(itemIcon(r))}</span>`;
function canvasRowControls(html,n,ghost=false){
 if(ghost||n.kind)return html;
 if(!nodeRecipeEditable(n))html=html.replace(/<button\b[^>]*data-row-settings="([^"]+)"[^>]*>[\s\S]*?<\/button>/g,(_,id)=>'<button type="button" class="row-settings" data-item-appearance="'+id+'" title="'+esc(uiText('Иконка и цвет предмета'))+'" aria-label="'+esc(uiText('Иконка и цвет предмета'))+'">⋯</button>');
 if(!canReorderNodeRows(n))return html;
 return html.replace(/<(?:input|span)\b[^>]*>/g,tag=>{const match=tag.match(/data-item-status="([^"]+)"/);if(!match)return tag;const id=match[1],side=n.inputs.some(row=>esc(row.id)===id)?'inputs':'outputs',row=n[side].find(row=>esc(row.id)===id);if(!row||row.fuelConsumer||FactoryModel.visualRows(n,side).filter(row=>!row.fuelConsumer).length<2)return tag;return tag.replace(/>$/,' data-reorder-row="'+id+'" data-reorder-side="'+side+'">');});
}
function openCanvasItemAppearance(row){const entry=calculation?.outputs[row.id]||calculation?.inputs[row.id],names=[...new Set((entry?.variants||[]).map(v=>v.variant.base))],generic=row.followSource||['modify','pass'].includes(row.action);if(generic&&names.length>1)return notifyError(uiText('В потоке несколько предметов. Измените оформление нужного предмета в библиотеке.'));const name=generic&&names.length===1?names[0]:row.item;if(!name?.trim())return;const key=FactoryLibrary.key(name),source=[...librarySets()].reverse().find(source=>source.enabled&&source.data.items.some(item=>FactoryLibrary.key(item.name)===key));openIconEditor({kind:'item',name,libraryId:source?.id||activeLibrary().id,...(!source?{itemDraft:{name,color:FactoryLibrary.defaultColor(name)}}:{})});}
function updateRowIcons(n){for(const r of [...n.inputs,...n.outputs])for(const slot of document.querySelectorAll(`[data-item-icon="${CSS.escape(r.id)}"]`)){const html=iconHTML(itemIcon(r));if(slot.innerHTML!==html)slot.innerHTML=html;}}
let iconTarget=null,iconDraft,iconUploadRun=0,iconLoading=false,iconColorRun=0,iconSuggestedColor;
function iconObject(){if(!iconTarget)return null;if(iconTarget.kind==='transport-subtype-draft')return transportProfileDraft?.subtypes?.find(s=>s.id===iconTarget.id);if(iconTarget.kind==='transport-draft')return transportProfileDraft;if(iconTarget.kind==='type-draft')return machineTypeDraft;if(iconTarget.kind==='subtype-draft')return machineTypeDraft?.subtypes?.find(s=>s.id===iconTarget.id);if(iconTarget.kind==='item')return iconTarget.itemDraft||(iconTarget.libraryId?librarySets().find(source=>source.id===iconTarget.libraryId)?.data:state.library)?.items.find(i=>FactoryLibrary.key(i.name)===FactoryLibrary.key(iconTarget.name));if(iconTarget.kind==='type')return state.library.nodeTypes.find(t=>t.id===iconTarget.id);if(iconTarget.kind==='draft')return recipeDraft;return state.nodes.find(n=>n.id===iconTarget.id);}
function refreshIconColor(icon){
 if(['subtype-draft','transport-draft','transport-subtype-draft'].includes(iconTarget?.kind))icon=undefined;
 const run=++iconColorRun;iconSuggestedColor=undefined;$('#icon-color-offer').hidden=true;$('#icon-use-color').checked=false;$('#icon-color-note').hidden=!icon;if(!icon)return;
 $('#icon-color-note').textContent=uiText('Определяем средний цвет…');
 Promise.resolve().then(()=>FactoryIcons.suggestColor(icon)).then(color=>{if(run!==iconColorRun)return;$('#icon-color-note').hidden=true;if(!color||!/^#[0-9a-f]{6}$/i.test(color))return;iconSuggestedColor=color;$('#icon-color-swatch').style.backgroundColor=color;$('#icon-color-value').textContent=color;$('#icon-color-offer').hidden=false;}).catch(()=>{if(run!==iconColorRun)return;$('#icon-color-note').textContent=uiText('Не удалось определить цвет. Попробуйте загрузить изображение файлом.');});
}
function showIconPreview(){try{const value=$('#icon-url').value.trim()?FactoryIcons.normalizeURL($('#icon-url').value):FactoryIcons.normalize(iconDraft);$('#icon-preview').innerHTML=iconHTML(value)||uiText('<span>Без иконки</span>');refreshIconColor(value);}catch(err){$('#icon-preview').textContent=err.message;refreshIconColor();}}
$('#icon-dialog').addEventListener('close',()=>{iconColorRun++;});
function openIconEditor(target){iconTarget=target;const object=iconObject();if(!object)return;iconUploadRun++;iconLoading=false;$('#icon-save').disabled=false;iconDraft=object[target.kind==='draft'?'recipeIcon':'icon'];$('#icon-title').textContent=(['transport-draft','transport-subtype-draft'].includes(target.kind)?uiText('Иконка транспорта'):target.kind==='item'?uiText("Иконка предмета"):['type','type-draft','subtype-draft'].includes(target.kind)?uiText("Иконка типа узла"):target.kind==='draft'?uiText("Иконка рецепта"):uiText("Иконка узла"))+': '+object.name;$('#icon-text').value=iconDraft&&!iconDraft.startsWith('data:')&&!FactoryIcons.isRemote(iconDraft)?iconDraft:'';$('#icon-url').value=FactoryIcons.isRemote(iconDraft)?iconDraft:'';$('#icon-file').value='';$('#icon-item-color-field').hidden=target.kind!=='item';$('#icon-item-color').value=object.color||'#888888';if(target.kind==='item')$('#icon-title').textContent=uiText('Иконка и цвет предмета')+': '+object.name;showIconPreview();$('#icon-dialog').showModal();}
$('#icon-close').onclick=()=>{$('#icon-dialog').close();iconUploadRun++;iconColorRun++;};
$('#icon-text').oninput=e=>{iconUploadRun++;iconLoading=false;$('#icon-save').disabled=false;iconDraft=e.target.value;$('#icon-url').value='';$('#icon-file').value='';showIconPreview();};
$('#icon-url').oninput=e=>{iconUploadRun++;iconLoading=false;$('#icon-save').disabled=false;iconDraft=e.target.value;$('#icon-text').value='';$('#icon-file').value='';showIconPreview();};
$('#icon-clear').onclick=()=>{iconUploadRun++;iconLoading=false;$('#icon-save').disabled=false;iconDraft=undefined;$('#icon-url').value='';$('#icon-text').value='';$('#icon-file').value='';showIconPreview();};
$('#icon-file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;const run=++iconUploadRun;iconLoading=true;$('#icon-save').disabled=true;
 try{const value=await FactoryIcons.fromFile(file);if(run!==iconUploadRun)return;iconDraft=value;$('#icon-url').value='';$('#icon-text').value='';showIconPreview();}catch(error){if(run===iconUploadRun)notifyError(error.message);}finally{if(run===iconUploadRun){iconLoading=false;$('#icon-save').disabled=false;}}
};
$('#icon-form').onsubmit=e=>{e.preventDefault();if(iconLoading)return;try{const object=iconObject();if(!object)throw Error(uiText("Объект не найден"));const icon=$('#icon-url').value.trim()?FactoryIcons.normalizeURL($('#icon-url').value):FactoryIcons.normalize(iconDraft),field=iconTarget.kind==='draft'?'recipeIcon':'icon';if(iconTarget.kind==='item'&&iconTarget.itemDraft){const source=librarySets().find(source=>source.id===iconTarget.libraryId);if(!source)throw Error(uiText('Объект не найден'));if(source.data.items.length>=5000)throw Error(uiText('Некорректная библиотека'));}if(icon)object[field]=icon;else delete object[field];if(iconTarget.kind==='item')object.color=$('#icon-item-color').value;if($('#icon-use-color').checked&&iconSuggestedColor){object.color=iconSuggestedColor;if(iconTarget.kind==='type')for(const n of FactoryContainers.allNodes(projectNodes()))if(canonicalTypeId(n.typeId)===canonicalTypeId(object.id))n.color=iconSuggestedColor;}if(iconTarget.kind==='item'){if(iconTarget.itemDraft){const source=librarySets().find(source=>source.id===iconTarget.libraryId);source.data.items.push(object);delete iconTarget.itemDraft;}libraryCatalogCache=[null,null];}if(iconTarget.kind==='draft')renderRecipeEditor();else if(iconTarget.kind==='transport-subtype-draft')renderTransportSubtypes();else if(iconTarget.kind==='transport-draft')renderTransportProfileIcon();else if(iconTarget.kind==='type-draft')renderMachineTypeIcon();else if(iconTarget.kind==='subtype-draft')renderMachineSubtypes();else{render();renderLibrary();save();}$('#icon-dialog').close();iconUploadRun++;iconColorRun++;}catch(err){notifyError(err.message);}};
const snapPoint=p=>({x:FactoryModel.snap(p.x,GRID),y:FactoryModel.snap(p.y,GRID)});
const snapWirePoint=p=>({x:FactoryModel.snapCenter(p.x,GRID),y:FactoryModel.snapCenter(p.y,GRID)});
function worldPoint(e){const r=viewport.getBoundingClientRect(),v=state.view;return {x:(e.clientX-r.x-v.x)/v.zoom,y:(e.clientY-r.y-v.y)/v.zoom};}
function graphNodeElement(id){return document.querySelector(`#nodes > [data-node="${CSS.escape(id)}"]`)||nodeElement(id);}
function nodeElement(id){return document.querySelector(`#nodes [data-node="${CSS.escape(id)}"]`);}
function isEditable(target){return target instanceof Element&&!!target.closest('input,textarea,select,[contenteditable="true"]');}

const ERROR_NOTICE_LIFETIME=6000;
let errorNotices=[],errorNoticeSequence=0,lastCalculationErrors=new Map();
const errorNoticeTimers=new Map();
function renderErrorNotices(){
 const host=$('#error-notifications');host.hidden=!errorNotices.length;
 host.innerHTML=errorNotices.map(notice=>'<article class="error-notice'+(notice.kind==='info'?' info-notice':'')+'" role="'+(notice.kind==='info'?'status':'alert')+'" style="--notice-fade-delay:'+Math.max(0,5800-(Date.now()-notice.createdAt))+'ms"><span class="error-notice-icon" aria-hidden="true">'+(typeof FactoryUIIcons!=='undefined'?FactoryUIIcons.html(notice.kind==='info'?'check':'alert'):notice.kind==='info'?'✓':'!')+'</span><div class="error-notice-content"><strong>'+uiText(notice.kind==='info'?'Информация':'Ошибка')+'</strong><p>'+esc(notice.message)+'</p></div><button type="button" data-dismiss-error="'+notice.id+'" aria-label="'+esc(uiText('Закрыть уведомление'))+'">'+(typeof FactoryUIIcons!=='undefined'?FactoryUIIcons.html('close'):'×')+'</button></article>').join('');
 if(errorNotices.length){try{if(typeof host.showPopover==='function'){if(!host.matches(':popover-open'))host.showPopover();}else{const modal=[...document.querySelectorAll('dialog[open]')].at(-1);(modal||document.body)?.append?.(host);}}catch{}}
 else try{host.hidePopover?.();}catch{}
}
function dismissErrorNotice(id,render=true){clearTimeout(errorNoticeTimers.get(id));errorNoticeTimers.delete(id);errorNotices=errorNotices.filter(n=>n.id!==id);if(render)renderErrorNotices();}
function clearErrorNotices(){for(const id of errorNoticeTimers.keys())clearTimeout(errorNoticeTimers.get(id));errorNoticeTimers.clear();errorNotices=[];renderErrorNotices();}
function notifyError(message,options={}){
 message=String(message||uiText('Неизвестная ошибка'));const kind=options.kind==='info'?'info':'error',key=options.key||kind+':'+message;let notice=errorNotices.find(n=>n.key===key);
 if(notice){clearTimeout(errorNoticeTimers.get(notice.id));notice.message=message;notice.kind=kind;notice.createdAt=Date.now();}else{while(errorNotices.length>=4)dismissErrorNotice(errorNotices[0].id,false);notice={id:++errorNoticeSequence,key,message,kind,createdAt:Date.now()};errorNotices.push(notice);}
 errorNoticeTimers.set(notice.id,setTimeout(()=>dismissErrorNotice(notice.id),ERROR_NOTICE_LIFETIME));renderErrorNotices();
}
function notifyInfo(message,options={}){notifyError(message,{...options,kind:'info'});}
function notifyCalculationErrors(root){
 const current=new Map();for(const n of FactoryContainers.allNodes(root.nodes)){if(n.kind==='container'||n.kind==='note')continue;const message=calculation.errors?.[n.id];if(!message)continue;current.set(n.id,message);if(lastCalculationErrors.get(n.id)!==message)notifyError(uiText('Ошибка в узле «{0}»: {1}',[n.name,message]),{key:'calculation:'+n.id});}
 let removed=false;for(const notice of [...errorNotices])if(notice.key.startsWith('calculation:')&&!current.has(notice.key.slice(12))){dismissErrorNotice(notice.id,false);removed=true;}lastCalculationErrors=current;if(removed)renderErrorNotices();
}
$('#error-notifications').addEventListener('click',e=>{const button=e.target.closest('[data-dismiss-error]');if(button)dismissErrorNotice(Number(button.dataset.dismissError));});
let reportingUnexpectedError=false;
function reportUnexpectedError(reason){if(reason?.name==='AbortError'||reportingUnexpectedError)return;reportingUnexpectedError=true;try{notifyError(uiText('Ошибка приложения: {0}',[reason?.message||String(reason||uiText('Неизвестная ошибка'))]));}finally{reportingUnexpectedError=false;}}
window.addEventListener('error',e=>reportUnexpectedError(e.error||e.message));
window.addEventListener('unhandledrejection',e=>reportUnexpectedError(e.reason));

function toast(message){$('#toast').textContent=message;$('#toast').classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.remove('visible'),3500);}
function librarySets(){
 if(!state.librarySets)Object.assign(state,FactoryLibrary.normalizeSets(state));
 const active=state.librarySets.find(source=>source.id===state.activeLibraryId)||state.librarySets[0];state.activeLibraryId=active.id;active.data=state.library;return state.librarySets;
}
function activeLibrary(){return librarySets().find(source=>source.id===state.activeLibraryId);}
function availableLibrary(fallback=false){const sets=librarySets(),index=fallback?1:0,stamp=sets.flatMap(source=>[source,source.enabled,source.data,source.data.items,source.data.items.length,source.data.nodeTypes,source.data.nodeTypes.length,source.data.recipes,source.data.recipes.length,source.data.transports,source.data.transports?.length,source.data.variables,source.data.variables?.length]);if(!libraryCatalogCache.stamp||stamp.length!==libraryCatalogCache.stamp.length||stamp.some((value,i)=>value!==libraryCatalogCache.stamp[i])){libraryCatalogCache=[null,null];libraryCatalogCache.stamp=stamp;}return libraryCatalogCache[index]||(libraryCatalogCache[index]=FactoryLibrary.catalog(sets,fallback));}
function canonicalTypeId(id){return availableLibrary(true).typeAliases[id]||id;}
function libraryType(id){return availableLibrary(true).nodeTypes.find(type=>type.id===canonicalTypeId(id));}
function recipeForCurrentCatalog(recipe){const categories=new Set(FactoryLibrary.recipeTypes(recipe).map(FactoryLibrary.key)),matches=availableLibrary().recipes.filter(r=>FactoryLibrary.key(r.name)===FactoryLibrary.key(recipe.name)&&FactoryLibrary.recipeTypes(r).some(type=>categories.has(FactoryLibrary.key(type))));return matches.find(r=>r.id===recipe.id)||matches[0];}
function chooseLibrary(id){if(id!==state.activeLibraryId)resetNewItemIcon(true);librarySets();const source=state.librarySets.find(source=>source.id===id);if(!source)return;state.activeLibraryId=id;state.library=source.data;libraryCatalogCache=[null,null];recipeTypeFilter='all';$('#library-search').value='';renderLibrary();save();}
function createLibrary(name){const source=FactoryLibrary.attach(librarySets(),{items:[],recipes:[],nodeTypes:[]},name||'New library',uid);state.librarySets.push(source);libraryTab='nodeTypes';chooseLibrary(source.id);return source;}
function toggleLibrary(id,enabled){const source=librarySets().find(source=>source.id===id);if(!source)return;source.enabled=enabled;libraryCatalogCache=[null,null];calculationSignature=null;render();renderLibrary();save();}
function attachLibrary(raw,name){const source=FactoryLibrary.attach(librarySets(),raw,name,uid);state.librarySets.push(source);chooseLibrary(source.id);render();renderLibrary();save();return source;}
function projectRoot(){librarySets();let active=state;for(let i=navigation.length-1;i>=0;i--){const frame=navigation[i],container=frame.state.nodes.find(n=>n.id===frame.id);container.content={nodes:active.nodes,edges:active.edges,view:active.view};for(const key of ['projectId','name','library','librarySets','activeLibraryId','theme','unit','canvas','balanceMode','balanceDisplay'])frame.state[key]=state[key];active=frame.state;}return active;}
function syncMachineDefinitions(nodes=projectNodes()){
 for(const n of FactoryContainers.allNodes(nodes)){
  if(n.kind){if(n.fuelSource)syncFuelSource(n);if(n.fuelSink)syncFuelSink(n);continue;}const type=libraryType(n.typeId);
  if(type){const oldSubtypeName=n.subtypeName,variant=FactoryLibrary.subtype(type,n.subtypeId,n.subtypeName);Object.assign(n,FactoryLibrary.machineSettings(type,variant?.id));if(variant){if(n.name===type.name+' · '+oldSubtypeName)n.name=FactoryLibrary.machineName(type,variant.id);n.subtypeId=variant.id;n.subtypeName=variant.name;}else{if(oldSubtypeName&&n.name===type.name+' · '+oldSubtypeName)n.name=type.name;delete n.subtypeId;delete n.subtypeName;}}
  else{n.baseEfficiency??=100;n.acceptAllRecipes??=n.typeId==null;n.processTypes??=n.processType?[n.processType]:[n.name];}
  FactoryConsumption.sync(n,availableLibrary(true));
 }
}
function compatibleRecipes(n){return availableLibrary().recipes.filter(recipe=>FactoryLibrary.canProcess(n,recipe));}
function refreshProject(){const root=projectRoot();applyProjectFormulas(root);syncMachineDefinitions(root.nodes);FactoryContainers.refreshScene(root,availableLibrary(true));let scene=root;for(const frame of navigation){frame.state.nodes=scene.nodes;frame.state.edges=scene.edges;scene=scene.nodes.find(n=>n.id===frame.id).content;}state.nodes=scene.nodes;state.edges=scene.edges;return root;}
function projectNodes(){return projectRoot().nodes;}
function save(trackHistory=true){if(window.FactoryOnboarding?.active){window.FactoryOnboarding.sync();return;}if(trackHistory)recordEditorHistory();try{persistCurrentProject();storageOK=true;$('#save-state').classList.remove('failed');$('#save-state').title=uiText("Сохранено в браузере");$('#save-caption').textContent=uiText("Автосохранение");rememberProject();}catch{if(storageOK)notifyError(uiText("Не удалось сохранить в браузере. Используйте «Сохранить проект»."));storageOK=false;$('#save-state').classList.add('failed');$('#save-state').title=uiText("Не сохранено — используйте «Сохранить проект»");$('#save-caption').textContent=uiText("Не сохранено");}}
function transform(){const v=state.view;$('#world').style.transform=`translate(${v.x}px,${v.y}px) scale(${v.zoom})`;viewport.style.backgroundSize=`${GRID*(state.canvas?.secondaryGridSize||5)*v.zoom}px ${GRID*(state.canvas?.secondaryGridSize||5)*v.zoom}px`;viewport.style.backgroundPosition=`${v.x}px ${v.y}px`;positionNodeInspector();window.FactoryChoices?.refresh();}
function applyTheme(){document.documentElement.dataset.theme=state.theme;$('#theme-icon').textContent=state.theme==='dark'?'☀':'☾';$('#language-state').textContent=(globalThis.FactoryI18n?.language||'ru').toUpperCase();$('#theme-state').textContent=state.theme==='dark'?uiText("Тёмная"):uiText("Светлая");$('#theme-toggle').setAttribute('aria-label',state.theme==='dark'?uiText("Включить светлую тему"):uiText("Включить тёмную тему"));applyCanvas();if(typeof FactoryUIIcons!=='undefined')$('#theme-icon').innerHTML=FactoryUIIcons.html(state.theme==='dark'?'sun':'moon');}
function applyCanvas(){const c=FactoryCanvas.resolve(state.canvas,state.theme);document.documentElement.style.setProperty('--canvas',c.backgroundColor);document.documentElement.style.setProperty('--grid',c.gridColor);viewport.style.backgroundImage=FactoryCanvas.image(state.canvas,state.theme);viewport.style.backgroundSize=`${GRID*c.secondaryGridSize*state.view.zoom}px ${GRID*c.secondaryGridSize*state.view.zoom}px`;}
function applyNodeColor(n){const el=nodeElement(n.id);if(!el||!n.color)return;el.style.setProperty('--node-color',n.color);el.style.setProperty('--node-tint',n.color+'33');el.style.setProperty('--node-header',n.color+'66');}
function recipeOptions(n){const recipes=compatibleRecipes(n);return uiText("<span class=\"node-recipe-control\">{0}<select class=\"node-recipe-select\" data-node-recipe=\"{1}\" aria-label=\"Рецепт узла {2}\" title=\"Выбрать рецепт этого типа узла\"><option value=\"\">{3}</option>{4}</select></span>", [iconHTML(n.recipeIcon), esc(n.id), esc(n.name), n.recipeId&&!recipes.some(r=>r.id===n.recipeId)?esc(n.recipeName||uiText("Рецепт недоступен")):recipes.length?uiText("Выбрать рецепт…"):uiText("Нет сохранённых рецептов"), recipes.map(r=>`<option value="${esc(r.id)}" ${optionIcon(r.icon)} ${n.recipeId===r.id?'selected':''}>${esc(r.name)}</option>`).join('')]);}
function previewHTML(n,ghost=false){
 return uiText("<article class=\"node preview-node {0}\" {1} style=\"left:{2}px;top:{3}px;height:{4}px;{5}\"><div class=\"node-head\"><span class=\"node-tools\"><span class=\"drag-grip\" aria-hidden=\"true\">{6}</span>{7}</span><span class=\"node-title-area\" data-name-area><input class=\"node-name\" data-field=\"name\" value=\"{8}\" readonly tabindex=\"-1\" required aria-label=\"Название предпросмотра\"></span><span class=\"node-controls\">{9}<input class=\"node-color\" data-field=\"color\" type=\"color\" value=\"{10}\" title=\"Цвет узла\"><button class=\"delete-node\" data-delete-node=\"{11}\">×</button></span></div><div class=\"preview-body\"><button class=\"port input\" data-port=\"{12}\" data-type=\"input\" aria-label=\"Единственный вход предпросмотра\"></button><button class=\"port output\" data-port=\"{13}\" data-type=\"output\" aria-label=\"Неизменённый предмет на выходе\"></button><button type=\"button\" class=\"preview-open\" data-open-preview=\"{14}\">Посмотреть</button></div><div class=\"node-foot\"><span>Без изменений</span><span data-preview-rate=\"{15}\">0/{16}</span></div></article>", [!ghost&&selected.has(n.id)?'selected':'', ghost?'':`data-node="${esc(n.id)}"`, n.x, n.y, FactoryModel.nodeLayout(n).height, n.color?`--node-color:${n.color};--node-tint:${n.color}33;--node-header:${n.color}66`:'', typeof FactoryUIIcons!=="undefined"?FactoryUIIcons.html("grip"):"⠿", nodeIconDisplay(n,"◉"), esc(n.name), collapseButton(n), n.color||'#4d9fff', esc(n.id), esc(n.inputs[0].id), esc(n.outputs[0].id), esc(n.id), esc(n.id), unit()]);
}
function renderPreview(n){const rate=document.querySelector('[data-preview-rate="'+CSS.escape(n.id)+'"]'),output=calculation.outputs[n.outputs[0].id];if(rate)rate.textContent=isNodeDisabled(n)?uiText('Отключён'):fmt(output?.actualRate||0)+'/'+unit();}
function openPreviewData(id){const n=state.nodes.find(n=>n.id===id&&n.kind==='preview');if(!n)return;const variants=calculation.outputs[n.outputs[0].id]?.variants||[],items=variants.filter(v=>v.rate>1e-9).map(v=>({item:v.variant.base,ratePerSecond:v.rate,tags:v.variant.tags,data:v.variant.data,history:v.variant.history}));$('#preview-data-json').textContent=JSON.stringify(items.length===1?items[0]:items,null,2);$('#preview-data-dialog').showModal();}
$('#preview-data-close').onclick=()=>$('#preview-data-dialog').close();
function createPreview(){const n={id:uid(),kind:'preview',name:'Preview',subtitle:'',seconds:1,machines:1,efficiency:100,x:0,y:0,inputs:[{...item('Item'),followSource:true}],outputs:[{...item('Item'),action:'pass',sourceInput:0}]};FactorySemantics.validateNode(n);takeCopy(n);}
const isNodeDisabled=n=>!!n.disabled||!!calculation?.disabledNodes?.[n.id];
function toggleNodeDisabled(id){const n=state.nodes.find(n=>n.id===id);if(!n)return;n.disabled=!n.disabled;render();save();}
function scriptNodeHTML(n,ghost=false){const input=n.inputs[0],output=n.outputs[0];return uiText("<article class=\"node script-node {0}\" {1} style=\"left:{2}px;top:{3}px\"><div class=\"script-node-head\">{4}<span class=\"node-title-area\" data-name-area><input class=\"node-name\" data-field=\"name\" value=\"{5}\" maxlength=\"100\" readonly tabindex=\"-1\" required aria-label=\"Название обработки\"></span><button data-delete-node=\"{6}\" aria-label=\"Удалить\">×</button></div><div class=\"script-io\"><button class=\"port input\" data-port=\"{7}\" data-type=\"input\" aria-label=\"Вход обработки\"></button><button class=\"port output\" data-port=\"{8}\" data-type=\"output\" aria-label=\"Выход обработки\"></button><div>{9}{10}<span data-script-input=\"{11}\">Предмет</span><small class=\"script-io-caption\">Вход</small></div><div>{12}<span data-script-output=\"{13}\">Предмет</span>{14}<small class=\"script-io-caption\">Выход</small></div></div><button class=\"script-edit\" data-edit-script=\"{15}\">Изменить операции…</button><output class=\"script-status\" data-script-status=\"{16}\"></output></article>", [!ghost&&selected.has(n.id)?'selected':'', ghost?'':`data-node="${esc(n.id)}"`, n.x, n.y, nodeIconDisplay(n,'⌘'), esc(n.name), esc(n.id), esc(input.id), esc(output.id), itemStatusDot(input), itemIconSlot(input), esc(n.id), itemStatusDot(output), esc(n.id), itemIconSlot(output), esc(n.id), esc(n.id)]);}
function renderScriptNode(n){const status=document.querySelector(`[data-script-status="${CSS.escape(n.id)}"]`),entry=calculation.outputs[n.outputs[0].id];if(status){status.textContent=isNodeDisabled(n)?uiText("Отключён"):calculation.errors?.[n.id]?uiText("Ошибка: ")+calculation.errors[n.id]:uiText("Обработано ")+fmt(entry?.actualRate||0)+uiText(" шт/")+unit();status.title=calculation.errors?.[n.id]||'';status.className='script-status '+(calculation.errors?.[n.id]?'shortage':'');}for(const [side,attr] of [['inputs','input'],['outputs','output']]){const target=document.querySelector(`[data-script-${attr}="${CSS.escape(n.id)}"]`),e=calculation[side][n[side][0].id];if(target){target.textContent=[...new Set((e?.variants||[]).map(v=>v.variant.base))].join(' / ')||uiText("Предмет");target.title=target.textContent;}}}
let scriptEditId=null,scriptSampleTags=[];
function openScriptEditor(id){const n=state.nodes.find(n=>n.id===id)||(brush?.id===id?brush:null);if(!n||n.kind!=='script')return;scriptEditId=id;$('#script-code').value=n.outputs[0].change?.script||'';const v=calculation?.inputs[n.inputs[0].id]?.variants?.[0]?.variant;$('#script-sample').value=JSON.stringify(v?.data||{},null,2);scriptSampleTags=v?.tags||[];$('#script-result').textContent='';$('#script-dialog').showModal();}
function createScript(){const n={id:uid(),kind:'script',name:'Data processing',seconds:1,machines:1,efficiency:100,x:0,y:0,inputs:[{...item('Any item'),followSource:true}],outputs:[{...item('Modified item'),action:'modify',sourceInput:0,change:{}}]};FactorySemantics.validateNode(n);takeCopy(n);openScriptEditor(brush.id);}
$('#add-script').onclick=createScript;$('#script-close').onclick=()=>$('#script-dialog').close();
$('#script-test').onclick=()=>{try{const program=FactoryScripts.compile($('#script-code').value),sample=FactorySemantics.data(JSON.parse($('#script-sample').value)),result=FactoryScripts.run(program,sample,scriptSampleTags);FactorySemantics.data(result.data);$('#script-result').textContent=JSON.stringify(result,null,2);}catch(err){$('#script-result').textContent=uiText("Ошибка: ")+err.message;notifyError(err.message);}};
$('#script-form').onsubmit=e=>{e.preventDefault();try{const n=state.nodes.find(n=>n.id===scriptEditId)||(brush?.id===scriptEditId?brush:null);if(!n)throw Error(uiText("Узел не найден"));const code=$('#script-code').value;FactoryScripts.compile(code);n.outputs[0].change={...n.outputs[0].change,script:code};if(n===brush)$('#ghost').innerHTML=nodeHTML(brush,true);else {render();save();}$('#script-dialog').close();}catch(err){$('#script-result').textContent=uiText("Ошибка: ")+err.message;}};
function utilityModeButton(n){
 const source=n.kind==='source',modes=source?['fixed','demand']:['all','limited'],mode=source?n.sourceMode||'fixed':n.sinkMode||'all',nextMode=modes[(modes.indexOf(mode)+1)%modes.length],names={fixed:'Заданный выпуск',demand:'По потребности',fuel:'Топливо',all:'Всё',limited:'Лимит'},current=uiText(names[mode]),next=uiText(names[nextMode]);
 return uiText('<button type="button" class="utility-mode-button" data-utility-toggle="{0}" data-rate-mode="{1}" aria-pressed="{2}" aria-label="Режим: {3}. Переключить на: {4}" title="Режим: {5}. Нажмите: {6}">{7}</button>',[esc(n.id),mode,mode!=='fixed'&&mode!=='all',current,next,current,next,mode==='fuel'?'◈':mode==='demand'?'↔':'#']);
}
$('#nodes').addEventListener('click',e=>{const transport=e.target.closest('[data-transport-row]');if(transport){openPortTransport(transport.dataset.transportNode,transport.dataset.transportRow);return;}const passive=e.target.closest('[data-edit-passive]');if(passive){openPassive(passive.dataset.editPassive);return;}
 const b=e.target.closest('[data-utility-toggle]');if(!b)return;const n=state.nodes.find(n=>n.id===b.dataset.utilityToggle);if(!n)return;
 if(n.kind==='source'){n.sourceMode=n.sourceMode==='demand'?'fixed':'demand';}else if(n.kind==='sink')n.sinkMode=n.sinkMode==='limited'?'all':'limited';else return;
 FactorySemantics.validateNode(n);render();save();
});
function utilityNodeHTML(n,ghost=false){
 if(n.fuelSource)return fuelSourceHTML(n,ghost);
 if(n.fuelSink)return fuelSinkHTML(n,ghost);
 const source=n.kind==='source',r=source?n.outputs[0]:n.inputs[0],demand=['demand','fuel'].includes(n.sourceMode),limited=n.sinkMode==='limited';
 let markup=uiText("<article class=\"node utility-node {0} {1} {2}\" {3} style=\"left:{4}px;top:{5}px\"><div class=\"utility-head\"><strong>{6}<span class=\"utility-title\">{7}</span></strong><output data-utility-state=\"{8}\"></output><button data-delete-node=\"{9}\" aria-label=\"Удалить узел\">×</button></div>{10}</article>", [source?'utility-source':'utility-sink', source&&demand?'utility-automatic':!source&&!limited?'utility-unlimited':'', !ghost&&selected.has(n.id)?'selected':'', ghost?'':`data-node="${esc(n.id)}"`, n.x, n.y, nodeIconDisplay(n,source?'◌':'●'), source?uiText("Источник"):uiText("Поглотитель"), esc(n.id), esc(n.id), source?uiText("<div class=\"ingredient utility-source-body\" style=\"--item-color:{0}\"><button class=\"port output\" data-port=\"{1}\" data-type=\"output\" aria-label=\"Выход источника\"></button><div class=\"ingredient-title\">{2}<input class=\"ingredient-name\" list=\"item-suggestions\" autocomplete=\"off\" data-row=\"{3}\" data-field=\"item\" value=\"{4}\" maxlength=\"80\" required aria-label=\"Предмет источника\">{5}</div><div class=\"utility-params\">{6}{7}</div></div>", [itemColor(r.item), esc(r.id), itemStatusDot(r), esc(r.id), esc(r.item), itemIconSlot(r), utilityModeButton(n), demand?(n.sourceMode==='fuel'?uiText('<span class="utility-mode-caption">Топливо</span>'):uiText("<span class=\"utility-mode-caption\">По потребности</span>")):uiText("<input data-row=\"{0}\" data-field=\"amount\" type=\"number\" min=\"0.001\" max=\"1000000000\" step=\"any\" required value=\"{1}\" aria-label=\"Количество предметов\" title=\"Предметов за выпуск\"><span>/</span><input data-field=\"seconds\" type=\"number\" min=\"0.001\" max=\"1000000000\" step=\"any\" required value=\"{2}\" aria-label=\"Интервал выпуска в секундах\" title=\"Интервал, секунды\"><span>с</span>", [esc(r.id), r.amount, n.seconds])]):uiText("<button class=\"port input\" data-port=\"{0}\" data-type=\"input\" aria-label=\"Вход поглотителя\"></button><div class=\"sink-caption\">{1}{2}<span data-sink-item=\"{3}\">Любые предметы</span></div><div class=\"utility-params sink-params\">{4}{5}</div>", [esc(r.id), itemStatusDot(r), itemIconSlot(r), esc(n.id), utilityModeButton(n), limited?uiText("<input data-sink-limit=\"{0}\" type=\"number\" min=\"0.001\" max=\"{1}\" step=\"any\" required value=\"{2}\" aria-label=\"Лимит поглощения\"><span>/{3}</span>", [esc(n.id), state.unit==='m'?6e10:1e9, (n.limit??1)*(state.unit==='m'?60:1), unit()]):uiText("<span class=\"utility-mode-caption\">Поглощать всё</span>")])]);
 if(n.kind==='source'&&n.sourceMode==='fuel')markup=markup.replace('list="item-suggestions"','list="fuel-item-suggestions"');
 return markup;
}
$('#nodes').addEventListener('change',e=>{
 const unit=e.target.closest('[data-efficiency-unit]');if(unit){const n=state.nodes.find(n=>n.id===unit.dataset.efficiencyUnit);if(n){n.efficiencyUnit=unit.value;render();save();}return;}
 const t=e.target;if(!t.dataset.utilityMode&&!t.dataset.sinkLimit)return;const n=state.nodes.find(n=>n.id===t.closest('[data-node]')?.dataset.node);if(!n||!canChangeNodeField(n,t.dataset.field))return;
 if(t.dataset.utilityMode){if(!['sourceMode','sinkMode'].includes(t.dataset.utilityMode))return;n[t.dataset.utilityMode]=t.value;}else{const value=Number(t.value)/(state.unit==='m'?60:1);if(!Number.isFinite(value)||value<=0||value>1e9){render();return;}n.limit=value;}
 FactorySemantics.validateNode(n);render();save();
});
const isRouting=n=>['splitter','collector','counter'].includes(n.kind);
const routingName=kind=>({splitter:'Splitter',collector:'Collector',counter:'Counter'})[kind];
function createRouting(kind){
 const row=()=>({...item('Item'),priority:1}),n={id:uid(),kind,name:routingName(kind),seconds:1,machines:1,efficiency:100,x:0,y:0,inputs:[row()],outputs:[row()]};
 if(kind==='splitter')n.outputs.push(row());if(kind==='collector')n.inputs.push(row());FactorySemantics.validateNode(n);takeCopy(n);
}
for(const kind of ['splitter','collector','counter'])$('#add-'+kind).onclick=()=>createRouting(kind);
function counterNodeHTML(n,ghost=false){
 return uiText("<article class=\"node counter-node {0}\" {1} style=\"left:{2}px;top:{3}px\"><div class=\"counter-head\"><span>Счётчик</span><button data-delete-node=\"{4}\" aria-label=\"Удалить счётчик\">×</button></div><button class=\"port input\" data-port=\"{5}\" data-type=\"input\" aria-label=\"Вход счётчика\"></button>{6}<span class=\"counter-item\" data-routing-label=\"{7}\">Предмет</span><button class=\"port output\" data-port=\"{8}\" data-type=\"output\" aria-label=\"Выход счётчика\"></button><output data-routing-rate=\"{9}\" class=\"counter-rate\">0/{10}</output></article>", [!ghost&&selected.has(n.id)?'selected':'', ghost?'':`data-node="${esc(n.id)}"`, n.x, n.y, esc(n.id), esc(n.inputs[0].id), itemStatusDot(n.outputs[0]), esc(n.outputs[0].id), esc(n.outputs[0].id), esc(n.outputs[0].id), unit()]);
}
function routingNodeHTML(n,ghost=false){
 if(n.kind==='counter')return counterNodeHTML(n,ghost);
 const layout=FactoryModel.nodeLayout(n),side=n.kind==='collector'?'inputs':'outputs';
 const rows=['inputs','outputs'].flatMap(key=>n[key].map((r,i)=>{
  const type=key==='inputs'?'input':'output',label=(type==='input'?uiText("Вход"):uiText("Выход"))+' '+(i+1),point=FactoryModel.portPosition({...n,x:0,y:0},type,i);
  return `<div class="routing-row routing-port-row routing-port-${type}" style="--item-color:${itemColor(r.item)}"><button class="port ${type}" data-port="${esc(r.id)}" data-type="${type}" style="top:${point.y}px" aria-label="${label}"></button>${itemStatusDot(r)}<span class="routing-port-caption">${label}</span><output data-routing-rate="${esc(r.id)}">0</output>${key===side?uiText("<label title=\"1 — наивысший приоритет\"><span class=\"routing-priority-label\" aria-hidden=\"true\">№</span><input type=\"number\" min=\"1\" max=\"10000\" step=\"1\" data-routing-priority=\"{0}\" value=\"{1}\" aria-label=\"Приоритет {2} {3}\"></label>{4}", [esc(r.id), r.priority||1, type==='input'?uiText("входа"):uiText("выхода"), i+1, n[key].length>1?uiText("<button data-routing-remove=\"{0}\" title=\"Удалить порт\">×</button>", [esc(r.id)]):'']):'<span class="routing-priority-empty"></span>'}</div>`;
 })).join('');
 return uiText("<article class=\"node routing-node routing-{0} {1}\" {2} style=\"left:{3}px;top:{4}px;width:{5}px;height:{6}px\"><div class=\"routing-head\"><span class=\"node-title-area\" data-name-area><input class=\"node-name\" data-field=\"name\" value=\"{7}\" aria-label=\"Название узла\" readonly tabindex=\"-1\" maxlength=\"100\"></span><button data-delete-node=\"{8}\" title=\"Удалить узел\">×</button></div><div class=\"routing-item-heading\">{9}<span data-routing-item=\"{10}\">{11}</span></div><div class=\"routing-ports\">{12}</div><div class=\"routing-foot\"><button data-routing-add=\"{13}\">＋ {14}</button><span>1 — высший</span></div></article>", [n.kind, !ghost&&selected.has(n.id)?'selected':'', ghost?'':`data-node="${esc(n.id)}"`, n.x, n.y, layout.width, layout.height, esc(n.name), esc(n.id), itemIconSlot(n.inputs[0]), esc(n.id), esc(n.inputs[0].item), rows, side, side==='inputs'?uiText("Вход"):uiText("Выход")]);
}

function renderRouting(n){
 const shared=document.querySelector('[data-routing-item="'+CSS.escape(n.id)+'"]');
 if(shared){const variants=n.inputs.flatMap(r=>calculation.inputs[r.id]?.variants||[]),names=[...new Set(variants.map(v=>v.variant.base))];shared.textContent=names.join(' / ')||n.inputs[0]?.item||uiText("Предмет");shared.title=variants.length?[...new Set(variants.map(v=>FactorySemantics.label(v.variant)))].join('\n'):shared.textContent;}
 for(const side of ['inputs','outputs'])for(const r of n[side]){
  const entry=calculation[side][r.id],out=document.querySelector(`[data-routing-rate="${CSS.escape(r.id)}"]`),label=document.querySelector(`[data-routing-label="${CSS.escape(r.id)}"]`);
  if(out){out.textContent=fmt(entry?.actualRate||0)+'/'+unit();out.title=uiText("Фактический поток: ")+fmt(entry?.actualRate||0)+uiText(" шт/")+unit();}
  if(label){label.textContent=[...new Set((entry?.variants||[]).map(v=>v.variant.base))].join(' / ')||uiText("Нет предмета");label.title=(entry?.variants||[]).map(v=>FactorySemantics.label(v.variant)).join('\n');}
 }
}
$('#nodes').addEventListener('change',e=>{
 const t=e.target;if(!t.dataset.routingPriority)return;
 const n=state.nodes.find(n=>n.id===t.closest('[data-node]')?.dataset.node);if(!n||!isRouting(n))return;
 const value=Number(t.value);if(!Number.isInteger(value)||value<1||value>10000){render();return;}[...n.inputs,...n.outputs].find(r=>r.id===t.dataset.routingPriority).priority=value;
 FactorySemantics.validateNode(n);render();save();
});
$('#nodes').addEventListener('click',e=>{
 const b=e.target.closest('[data-routing-add],[data-routing-remove]');if(!b)return;const n=state.nodes.find(n=>n.id===b.closest('[data-node]')?.dataset.node);if(!n||!isRouting(n)||n.kind==='counter')return;
 const side=n.kind==='collector'?'inputs':'outputs';if(b.dataset.routingAdd){if(n.inputs.length+n.outputs.length>=100)return notifyError(uiText("Максимум 100 портов"));n[side].push({...item('Item'),priority:1});}else if(n[side].length>1)n[side]=n[side].filter(r=>r.id!==b.dataset.routingRemove);
 FactorySemantics.validateNode(n);cleanupEdges();render();save();
});
function renderUtility(n){const out=document.querySelector(`[data-utility-state="${CSS.escape(n.id)}"]`);if(!out)return;if(isNodeDisabled(n)){out.textContent=uiText("Отключён");out.title=uiText("Узел отключён");return;}const entry=n.kind==='source'?calculation.outputs[n.outputs[0].id]:calculation.inputs[n.inputs[0].id];out.textContent=fmt(entry?.actualRate||0)+'/'+unit();if(n.kind==='sink'){const label=document.querySelector(`[data-sink-item="${CSS.escape(n.id)}"]`),names=[...new Set((entry?.variants||[]).map(v=>v.variant.base))];if(!names.length)for(const e of state.edges.filter(e=>e.to===n.inputs[0].id)){const name=portInfo(e.from)?.row.item;if(name&&!names.includes(name))names.push(name);}if(label){label.textContent=names.join(' / ')||uiText("Любые предметы");label.title=label.textContent;}}out.title=(entry?.variants||[]).map(v=>uiText("{0}: {1} шт/{2}", [FactorySemantics.label(v.variant), fmt(v.rate), unit()])).join('\n')||uiText("Нет потока");}
function createUtility(kind){const source=kind==='source',n={id:uid(),kind,name:source?'Source':'Sink',seconds:1,machines:1,efficiency:100,x:0,y:0,inputs:source?[]:[{...item('Any item'),followSource:true}],outputs:source?[item('Item')]:[]};FactorySemantics.validateNode(n);takeCopy(n);}
$('#add-source').onclick=()=>createUtility('source');$('#add-sink').onclick=()=>createUtility('sink');
function togglePanel(panelId,buttonId,otherPanel,otherButton){const panel=$('#'+panelId);panel.hidden=!panel.hidden;$('#'+buttonId).setAttribute('aria-expanded',String(!panel.hidden));if(!panel.hidden){$('#'+otherPanel).hidden=true;$('#'+otherButton).setAttribute('aria-expanded','false');}}
$('#app-menu-toggle').onclick=()=>togglePanel('main-menu','app-menu-toggle','tools-panel','tools-toggle');
$('#tools-toggle').onclick=()=>{$('#tools-panel').hidden=false;};
$('#main-menu').hidden=true;$('#tools-panel').hidden=false;
window.addEventListener('pointerdown',e=>{if(window.FactoryOnboarding?.active)return;if(e.target.closest('#main-menu,#app-menu-toggle,#tools-panel,#tools-toggle,#desktop-menubar,.desktop-menu'))return;$('#main-menu').hidden=true;$('#tools-panel').hidden=false;$('#app-menu-toggle').setAttribute('aria-expanded','false');$('#tools-toggle').setAttribute('aria-expanded','false');});
function portalHTML(n,ghost=false){
 const incoming=n.direction==='in',port=incoming?n.inputs[0]:n.outputs[0],label=incoming?uiText("Вход портала"):uiText("Выход портала");
 return uiText("<article class=\"node portal-node {0}\" {1} style=\"left:{2}px;top:{3}px;--portal-color:{4}\"><div class=\"portal-head\">{5}<span>{6}</span><button data-find-portals=\"{7}\" title=\"Найти все порталы с этим ID\" aria-label=\"Найти связанные порталы\">⌖</button><button data-delete-node=\"{8}\" title=\"Удалить портал\">×</button></div><input class=\"portal-channel\" data-field=\"channel\" value=\"{9}\" list=\"portal-channels\" aria-label=\"ID сети порталов\" title=\"Одинаковый ID связывает порталы по всей схеме\" maxlength=\"80\" required><button class=\"port {10}\" data-port=\"{11}\" data-type=\"{12}\" aria-label=\"{13}\"></button><div class=\"portal-foot\">{14}<output class=\"portal-state\" data-portal-state=\"{15}\" title=\"Поток портала\">Нет потока</output>{16}</div></article>", [!ghost&&selected.has(n.id)?'selected':'', ghost?'':`data-node="${esc(n.id)}"`, n.x, n.y, itemColor('portal:'+n.channel), nodeIconDisplay(n,"◎"), incoming?uiText("Вход"):uiText("Выход"), esc(n.id), esc(n.id), esc(n.channel), incoming?'input':'output', esc(port.id), incoming?'input':'output', label, incoming?itemIconSlot(port):"", esc(n.id), incoming?"":itemIconSlot(port)]);
}
function renderPortal(n){
 const out=document.querySelector(`[data-portal-state="${CSS.escape(n.id)}"]`),entry=n.direction==='in'?calculation.inputs[n.inputs[0].id]:calculation.outputs[n.outputs[0].id];if(!out)return;
 if(isNodeDisabled(n)){out.textContent=uiText("Отключён");out.title=uiText("Передача остановлена");return;}
 const matches=FactoryPortals.related(projectNodes(),n.channel),senders=matches.filter(v=>v.node.direction==='in').length,receivers=matches.length-senders,names=[...new Set((entry?.variants||[]).filter(v=>v.rate>1e-7).map(v=>v.variant.base))].join(' / ');
 out.textContent=(names?names+' · ':'')+fmt(entry?.actualRate||0)+'/'+unit();out.title=uiText("{0} входов · {1} выходов\n{2}\n{3}", [senders, receivers, senders&&receivers?uiText("Общий поток без дублирования"):uiText("Нет парного портала"), (entry?.variants||[]).map(v=>FactorySemantics.label(v.variant)).join('\n')]);nodeElement(n.id)?.style.setProperty('--portal-color',itemColor('portal:'+n.channel));
}
function createPortal(channel,direction){const n={id:uid(),kind:'portal',name:direction==='in'?'Portal input':'Portal output',channel,direction,seconds:1,machines:1,efficiency:100,x:0,y:0,inputs:[{...item('Item'),followSource:true}],outputs:[{...item('Item'),action:'pass',sourceInput:0}]};FactorySemantics.validateNode(n);takeCopy(n);return n;}
let portalMatches=[];
function showRelatedPortals(channel){portalMatches=FactoryPortals.related(projectNodes(),channel);$('#portal-related-title').textContent=uiText("Порталы: ")+channel;$('#portal-related-list').innerHTML=portalMatches.map((v,i)=>`<button class="portal-match" data-locate-portal="${i}"><strong>${v.node.direction==='in'?uiText("→ Вход"):uiText("Выход →")}</strong><span>${esc(v.location)}</span><small>${v.path.length?uiText("В контейнере"):uiText("Главный канвас")} · ${v.node.x}, ${v.node.y}</small></button>`).join('')||uiText("<p>Порталов с этим ID нет</p>");$('#portal-related-dialog').showModal();decorateUI();}
function locatePortal(index){const match=portalMatches[index];if(!match)return;$('#portal-related-dialog').close();while(navigation.length)leaveContainer();for(const id of match.path)enterContainer(id);const n=state.nodes.find(n=>n.id===match.node.id);if(!n)return;clearBrush();connection=null;selected=new Set([n.id]);selectedEdge=null;const r=viewport.getBoundingClientRect(),layout=FactoryModel.nodeLayout(n),zoom=Math.max(.7,state.view.zoom);state.view={x:r.width/2-(n.x+layout.width/2)*zoom,y:r.height/2-(n.y+layout.height/2)*zoom,zoom};render();save();}
$('#add-portal').onclick=()=>{const picked=state.nodes.find(n=>selected.has(n.id)&&n.kind==='portal');$('#portal-channel').value=picked?.channel||$('#portal-channel').value||'portal-1';$('#portal-dialog').showModal();};
$('#portal-close').onclick=()=>$('#portal-dialog').close();$('#portal-related-close').onclick=()=>$('#portal-related-dialog').close();
$('#portal-form').onsubmit=e=>{e.preventDefault();try{const direction=$('#portal-direction').value;createPortal($('#portal-channel').value.trim(),direction);$('#portal-direction').value=direction==='in'?'out':'in';$('#portal-dialog').close();}catch(err){notifyError(err.message);}};
$('#portal-related-list').addEventListener('click',e=>{const button=e.target.closest('[data-locate-portal]');if(button)locatePortal(Number(button.dataset.locatePortal));});
function containerHTML(n,ghost=false){
 if(n.collapsed)return compactNodeHTML({...n,recipeName:n.multiplierGroup?n.multiplierGroup.name+' ×'+number(n.multiplierGroup.multiplier):uiText("Контейнер · двойной клик — открыть")},ghost);
 const layout=FactoryModel.nodeLayout(n),tint=n.color||'#4d9fff';
 return uiText("<article class=\"node container-node {0}\" {1} style=\"left:{2}px;top:{3}px;width:{4}px;height:{5}px;--node-color:{6};--node-header:{7}66;--node-tint:{8}33\"><div class=\"node-head\">{9}<span class=\"node-title-area\" data-name-area><input class=\"node-name\" data-field=\"name\" value=\"{10}\" readonly tabindex=\"-1\" required maxlength=\"100\" aria-label=\"Название контейнера\"><span class=\"container-caption\">{11}</span></span><span class=\"node-controls\">{12}<button class=\"delete-node\" data-delete-node=\"{13}\" title=\"Удалить контейнер вместе с содержимым\">×</button></span></div><div class=\"container-actions\"><button data-open-container=\"{14}\">Открыть канвас ↗</button><button data-rename-container=\"{15}\">Переименовать</button><button data-ungroup-container=\"{16}\" title=\"Вернуть узлы на этот канвас\">Распаковать</button></div><div class=\"recipe-columns\">{17}</div><div class=\"node-foot\"><span>Контейнер · факт / план</span><span data-node-status=\"{18}\"></span></div></article>", [!ghost&&selected.has(n.id)?'selected':'', ghost?'':`data-node="${esc(n.id)}"`, n.x, n.y, layout.width, layout.height, tint, tint, tint, nodeIconDisplay(n,"▣"), esc(n.name), uiText('{0} узлов внутри',[n.content.nodes.length])+(n.multiplierGroup?' · '+esc(n.multiplierGroup.name)+' ×'+number(n.multiplierGroup.multiplier):''), collapseButton(n), esc(n.id), esc(n.id), esc(n.id), esc(n.id), ['inputs','outputs'].map(side=>uiText("<div class=\"recipe-side {0}\"><div class=\"side-heading\">{1} · шт/{2}</div>{3}</div>", [side, side==='inputs'?uiText("Потребление"):uiText("Производство"), unit(), n[side].map(r=>`<div class="ingredient container-ingredient" style="--item-color:${itemColor(r.item)}"><button class="port ${side==='inputs'?'input':'output'}" data-port="${esc(r.id)}" data-type="${side==='inputs'?'input':'output'}" aria-label="${side==='inputs'?uiText("Вход"):uiText("Выход")}: ${esc(r.item)}"></button><div class="ingredient-title">${itemStatusDot(r)}${side==="inputs"?itemIconSlot(r):""}<span title="${esc(r.item)}">${esc(r.item)}</span>${side==="outputs"?itemIconSlot(r):""}</div><output data-rate="${esc(r.id)}"></output><div class="ingredient-balance" data-row-balance="${esc(r.id)}"></div></div>`).join('')])).join(''), esc(n.id)]);
}
function enterContainer(id){
 nodeInspector=null;
 const c=state.nodes.find(n=>n.id===id&&n.kind==='container');if(!c)return;
 if(navigation.length>=8)return notifyError(uiText("Максимум 8 уровней контейнеров"));
 clearBrush();connection=null;drag=null;save();navigation.push({state,id});state={...state,nodes:c.content.nodes,edges:c.content.edges,view:c.content.view||{x:0,y:0,zoom:1}};selected.clear();selectedEdge=null;render();
 if(state.view.zoom===1&&state.view.x===0&&state.view.y===0)fit();
}
function leaveContainer(){
 nodeInspector=null;
 if(!navigation.length)return;clearBrush();connection=null;drag=null;projectRoot();const frame=navigation.pop(),settings={projectId:state.projectId,name:state.name,library:state.library,librarySets:state.librarySets,activeLibraryId:state.activeLibraryId,theme:state.theme,unit:state.unit,canvas:state.canvas,balanceMode:state.balanceMode,balanceDisplay:state.balanceDisplay};state=frame.state;Object.assign(state,settings);selected=new Set([frame.id]);selectedEdge=null;render();save();
}
$('#group-container').onclick=()=>{try{if(navigation.length+1+FactoryContainers.depth(state.nodes.filter(n=>selected.has(n.id)))>8)throw Error(uiText("Максимум 8 уровней контейнеров"));const c=FactoryContainers.group(state,selected,uid,availableLibrary(true));selected=new Set([c.id]);connection=null;clearBrush();render();save();toast(uiText("Контейнер создан. Двойной клик — открыть"));}catch(err){notifyError(err.message);}};

let containerGroupTargets=[];
function containerGroups(){return [...new Map(FactoryContainers.allNodes(projectRoot().nodes).filter(n=>n.multiplierGroup).map(n=>[n.multiplierGroup.id,n.multiplierGroup])).values()];}
function fillContainerGroup(){const group=containerGroups().find(g=>g.id===$('#container-group-select').value);$('#container-group-name').value=group?.name||'Node group';$('#container-group-multiplier').value=String(group?.multiplier??1);}
function openContainerGroup(ids=[...selected]){
 containerGroupTargets=state.nodes.filter(n=>ids.includes(n.id)).map(n=>n.id);if(!containerGroupTargets.length)return;
 const nodes=state.nodes.filter(n=>containerGroupTargets.includes(n.id)),group=nodes[0].multiplierGroup,shared=group&&nodes.every(n=>n.multiplierGroup?.id===group.id);
 $('#container-group-select').innerHTML=uiText('<option value="">Новая группа</option>')+containerGroups().map(g=>'<option value="'+esc(g.id)+'">'+esc(g.name)+' ×'+number(g.multiplier)+'</option>').join('');$('#container-group-select').value=shared?group.id:'';fillContainerGroup();$('#container-group-remove').hidden=!nodes.some(n=>n.multiplierGroup);$('#container-group-dialog').showModal();
}
$('#container-group').onclick=()=>openContainerGroup();
$('#container-group-select').onchange=fillContainerGroup;
$('#container-group-close').onclick=()=>$('#container-group-dialog').close();
$('#container-group-form').onsubmit=e=>{
 e.preventDefault();const name=$('#container-group-name').value.trim(),multiplier=Number($('#container-group-multiplier').value);if(!name||name.length>100||!Number.isInteger(multiplier)||multiplier<1||multiplier>1000000)return notifyError(uiText('Множитель: целое число от 1 до 1000000'));
 const group={id:$('#container-group-select').value||uid(),name,multiplier};FactoryContainers.assignGroup(projectRoot().nodes,new Set(containerGroupTargets),group);$('#container-group-dialog').close();render();save();
};
$('#container-group-remove').onclick=()=>{FactoryContainers.assignGroup(projectRoot().nodes,new Set(containerGroupTargets),null);$('#container-group-dialog').close();render();save();};

$('#canvas-back').onclick=leaveContainer;
function collapseButton(n){if(n.kind==='preview')return '';return uiText("<button class=\"collapse-node\" data-collapse-node=\"{0}\" title=\"{1} узел\" aria-label=\"{2} узел\" aria-expanded=\"{3}\">{4}</button>", [esc(n.id), n.collapsed?uiText("Развернуть"):uiText("Свернуть"), n.collapsed?uiText("Развернуть"):uiText("Свернуть"), !n.collapsed, n.collapsed?'＋':'−']);}
function compactNodeHTML(n,ghost=false){
 const layout=FactoryModel.nodeLayout(n);
 let markup=uiText("<article class=\"node collapsed-node {0}\" {1} style=\"left:{2}px;top:{3}px;width:{4}px;height:{5}px;{6}\"><div class=\"node-head\">{7}<span class=\"compact-title\" data-name-area title=\"{8}\"><strong>{9}</strong><span data-compact-recipe title=\"{10}\">{11}{12}{13}</span></span>{14}<button data-inspect-node=\"{15}\" title=\"Редактировать в отдельном окне\" aria-label=\"Редактировать в отдельном окне\">◉</button></div><div class=\"compact-columns\">{16}</div><div class=\"node-foot\"><span data-node-status=\"{17}\"></span></div></article>", [!ghost&&selected.has(n.id)?'selected':'', ghost?'':`data-node="${esc(n.id)}"`, n.x, n.y, layout.width, layout.height, n.color?`--node-color:${n.color};--node-tint:${n.color}33;--node-header:${n.color}66`:'', (!n.kind?'<span class="compact-machine-count" data-machine-count title="'+esc(uiText('Количество машин'))+'">'+esc(number(n.machines??1))+'</span>':'')+nodeIconDisplay(n), esc(displayName(n)), esc(displayName(n)), esc(n.recipeName||uiText("Без рецепта")), n.calculationMode==='backward'?uiText("<span title=\"Подсчёт с конца\">← </span>"):'', iconHTML(n.recipeIcon), esc(n.kind==='preview'?uiText("Предпросмотр"):n.recipeName||uiText("Без рецепта")), collapseButton(n), esc(n.id), ['inputs','outputs'].map(side=>`<div>${n[side].map(r=>uiText("<div class=\"compact-ingredient\" style=\"--item-color:{0}\"><button class=\"port {1}\" data-port=\"{2}\" data-type=\"{3}\" aria-label=\"{4}: {5}\"></button><div class=\"ingredient-title compact-item-title\">{6}{7}<span data-compact-name=\"{8}\" title=\"{9}\">{10}</span>{11}</div><output data-rate=\"{12}\" title=\"Факт / план, шт/{13}\"></output></div>", [itemColor(r.item), side==='inputs'?'input':'output', esc(r.id), side==='inputs'?'input':'output', side==='inputs'?uiText("Вход"):uiText("Выход"), esc(r.item), itemStatusDot(r), side==="inputs"?itemIconSlot(r):"", esc(r.id), esc(r.item), esc(r.item), side==="outputs"?itemIconSlot(r):"", esc(r.id), unit()])).join('')}</div>`).join(''), esc(n.id)]);
 const first=n.inputs.find(r=>r.fuelConsumer);if(first&&n.fuelExpanded===true){const needle='data-port="'+esc(first.id)+'"',port=markup.indexOf(needle),start=markup.lastIndexOf('<div class="compact-ingredient"',port);if(start>=0)markup=markup.slice(0,start)+fuelSectionPrefix(n)+markup.slice(start);}
 return markup;
}
function nodeRecipeEditable(n){return !!n&&(!!n.kind||n.editable===true||n.editable!==false&&(!n.typeId||!n.recipeId));}
function efficiencyInputFactor(n){return n?.efficiencyUnit==='factor'?100:1;}
function efficiencyUnitToggle(mode,attributes=''){return '<button type="button" class="efficiency-unit-toggle" data-efficiency-toggle '+attributes+' value="'+(mode==='factor'?'factor':'percent')+'" title="'+esc(uiText('Формат эффективности: проценты или множитель'))+'">'+(mode==='factor'?'#':'%')+'</button>';}
function efficiencyUnitOptions(mode){return '<option value="percent" '+(mode!=='factor'?'selected':'')+'>%</option><option value="factor" '+(mode==='factor'?'selected':'')+'>'+'×'+'</option>';}
function quantityInputFactor(n){return n&&!n.kind&&n.quantityMode==='time'?n.seconds/(state.unit==='m'?60:1):1;}
function quantityDisplay(n,value){return Number((value/quantityInputFactor(n)).toPrecision(12));}
function quantityAmountHTML(n,html){
 if(!n||n.kind||n.quantityMode!=='time')return html;
 const factor=quantityInputFactor(n),label=uiText('Количество в единицу времени на одну машину');
 html=html.replace(/<input\b[^>]*>/g,tag=>{
  if(!/data-(?:edit-)?field="amount"/.test(tag))return tag;
  return tag.replace(/value="([^"]*)"/,(_,value)=>'value="'+quantityDisplay(n,Number(value))+'"').replace(/min="[^"]*"/,'min="'+.001/factor+'"').replace(/max="[^"]*"/,'max="'+1e9/factor+'"').replace(/(?:title|aria-label)="[^"]*"/g,attr=>attr.slice(0,attr.indexOf('=')+1)+'"'+esc(label)+'"');
 });
 return html.replace('<span>'+uiText('шт')+'</span>','<span>'+uiText('шт')+'/'+unit()+'</span>');
}
function quantityModeButton(n){return '<button type="button" class="quantity-mode-button" data-quantity-mode="'+esc(n.id)+'" data-quantity-mode-value="'+(n.quantityMode||'cycle')+'" title="'+esc(uiText('Переключить количество: за цикл / за время'))+'">'+uiText(n.quantityMode==='time'?'За время':'За цикл')+'</button>';}
function canChangeNodeField(n,field){return nodeRecipeEditable(n)||!['name','item','amount','seconds'].includes(field);}
function fuelSectionPrefix(n){const normal=FactoryModel.visualRows(n,'inputs').filter(r=>!r.fuelConsumer).length,base=Math.max(n.collapsed?0:1,normal,n.outputs.length),gap=(base-normal)*(n.collapsed?48:144);return (gap?'<div style="height:'+gap+'px;flex-shrink:0"></div>':'')+'<div class="fuel-separator" aria-hidden="true"></div>';}
function recipeSideHTML(n,side,type){let fuel=false;return n[side].map(r=>{const prefix=r.fuelConsumer&&!fuel?(fuel=true,fuelSectionPrefix(n)):'';return prefix+ingredientHTML(r,type,n);}).join('');}
function nodeModeHTML(n,html){
 if(n.kind)return html;
 const efficiencyFactor=efficiencyInputFactor(n);
 html=html.replace(/<input\b[^>]*data-field="efficiency"[^>]*>/,tag=>tag.replace(/value="[^"]*"/,'value="'+(n.efficiency??100)/efficiencyFactor+'"').replace(/max="[^"]*"/,'max="'+10000/efficiencyFactor+'"'));
 html=html.replace(uiText('Эфф., %'),uiText('Эфф.')+efficiencyUnitToggle(n.efficiencyUnit,'data-efficiency-unit="'+esc(n.id)+'"'));
 const cycle=html.match(/<label><span>[^<]*<\/span><input data-field="seconds"[^>]*><\/label>/);
 if(cycle){let setting=cycle[0].replace(/<span>[^<]*<\/span>/,'<span>'+quantityModeButton(n)+'</span>');if(n.quantityMode==='time')setting=setting.replace(/<input[^>]*>/,'<span class="quantity-rate-unit">'+uiText('шт')+'/'+unit()+'</span>');html=html.replace(cycle[0],setting);}
 if(!n.collapsed&&((n.consumers||[]).some(c=>c.kind==='fuel')||n.inputs.some(r=>r.fuelConsumer))){const label=uiText(n.fuelExpanded?'Скрыть топливо':'Показать топливо'),button='<button type="button" class="fuel-toggle" data-fuel-toggle="'+esc(n.id)+'" aria-expanded="'+(n.fuelExpanded===true)+'" title="'+esc(label)+'" aria-label="'+esc(label)+'">'+(typeof FactoryUIIcons!=='undefined'?FactoryUIIcons.html('fuel'):'◈')+'</button>';html=html.replace('<div class="node-head">','<div class="node-head">'+button);}
 html=html.replace(/<div class="node-settings">([\s\S]*?)<\/div>/,(_,body)=>'<div class="node-settings">'+body.replace(/<label>/g,'<div class="node-setting">').replace(/<\/label>/g,'</div>')+'</div>');
 const editable=nodeRecipeEditable(n),label=uiText(editable?'Закрепить узел':'Редактировать узел'),icon=typeof FactoryUIIcons!=='undefined'?FactoryUIIcons.html(editable?'check':'edit'):(editable?'✓':'✎');
 html=html.replace('class="node ','class="node '+(editable?'node-draft ':'node-fixed '));
 const button='<button type="button" class="node-edit-mode" data-node-edit-mode="'+esc(n.id)+'" title="'+esc(label)+'" aria-label="'+esc(label)+'" aria-pressed="'+editable+'">'+icon+'</button>';
 if(n.collapsed)return html;
 if(html.includes('<span class="node-controls">'))html=html.replace('<span class="node-controls">','<span class="node-controls">'+button);
 else html=html.replace('<div class="node-head">','<div class="node-head">'+button);
 if(editable)return html.replace(/(<button[^>]*data-change-type="[^"]*"[^>]*title=")[^"]*/,(_,prefix)=>prefix+esc(uiText('Выбрать или сохранить тип узла')));
 html=html.replace(/<button\b[^>]*data-(?:save-recipe|add-row|remove-row|row-settings)="[^"]*"[^>]*>[\s\S]*?<\/button>/g,'');
 html=html.replace(/<input\b[^>]*>/g,tag=>/data-field="(?:name|item|amount|seconds)"/.test(tag)?tag.replace(/\sreadonly\b/g,'').replace(/>$/,' readonly aria-readonly="true">'):tag);
 return html.replaceAll(uiText('Перетащить узел · двойной клик — изменить название'),uiText('Перетащить узел'));
}
function toggleNodeEditing(id){
 const n=state.nodes.find(n=>n.id===id);if(!n||n.kind)return;
 if(nodeRecipeEditable(n)){
  const type=libraryType(n.typeId),recipe=availableLibrary().recipes.find(r=>r.id===n.recipeId);
  const shape=value=>{const r=FactoryLibrary.snapshot({...value,name:'Recipe'},'compare');return JSON.stringify([r.seconds,r.inputs,r.outputs]);};
  if(!type||!recipe||n.name!==FactoryLibrary.machineName(type,n.subtypeId)||!FactoryLibrary.canProcess(n,recipe)||shape(n)!==shape(recipe))return notifyError(uiText('Сначала сохраните тип узла и изменения рецепта'));
  n.editable=false;
 }else n.editable=true;
 render();save();
}
function createDraftNode(intent){
 closeTypePicker();
 if(intent?.mode==='linked'){pendingLink=structuredClone(intent.link);createLinkedNode(null);return;}
 const recipe=intent?.recipeId?availableLibrary().recipes.find(r=>r.id===intent.recipeId):null;
 const n=recipe?FactoryLibrary.instantiate(recipe,uid):{id:uid(),name:'New node',seconds:1,machines:1,efficiency:100,inputs:[],outputs:[]};
 Object.assign(n,{typeId:null,editable:true,calculationMode:n.calculationMode||'backward',collapsed:false,x:0,y:0});
 if(intent?.mode==='type-brush'||intent?.mode==='recipe'){takeNewMachine(n);return;}
 if(state.nodes.length>=500)return notifyError(uiText('Максимум 500 узлов'));
 const point=intent?.point||worldPoint(lastPointer);Object.assign(n,point.free?{x:point.x,y:point.y}:snapPoint(point));state.nodes.push(n);selected=new Set([n.id]);nodeInspector=null;render();save();
}
function ingredientHTML(r,type,n){
 if(r.consumerId)return operationIngredientHTML(r);
 const html=uiText("<div class=\"ingredient\" data-row-wrap=\"{0}\" style=\"--item-color:{1}\"><button type=\"button\" class=\"port {2}\" data-port=\"{3}\" data-type=\"{4}\" aria-label=\"{5}: {6}\" title=\"Перетяните связь\"></button><div class=\"ingredient-fields\"><div class=\"ingredient-title\">{7}{8}<input class=\"ingredient-name\" {9} list=\"item-suggestions\" autocomplete=\"off\" data-row=\"{10}\" data-field=\"item\" value=\"{11}\" aria-label=\"Название предмета\" maxlength=\"80\" required>{12}</div><div class=\"ingredient-amount\"><input type=\"number\" data-row=\"{13}\" data-field=\"amount\" value=\"{14}\" aria-label=\"Количество за цикл\" title=\"Количество за цикл одной машины\" min=\"0.001\" max=\"1000000000\" step=\"any\" required><span>шт</span><output data-rate=\"{15}\"></output><button type=\"button\" class=\"row-settings\" data-row-settings=\"{16}\" title=\"Теги, данные и действие\">⋯</button><button type=\"button\" class=\"remove-row\" data-remove-row=\"{17}\" aria-label=\"Удалить предмет\">×</button></div>{18}<div class=\"ingredient-balance\" data-row-balance=\"{19}\" title=\"Дефицит / излишек\"></div></div></div>", [esc(r.id), itemColor(r.item), type, esc(r.id), type, type==='input'?uiText("Вход"):uiText("Выход"), esc(r.item), itemStatusDot(r), type==="input"?itemIconSlot(r):"", type==='output'&&r.action==='modify'?'readonly':'', esc(r.id), esc(r.item), type==="output"?itemIconSlot(r):"", esc(r.id), r.amount, esc(r.id), esc(r.id), esc(r.id), type==='output'?uiText("<label class=\"requirement-field\"><span>Требование</span><input type=\"number\" data-row=\"{0}\" data-field=\"requirement\" value=\"{1}\" min=\"0\" max=\"{2}\" step=\"any\" placeholder=\"—\" aria-label=\"Требуемый выпуск {3} в {4}\"><span>/{5}</span></label>", [esc(r.id), requirementValue(r.requirement), state.unit==='m'?6e13:1e12, esc(r.item), unit(), unit()]):'<div class="requirement-spacer"></div>', esc(r.id)]);
 const rate=`<output data-rate="${esc(r.id)}"></output>`;
 return compoundAmountHTML(r,quantityAmountHTML(n,html.replace(rate,`<div class="ingredient-rate-line">${rate}<span class="ingredient-rate-delta" data-rate-delta="${esc(r.id)}"></span></div>`)));
}
function canReorderNodeRows(n){return !!n&&!n.kind&&(reorderRowsEnabled||nodeRecipeEditable(n));}
function nodeHTML(n,ghost=false){if(n.kind==='frame')return typeof frameHTML==='function'?frameHTML(n,ghost):'';if(n.kind==='preview')n.collapsed=false;const view=!n.kind?{...n,inputs:FactoryModel.visualRows(n,'inputs'),outputs:FactoryModel.visualRows(n,'outputs')}:n;let html=renderNodeHTML(view,ghost);html=canvasRowControls(html,n,ghost);if(!n.kind&&!n.collapsed)html=html.replace('<span>'+uiText('Машин')+'</span>','<span class="machines-caption">'+uiText('Машин')+'<button type="button" data-fit-machines="'+esc(n.id)+'" title="'+esc(uiText('Подобрать машины. Shift — пересчитать цепочку'))+'">'+(typeof FactoryUIIcons!=='undefined'?FactoryUIIcons.html('calculator'):'▦')+'</button></span>');if(n.collapsed)for(const side of ['inputs','outputs'])for(const row of n[side]){const needle='data-rate="'+esc(row.id)+'"',start=html.indexOf('<output '+needle);if(start>=0){const end=html.indexOf('</output>',start)+9;html=html.slice(0,end)+transportButton(n,row,side,true)+html.slice(end);}}if(n.kind==='container'&&!n.collapsed)html=html.replace('<div class="container-actions">','<div class="container-actions">'+uiText('<button data-container-group="{0}" title="Группа узлов">×{1}</button>',[esc(n.id),number(n.multiplierGroup?.multiplier??1)]));if(!n.collapsed){const control=html.match(/<button class="collapse-node"[^>]*>[\s\S]*?<\/button>/);if(control){html=html.replace(control[0],'').replace('<div class="node-head">','<div class="node-head">'+control[0]);}}if(n.kind&&n.kind!=='container'&&!n.collapsed){const buttons=['inputs','outputs'].flatMap(side=>n[side].filter(r=>r.transport).map(r=>transportButton(n,r,side))).join('');if(buttons)html=html.replace('</article>','<div class="service-transport">'+buttons+'</div></article>');}if(n.kind)html=html.replace('class="node ','class="node service-node ');html=nodeModeHTML(n,html);return n.disabled?html.replace('class="node ','class="node is-disabled '):html;}
function renderNodeHTML(n,ghost=false){
 if(n.kind==='passive')return passiveNodeHTML(n,ghost);
 if(n.kind==='note')return noteNodeHTML(n,ghost);
 if(isRouting(n))return routingNodeHTML(n,ghost);
 if(n.kind==='script')return scriptNodeHTML(n,ghost);
 if(n.kind==='source'||n.kind==='sink')return utilityNodeHTML(n,ghost);
 if(n.kind==='portal')return portalHTML(n,ghost);
 if(n.kind==='container')return containerHTML(n,ghost);
 if(n.collapsed)return compactNodeHTML(n,ghost);
 if(n.kind==='preview')return previewHTML(n,ghost);
 return uiText("<article class=\"node machine-node {0}\" {1} style=\"left:{2}px;top:{3}px;height:{4}px;{5}\"><div class=\"node-head\"><span class=\"node-tools\">{6}</span><button type=\"button\" class=\"calculation-mode\" data-calculation-mode=\"{7}\" aria-pressed=\"{8}\" title=\"{9}\" aria-label=\"{10}\">{11}</button><span class=\"node-title-area machine-title-area\"><span class=\"machine-title-line\"><button data-change-type=\"{12}\" title=\"Тип узла: {13}\">◈</button><span data-name-area title=\"Перетащить узел · двойной клик — изменить название\"><input class=\"node-name\" data-field=\"name\" value=\"{14}\" aria-label=\"Название узла\" maxlength=\"100\" readonly tabindex=\"-1\" required></span></span><span class=\"machine-recipe-line\"><button data-save-recipe=\"{15}\" class=\"save-recipe\" title=\"Сохранить рецепт в библиотеку\" aria-label=\"Сохранить рецепт в библиотеку\">▣</button>{16}</span></span><span class=\"node-controls\">{17}<input class=\"node-color\" data-field=\"color\" type=\"color\" value=\"{18}\" title=\"Цвет узла\" aria-label=\"Цвет узла\"><button class=\"delete-node\" data-delete-node=\"{19}\" aria-label=\"Удалить узел\">×</button></span></div><div class=\"node-settings\"><label><span>Цикл, с</span><input data-field=\"seconds\" type=\"number\" min=\"0.001\" max=\"1000000000\" step=\"any\" value=\"{20}\" aria-label=\"Время цикла в секундах\" required></label><label><span>Машин</span><input data-field=\"machines\" type=\"number\" min=\"0.001\" max=\"1000000000\" step=\"any\" value=\"{21}\" aria-label=\"Количество машин\" required></label><label><span class=\"efficiency-caption\"><span>Эфф., %</span><output class=\"effective-efficiency\" aria-label=\"Итоговая эффективность\"></output></span><input data-field=\"efficiency\" type=\"number\" min=\"0\" max=\"10000\" step=\"any\" value=\"{22}\" aria-label=\"Эффективность от 0 до 10000 процентов\" required></label></div><div class=\"recipe-columns\">{23}</div><div class=\"node-foot\"><span>{24} · шт/{25}</span><button class=\"node-resources\" data-node-resources=\"{26}\" title=\"Доход / расход глобальных ресурсов\">¤</button><span data-node-status=\"{27}\"></span></div></article>", [!ghost&&selected.has(n.id)?'selected':'', ghost?'':`data-node="${esc(n.id)}"`, n.x, n.y, FactoryModel.nodeLayout(n).height, n.color?`--node-color:${n.color};--node-tint:${n.color}33;--node-header:${n.color}66`:``, nodeIconDisplay(n), esc(n.id), n.calculationMode==='backward', n.calculationMode==='backward'?uiText("Подсчёт с конца: планирование от выпуска"):uiText("Подсчёт с начала: по доступному сырью"), n.calculationMode==='backward'?uiText("Подсчёт с конца"):uiText("Подсчёт с начала"), n.calculationMode==='backward'?'←':'→', esc(n.id), esc(libraryType(n.typeId)?.name||n.name), esc(displayName(n)), esc(n.id), recipeOptions(n), collapseButton(n), n.color||'#888888', esc(n.id), n.seconds, n.machines, n.efficiency??100, [['inputs','input',uiText("Вход")],['outputs','output',uiText("Выход")]].map(([key,type,title])=>uiText("<div class=\"recipe-side {0}\">{1}<button type=\"button\" class=\"add-row\" data-add-row=\"{2}\" title=\"Добавить {3} предмет\" aria-label=\"Добавить {4} предмет\">+</button></div>", [key, recipeSideHTML(n,key,type), key, key==='inputs'?uiText("входной"):uiText("выходной"), key==='inputs'?uiText("входной"):uiText("выходной")])).join(''), n.calculationMode==='backward'?uiText("Расчёт с конца"):uiText("Факт / план"), unit(), esc(n.id), esc(n.id)]);
}
function render(){
 libraryCatalogCache=[null,null];
 refreshProject();
 FactoryLibrary.ensureItems(state.library);
 FactoryLibrary.ensureTypes(state.library);
 selected=new Set([...selected].filter(id=>state.nodes.some(n=>n.id===id)));
 if(!state.edges.some(e=>e.id===selectedEdge))selectedEdge=null;
 $('#nodes').innerHTML=nodeInspectorHTML()+state.nodes.map(n=>nodeHTML(n)).join('');
 $('#empty-hint').hidden=state.nodes.length>0;
 $('#unit-state').textContent=state.unit==='m'?uiText("шт/мин"):uiText("шт/с");
 resizeNotes();updateProjectTitle();applyTheme();$('#row-reorder-toggle').setAttribute('aria-pressed',String(reorderRowsEnabled));$('#row-reorder-state').textContent=uiText(reorderRowsEnabled?'Вкл':'Выкл');transform();recalculate();updateMode();updateItemSuggestions();decorateUI();window.FactoryOnboarding?.sync();
}
function positionNodeInspector(){
 const panel=$('#node-inspector');if(!panel||!nodeInspector)return;
 const z=state.view.zoom;panel.style.left=((nodeInspector.x-state.view.x)/z)+'px';panel.style.top=((nodeInspector.y-state.view.y)/z)+'px';panel.style.transform='scale('+(1/z)+')';
}
function nodeInspectorHTML(){
 if(!nodeInspector)return '';const n=state.nodes.find(n=>n.id===nodeInspector.id);
 if(!n||!n.collapsed){nodeInspector=null;return '';}
 let content=nodeHTML({...n,collapsed:false,x:0,y:0});
 content=content.replace(/<button class="collapse-node"[^>]*>[\s\S]*?<\/button>/,'');
 return uiText("<section id=\"node-inspector\" data-inspector role=\"region\" aria-label=\"Редактирование свёрнутого узла\"><div class=\"inspector-bar\"><span>Редактирование узла</span><button data-close-inspector aria-label=\"Закрыть окно\" title=\"Закрыть окно\">×</button></div><div class=\"inspector-content\">")+content+'</div></section>';
}
function openNodeInspector(id){
 const n=state.nodes.find(n=>n.id===id);if(!n?.collapsed)return;
 nodeInspector={id,x:Math.max(12,(window.innerWidth-360)/2),y:12};render();const bounds=$('#node-inspector')?.getBoundingClientRect(),width=bounds?.width||360,height=bounds?.height||Math.min(FactoryModel.nodeLayout({...n,collapsed:false}).height+34,window.innerHeight-60);nodeInspector.x=Math.max(12,(window.innerWidth-width)/2);nodeInspector.y=Math.max(12,(window.innerHeight-height)/2);positionNodeInspector();
}
function syncNodeInspector(){
 const panel=$('#node-inspector');if(!panel||!nodeInspector)return;
 const n=state.nodes.find(n=>n.id===nodeInspector.id),compact=document.querySelector('#nodes > [data-node="'+CSS.escape(nodeInspector.id)+'"]');if(!n||!compact)return;
 const expanded=panel.querySelector('[data-node]');if(expanded){compact.dataset.statusColor=expanded.dataset.statusColor;compact.classList.toggle('is-disabled',!!n.disabled);for(const prop of ['--node-color','--node-tint','--node-header'])compact.style.setProperty(prop,expanded.style.getPropertyValue(prop));}
 for(const attr of ['data-rate','data-node-status','data-item-status'])for(const target of compact.querySelectorAll('['+attr+']')){
  const source=panel.querySelector('['+attr+'="'+CSS.escape(target.getAttribute(attr))+'"]');if(!source)continue;
  target.textContent=source.textContent;target.className=source.className;target.title=source.title;if(source.dataset.statusColor)target.dataset.statusColor=source.dataset.statusColor;target.setAttribute('aria-label',source.getAttribute('aria-label')||source.title);
 }
 const machineCount=compact.querySelector('[data-machine-count]');if(machineCount)machineCount.textContent=number(n.machines??1);
 const name=compact.querySelector('.compact-title strong');if(name)name.textContent=displayName(n);
 const recipe=compact.querySelector('[data-compact-recipe]');if(recipe)recipe.innerHTML=iconHTML(n.recipeIcon)+esc(n.kind==='container'?uiText("Контейнер · двойной клик — открыть"):n.kind==='preview'?uiText("Предпросмотр"):n.recipeName||uiText("Без рецепта"));
 if(n.kind==='preview'){for(const [side,rows] of [['inputs',n.inputs],['outputs',n.outputs]])for(const row of rows){const entry=calculation[side][row.id],out=compact.querySelector('[data-rate="'+CSS.escape(row.id)+'"]');if(out&&entry)out.textContent=fmt(entry.actualRate)+'/'+fmt(entry.rate);const dot=compact.querySelector('[data-item-status="'+CSS.escape(row.id)+'"]'),from=panel.querySelector('[data-item-status="'+CSS.escape(row.id)+'"]');if(dot&&from)dot.dataset.statusColor=from.dataset.statusColor;}const status=compact.querySelector('[data-node-status]');if(status){const info=FactoryIndicators.node(n,calculation,isNodeDisabled(n));status.textContent=info.label;status.className='status-indicator';paintIndicator(status,info);}}
}
function itemStatusDot(row){return uiText("<span class=\"status-dot\" data-item-status=\"{0}\" aria-label=\"Состояние предмета\"></span>", [esc(row.id)]);}
function paintIndicator(element,info){if(!element)return;element.dataset.statusColor=info.color;element.title=info.title||info.label;element.setAttribute('aria-label',element.title);}
function paintItemIndicator(element,info){
 if(!element)return;paintIndicator(element,info);const title=element.closest('.ingredient-title')||element.closest('.sink-caption'),ratio=info.fillRatio??1;if(title){title.dataset.satisfaction=String(Math.round(Math.min(1,Math.max(0,ratio))*100));title.dataset.statusColor=info.color;title.style.setProperty('--satisfaction-fill',(Math.min(1,Math.max(0,ratio))*100)+'%');}
 const card=element.closest('.ingredient,.compact-ingredient,.routing-row,.sink-caption');if(card){card.dataset.itemStatusColor=info.color;card.style.setProperty('--item-status-color','var(--indicator-'+info.color+')');}
}
function renderItemIndicators(root){
 const flat=FactoryContainers.flatten(root.nodes,root.edges),needed=FactoryIndicators.demands(flat.nodes,flat.edges,calculation);
 for(const {node} of flat.containers)for(const row of node.outputs){const ids=flat.ports.get(row.id)||row.members||[],sent=ids.reduce((s,id)=>s+(calculation.outputs[id]?.sent||0),0);needed[row.id]=Math.max(0,ids.reduce((s,id)=>s+(needed[id]||0),0)-sent+(calculation.outputs[row.id]?.sent||0));}
 for(const n of state.nodes)for(const side of ['inputs','outputs'])for(const row of n[side]){
  const info=FactoryIndicators.port(n,row,side,calculation,needed),tip=side==='inputs'?uiText("{0}. Приходит {1}, нужно {2} шт/{3}", [info.label, fmt(info.supplied), fmt(info.required), unit()]):uiText("{0}. Выпуск {1}, потребителям {2}, требование {3}, излишек {4} шт/{5}", [info.label, fmt(info.actual), fmt(info.consumer), fmt(info.required), fmt(info.surplus), unit()]);
  const entry=calculation[side][row.id]||{},demand=side==='inputs'?info.required:Math.max(info.consumer||0,info.required||0);info.fillRatio=row.fuelConsumer?(entry.energyRequired>0?(entry.energyReceived||0)/entry.energyRequired:1):demand>0?(side==='inputs'?info.supplied:info.actual)/demand:1;
  const selector=`[data-item-status="${CSS.escape(row.id)}"]`,first=document.querySelector(selector);paintItemIndicator(first,{...info,title:tip});for(const element of document.querySelectorAll(selector))if(element!==first)paintItemIndicator(element,{...info,title:tip});
 }
}
function renderDisplayedRates(){
 for(const out of document.querySelectorAll('#nodes [data-rate]')){
  const id=out.dataset.rate,info=portInfo(id);if(!info||info.node.kind)continue;
  const key=info.type==='input'?'inputs':'outputs',entry=calculation?.[key]?.[id];if(!entry)continue;
  const energy=powerPort(id,key)||!!(info.row.fuelConsumer&&entry.fuelDemand?.[0]?.unit==='W');
  const actual=energy?(info.row.fuelConsumer?entry.energyReceived||0:key==='inputs'?entry.received:entry.actualRate):key==='inputs'&&info.node.calculationMode==='backward'?entry.received:entry.actualRate;
  const planned=energy?(info.row.fuelConsumer?entry.energyRequired||0:entry.rate):entry.rate;
  const target=key==='outputs'&&info.row.requirement>0?info.row.requirement:planned,shown=plannedRateRows.has(id),format=value=>energy?resourceFormat(value,'J'):fmt(value);
  const difference=FactoryModel.balancedDifference(actual,target);
  out.dataset.toggleRate=id;out.setAttribute('role','button');out.tabIndex=0;out.setAttribute('aria-pressed',String(shown));
  out.classList.remove('deficit');
  out.dataset.rateComparison=difference<0?'lower':difference>0?'higher':'equal';
  out.textContent=(shown?'↑ ':'')+format(shown?planned:actual);
  out.title=uiText('Фактически: {0}. Расчётно: {1}. Цель: {2}. Нажмите для переключения.',[format(actual),format(planned),format(target)]);
  out.setAttribute('aria-label',uiText(shown?'Расчётное значение: {0}':'Фактическое значение: {0}',[format(shown?planned:actual)]));
 }
}
function recalculate(){
 libraryCatalogCache=[null,null];
 const root=refreshProject(),signature=JSON.stringify([FactoryContainers.allNodes(root.nodes).map(n=>[n.id,n.kind,n.disabled,n.x,n.y,n.width,n.height,n.fuelExpanded,n.calculationMode,n.sourceMode,n.sinkMode,n.limit,n.channel,n.direction,n.name,n.subtitle,n.resources,n.consumers,n.passiveResources,n.seconds,n.machines,n.efficiency,n.baseEfficiency,n.multiplierGroup,n.inputs,n.outputs]),FactoryContainers.scenes(root).map(s=>s.edges.map(e=>[e.id,e.from,e.to])),availableLibrary(true).items,formulaRuntimeErrors.map(e=>e.key+e.message)]);
 if(signature!==calculationSignature){calculation=FactoryContainers.calculate(root.nodes,root.edges,availableLibrary(true));calculationSignature=signature;mergeFormulaCalculationErrors(root);notifyCalculationErrors(root);}
 calculation.totals=FactoryModel.totalsForNodes(calculation,new Set(state.nodes.map(n=>n.id)));
 for(const n of state.nodes){
  nodeElement(n.id)?.classList.toggle('is-disabled',isNodeDisabled(n));
  if(n.kind==='passive'){nodeElement(n.id).dataset.statusColor=isNodeDisabled(n)?'gray':'green';continue;}
  if(['note','frame'].includes(n.kind))continue;
  if(['source','sink','portal','script','splitter','collector','counter','preview'].includes(n.kind)){
   const color=n.kind==='preview'?FactoryIndicators.node(n,calculation,isNodeDisabled(n)).color:isNodeDisabled(n)?'gray':calculation.errors?.[n.id]?'red':n.efficiency===0?'blue':n.fuelSink&&n.inputs.some(r=>FactoryModel.balancedDifference(calculation.inputs[r.id]?.energyRequired||0,calculation.inputs[r.id]?.energyReceived||0)>1e-5)?'fuel':n.inputs.some(r=>(calculation.inputs[r.id]?.shortage||0)>1e-7)?'orange':'green';
   const element=nodeElement(n.id);if(element)element.dataset.statusColor=color;
  }
  updateRowIcons(n);renderTransportIndicators(n);
  if(isRouting(n)){renderRouting(n);continue;}
  if(n.kind==='script'){renderScriptNode(n);continue;}
  if(n.kind==='source'||n.kind==='sink'){if(n.fuelSource)renderFuelSource(n);else if(n.fuelSink)renderFuelSink(n);else renderUtility(n);continue;}
  if(n.kind==='portal'){renderPortal(n);continue;}
  if(n.kind==='preview'&&(!n.collapsed||nodeInspector?.id===n.id)){renderPreview(n);continue;}
  for(const [rows,key] of [[n.inputs,'inputs'],[n.outputs,'outputs']])for(const row of rows){
   const out=document.querySelector(`#nodes [data-rate="${CSS.escape(row.id)}"]`),entry=calculation[key][row.id];
   const compactName=document.querySelector(`[data-compact-name="${CSS.escape(row.id)}"]`);if(compactName){const names=['modify','pass'].includes(row.action)||n.kind==='preview'?[...new Set(entry.variants.map(v=>v.variant.base))].join(' / '):row.item;compactName.textContent=names||row.item;compactName.title=entry.variants.map(v=>FactorySemantics.label(v.variant)).join('\n')||row.item;compactName.closest('.compact-ingredient')?.style.setProperty('--item-color',key==='outputs'?outputColor(row.id):itemColor(names||row.item));}
   if(out){out.textContent=`${fmt(n.calculationMode==='backward'&&key==='inputs'?entry.received:entry.actualRate)}/${fmt(entry.rate)}`;out.classList.toggle('deficit',(n.calculationMode==='backward'&&key==='inputs')?entry.received<entry.rate-1e-7:!calculation.goals[n.id].met&&entry.actualRate<entry.rate-1e-7);out.title=key==='inputs'?uiText("Фактический расход {0}, плановый {1} шт/{2}. Доступно {3}.", [fmt(entry.actualRate), fmt(entry.rate), unit(), fmt(entry.available)]):uiText("Фактический выпуск {0}, плановый {1} шт/{2}. Свободно {3}.", [fmt(entry.actualRate), fmt(entry.rate), unit(), fmt(entry.actualRate-entry.sent)]);if(n.calculationMode==='backward')out.title=key==='inputs'?uiText("Для расчётного выпуска нужно {0}, подано {1}, дефицит {2} шт/{3}", [fmt(entry.rate), fmt(entry.received), fmt(entry.shortage), unit()]):uiText("Расчётный выпуск {0}, максимум {1} шт/{2}", [fmt(entry.actualRate), fmt(entry.rate), unit()]);}
   if(row.fuelConsumer){const label=document.querySelector('[data-operation-name="'+CSS.escape(row.id)+'"]');if(label)label.textContent=entry.variants.map(v=>v.variant.base).join(' / ')||row.item;}
   const energyPort=powerPort(row.id,key)||!!(row.fuelConsumer&&entry.fuelDemand?.[0]?.unit==='W');if(out&&energyPort){out.title=measureBaseText(row.fuelConsumer?(entry.energyReceived||0):key==='inputs'?entry.received:entry.actualRate,'W')+' / '+measureBaseText(row.fuelConsumer?(entry.energyRequired||0):entry.rate,'W');out.textContent=resourceFormat(row.fuelConsumer?(entry.energyReceived||0):key==='inputs'?entry.received:entry.actualRate,'J')+' / '+resourceFormat(row.fuelConsumer?(entry.energyRequired||0):entry.rate,'J');}
   const details=document.querySelector(`#nodes [data-row-balance="${CSS.escape(row.id)}"]`);
   if(details){const shortage=entry.shortage??0,surplus=key==='outputs'?Math.max(0,entry.actualRate-entry.sent):0,delta=document.querySelector(`#nodes [data-rate-delta="${CSS.escape(row.id)}"]`),difference=(shortage>1e-7?uiText("<span class=\"shortage\" title=\"Дефицит: {0} шт/{1}\">− {2}</span>", [fmt(shortage), unit(), fmt(shortage)]):'')+(surplus>1e-7?uiText("<span class=\"surplus\" title=\"Излишек: {0} шт/{1}\">+ {2}</span>", [fmt(surplus), unit(), fmt(surplus)]):'');if(delta){delta.innerHTML=difference;details.innerHTML='';}else details.innerHTML=difference||uiText('Баланс');details.insertAdjacentHTML('beforeend',transportButton(n,row,key));details.setAttribute('aria-label',uiText("Дефицит {0}, излишек {1} шт/{2}", [fmt(shortage), fmt(surplus), unit()]));}
   if(details&&energyPort){const missing=row.fuelConsumer?Math.max(0,FactoryModel.balancedDifference(entry.energyRequired||0,entry.energyReceived||0)):entry.shortage||0,surplus=key==='outputs'?Math.max(0,FactoryModel.balancedDifference(entry.actualRate,entry.sent)):0,delta=document.querySelector(`#nodes [data-rate-delta="${CSS.escape(row.id)}"]`),difference=missing>1e-5?`<span class="shortage">− ${esc(resourceFormat(missing,'J'))}</span>`:surplus>1e-5?`<span class="surplus">+ ${esc(resourceFormat(surplus,'J'))}</span>`:'';if(delta)delta.innerHTML=difference;else{details.innerHTML=difference||uiText('Баланс');details.insertAdjacentHTML('beforeend',transportButton(n,row,key));}}
   if(row.action==='modify'){const input=document.querySelector(`#nodes [data-row="${CSS.escape(row.id)}"][data-field="item"]`);if(input){const names=[...new Set(entry.variants.map(v=>v.variant.base))];input.value=names.join(' / ')||uiText("Изменяемый предмет");input.title=entry.variants.map(v=>FactorySemantics.label(v.variant)).join('\n');input.closest('.ingredient').style.setProperty('--item-color',outputColor(row.id));}}
  }
  const status=document.querySelector(`[data-node-status="${CSS.escape(n.id)}"]`);if(status){
   const info=FactoryIndicators.node(n,calculation,isNodeDisabled(n)),frame=nodeElement(n.id);if(frame)frame.dataset.statusColor=info.color;
   status.textContent=info.load!==undefined?uiText("Загрузка {0}%", [number(info.load)]):info.remaining!==undefined&&info.color==='orange'?uiText("Цель не достигнута · выполнено {0}%", [number(info.progress)]):info.label;
   status.className='status-indicator';paintIndicator(status,{...info,title:info.progress!==undefined?uiText("{0}. Выполнено {1}%, осталось {2}%", [info.label, number(info.progress), number(info.remaining)]):info.title||info.label});
  }
  const effectiveOutput=nodeElement(n.id)?.querySelector('.effective-efficiency');if(effectiveOutput){effectiveOutput.textContent='= '+number((n.baseEfficiency??100)*(n.efficiency??100)/100)+'%';effectiveOutput.title=uiText('Итоговая эффективность');}
  const efficiencyField=nodeElement(n.id)?.querySelector('[data-field="efficiency"]');if(efficiencyField)efficiencyField.title=uiText("База ")+number(n.baseEfficiency??100)+uiText("% × экземпляр ")+number(n.efficiency??100)+'% = '+number((n.baseEfficiency??100)*(n.efficiency??100)/100)+'%';
  const title=nodeElement(n.id)?.querySelector('.node-name');if(title?.readOnly)title.value=displayName(n);
 }
 renderItemIndicators(root);syncNodeInspector();renderDisplayedRates();renderBalance();drawWires();
}
function renderBalance(){
 const buildings=FactoryContainers.buildingCounts(projectRoot().nodes,selected.size?selected:new Set(state.nodes.map(n=>n.id)),n=>{const type=libraryType(n.typeId);return type?FactoryLibrary.machineName(type,n.subtypeId):n.name;});
 $('#building-count').innerHTML=buildings.length?buildings.map(t=>'<div class="balance-short-row"><span title="'+esc(t.name)+'">'+esc(t.name)+'</span><span>'+number(t.count)+'</span></div>').join(''):'<div class="balance-empty">'+uiText('Нет построек')+'</div>';
 const containers=state.nodes.some(n=>selected.has(n.id)&&n.kind==='container');
 const data=(selected.size?FactoryModel.totalsForNodes(calculation,selected):calculation.totals).filter(t=>t.shortage>1e-7||t.surplus>1e-7||(containers&&(t.produced>1e-7||t.consumed>1e-7)));
 $('#balance-title').textContent=selected.size?uiText("Выбрано узлов: {0}", [selected.size]):uiText("Вся схема");
 $('#balance-meta').textContent=uiText("{0} узлов · факт, шт/{1}", [selected.size||state.nodes.length, unit()]);
 $('#clear-selection').hidden=selected.size===0;
 $('#balance-body').innerHTML=data.length?uiText("<div class=\"balance-grid {0} heading\"><span>Ресурс</span><span>Выпуск</span>{1}<span>Дефицит</span><span>Излишек</span></div>", [containers?'container-balance':'', containers?uiText("<span>Расход</span>"):''])+data.map(t=>`<div class="balance-grid ${containers?'container-balance':''}"><span title="${esc(t.item)}">${esc(t.item)}</span><span>${balanceItemFormat(t,t.produced)}</span>${containers?`<span>${balanceItemFormat(t,t.consumed)}</span>`:''}<span class="shortage">${t.shortage>1e-7?'−'+balanceItemFormat(t,t.shortage):'—'}</span><span class="surplus">${t.surplus>1e-7?'+'+balanceItemFormat(t,t.surplus):'—'}</span></div>`).join(''):`<div class="balance-empty">${state.nodes.length?uiText("Всё в балансе"):uiText("Пока нет узлов")}</div>`;
 const resources=FactorySemantics.resourceTotals(calculation,selected.size?selected:new Set(state.nodes.map(n=>n.id))).filter(r=>r.income>1e-7||r.expense>1e-7);
 if(resources.length)$('#balance-body').insertAdjacentHTML('beforeend',uiText("<div class=\"balance-category\">Глобальные ресурсы</div><div class=\"balance-grid heading\"><span>Ресурс</span><span>Доход</span><span>Расход</span><span>Итог</span></div>")+resources.map(r=>`<div class="balance-grid"><span>${esc(r.name)}</span><span class="surplus">${resourceFormat(r.income,r.unit)}</span><span class="shortage">${resourceFormat(r.expense,r.unit)}</span><span class="${r.net>=0?'surplus':'shortage'}">${r.net>0?'+':''}${resourceFormat(r.net,r.unit)}</span></div>`).join(''));
 const signed=value=>(value>1e-7?'+':'')+fmt(value),row=(name,value,content)=>`<div class="balance-short-row"><span title="${esc(name)}">${esc(name)}</span><span class="${value>1e-7?'surplus':value< -1e-7?'shortage':''}">${content||signed(value)}</span></div>`;
 const shortItems=new Map();for(const t of data){const key=(t.unit||'item')+':'+FactoryLibrary.key(t.item);if(!shortItems.has(key))shortItems.set(key,{item:t.item,unit:t.unit,produced:0,consumed:0,shortage:0,surplus:0});const entry=shortItems.get(key);for(const field of ['produced','consumed','shortage','surplus'])entry[field]+=t[field];}
 const items=[...shortItems.values()].map(t=>{let delta=containers?t.produced-t.consumed:t.surplus-t.shortage;const dual=!containers&&t.shortage>1e-7&&t.surplus>1e-7;if(containers&&Math.abs(delta)<1e-7&&t.shortage>1e-7)delta=-t.shortage;return row(t.item,delta,dual?`<span class="shortage">−${balanceItemFormat(t,t.shortage)}</span> / <span class="surplus">+${balanceItemFormat(t,t.surplus)}</span>`:t.unit==='W'?(delta>1e-7?'+':'')+balanceItemFormat(t,delta):'');}).join('');
 const globals=resources.map(r=>row(r.name,r.net,(r.net>0?'+':'')+resourceFormat(r.net,r.unit))).join('');$('#balance-compact').innerHTML=items+(items&&globals?'<hr class="balance-separator">':'')+globals||`<div class="balance-empty">${state.nodes.length?uiText("Всё в балансе"):uiText("Пока нет узлов")}</div>`;
 const compact=state.balanceMode!=='detailed';$('#balance').classList.toggle('compact',compact);$('#balance-body').hidden=compact;$('#balance-compact').hidden=!compact;$('#balance').setAttribute('aria-expanded',String(!compact));$('#balance').setAttribute('aria-label',uiText("Баланс ресурсов — {0} вид. Нажмите для переключения.", [compact?uiText("краткий"):uiText("подробный")]));$('#balance').title=uiText("{0} · шт/{1} · Нажмите для {2} вида", [selected.size?uiText("Выделенные узлы"):uiText("Вся схема"), unit(), compact?uiText("подробного"):uiText("краткого")]);document.documentElement.style.setProperty('--balance-space',$('#balance').offsetHeight+'px');
}
function toggleBalanceMode(){if(typeof balanceVisibilityEditing!=='undefined'&&balanceVisibilityEditing)return;state.balanceMode=state.balanceMode==='detailed'?'compact':'detailed';renderBalance();save();}
function selectNodes(ids){selectedWirePoints.clear();selected=new Set(ids);selectedEdge=null;updateSelection();}
function updateSelection(){for(const el of $('#nodes').querySelectorAll('[data-node]'))el.classList.toggle('selected',selected.has(el.dataset.node));renderBalance();drawWires();updateMode();}
function portInfo(id){for(const n of state.nodes){const input=n.inputs.find(r=>r.id===id);if(input)return {node:n,row:input,type:'input'};const output=n.outputs.find(r=>r.id===id);if(output)return {node:n,row:output,type:'output'};}return null;}
function portPoint(id){const info=portInfo(id);if(!info)return null;const rows=info.type==='input'?info.node.inputs:info.node.outputs;return FactoryModel.portPosition(info.node,info.type,rows.findIndex(r=>r.id===id),GRID);}
function edgeCornerRadius(edge){return edge.cornerRadius??itemAppearance(outputItemName(edge.from)).cornerRadius;}
function edgeLabelCenter(edge,path=edgePath(edge)){return FactoryModel.wireMidpoint(path,edgeCornerRadius(edge));}
function edgePath(edge){const a=portPoint(edge.from),b=portPoint(edge.to);return a&&b?[a,...(edge.points||[]),b]:null;}
let nodeGroupMarkup=null;
function renderNodeGroups(){
 const groups=new Map();for(const n of state.nodes){const g=n.multiplierGroup;if(!g)continue;if(!groups.has(g.id))groups.set(g.id,{group:g,nodes:[]});groups.get(g.id).nodes.push(n);}
 const markup=[...groups.values()].map(({group,nodes})=>{const left=Math.min(...nodes.map(n=>n.x))-12,top=Math.min(...nodes.map(n=>n.y))-36,right=Math.max(...nodes.map(n=>n.x+FactoryModel.nodeLayout(n).width))+12,bottom=Math.max(...nodes.map(n=>n.y+FactoryModel.nodeLayout(n).height))+12;return '<div class="node-group-frame" style="left:'+left+'px;top:'+top+'px;width:'+(right-left)+'px;height:'+(bottom-top)+'px"><button data-select-node-group="'+esc(group.id)+'" title="'+esc(uiText('Выделить группу · двойной клик — настройки'))+'">'+esc(group.name)+' ×'+number(group.multiplier)+'</button></div>';}).join('');if(markup!==nodeGroupMarkup){$('#node-groups').innerHTML=markup;nodeGroupMarkup=markup;}
}
viewport.addEventListener('click',e=>{if(e.altKey||altDown)return;const button=e.target.closest('[data-select-node-group]');if(button)selectNodes(state.nodes.filter(n=>n.multiplierGroup?.id===button.dataset.selectNodeGroup).map(n=>n.id));});

function powerPort(id,side='outputs'){
 const entry=calculation?.[side]?.[id],variants=entry?.variants||[];
 if(variants.length)return variants.every(v=>v.variant.fuel?.energyOnly);
 if(portInfo(id)?.row.virtualFuel?.energyOnly)return true;
 return side==='inputs'&&state.edges.some(e=>e.to===id&&portInfo(e.from)?.row.virtualFuel?.energyOnly);
}
function balanceItemFormat(t,value){return t.unit==='W'?resourceFormat(value,'J'):t.unit==='J'?measureText(value,'J'):fmt(value);}
function balanceItemFormatHTML(t,value){return ['W','J'].includes(t.unit)?measureHTML(value,t.unit):fmt(value);}
function wireFlowLabel(edge){
 const flow=calculation.flows[edge.id]||0,capacity=edge.lineCapacity;
 if(powerPort(edge.from)){if(!capacity||flow<capacity)return resourceFormat(flow,'J');const ratio=flow/capacity,nearest=Math.round(ratio),full=Math.abs(ratio-nearest)<=1e-7*Math.max(1,ratio)?nearest:Math.floor(ratio),rest=Math.max(0,flow-full*capacity);return full+'×'+resourceFormat(capacity,'J')+(rest>1e-7?' + '+resourceFormat(rest,'J'):'');}
 if(!capacity||flow<capacity)return fmt(flow)+'/'+unit();
 const ratio=flow/capacity,nearest=Math.round(ratio),full=Math.abs(ratio-nearest)<=1e-7*Math.max(1,ratio)?nearest:Math.floor(ratio),remainder=Math.max(0,flow-full*capacity);
 return number(full)+'×'+fmt(capacity)+(remainder>capacity*1e-9?' + '+fmt(remainder):'')+'/'+unit();
}
function wireFlowTitle(edge){const flow=calculation.flows[edge.id]||0;if(powerPort(edge.from))return uiText('Мощность потока: {0}',[resourceFormat(flow,'J')+' ('+measureBaseText(flow,'W')+')']);if(!edge.lineCapacity)return uiText('Поток: {0} шт/{1}',[fmt(flow),unit()]);return uiText('Всего {0} шт/{1} · одна линия: {2} шт/{1} · требуется линий: {3}',[fmt(flow),unit(),fmt(edge.lineCapacity),number(Math.ceil(Number((flow/edge.lineCapacity).toPrecision(12))))]);}
let wireCapacityId=null,wireCapacityFactor=1;
function openWireCapacity(id){
 const edge=state.edges.find(e=>e.id===id);if(!edge)return;wireCapacityId=id;wireCapacityFactor=powerPort(edge.from)?1:state.unit==='m'?60:1;$('#wire-corner-radius').value=edge.cornerRadius===undefined?'':String(edge.cornerRadius);
 $('#wire-capacity-unit').textContent=powerPort(edge.from)?uiText('Мощность одной линии, W'):uiText('Вместимость одной линии, шт/{0}',[unit()]);$('#wire-capacity-value').value=edge.lineCapacity?String(Number((edge.lineCapacity*wireCapacityFactor).toPrecision(12))):'';$('#wire-capacity-value').max=String(1e12*wireCapacityFactor);$('#wire-capacity-dialog').showModal();$('#wire-capacity-value').focus();
}
$('#wire-capacity-close').onclick=()=>{$('#wire-capacity-dialog').close();wireCapacityId=null;};
$('#wire-capacity-form').onsubmit=e=>{
 e.preventDefault();const edge=state.edges.find(edge=>edge.id===wireCapacityId);if(!edge)return;const raw=$('#wire-capacity-value').value.trim(),value=raw===''?0:Number(raw)/wireCapacityFactor;
 const radiusRaw=$('#wire-corner-radius').value.trim(),radius=radiusRaw===''?undefined:Number(radiusRaw);if(radius!==undefined&&(!Number.isFinite(radius)||radius<0||radius>1000))return notifyError(uiText('Радиус углов: от 0 до 1000'));
 if(!Number.isFinite(value)||value<0||value>1e12)return notifyError(uiText('Введите положительную вместимость или оставьте поле пустым'));
 if(value)edge.lineCapacity=value;else delete edge.lineCapacity;if(radius===undefined)delete edge.cornerRadius;else edge.cornerRadius=radius;$('#wire-capacity-dialog').close();wireCapacityId=null;drawWires();save();
};
$('#wire-capacity-reset').onclick=()=>{$('#wire-capacity-value').dataset.stagedFormula='null';$('#wire-corner-radius').dataset.stagedFormula='null';$('#wire-capacity-value').value='';$('#wire-corner-radius').value='';$('#wire-capacity-form').onsubmit({preventDefault(){}});};

function drawWires(){
 renderNodeGroups();
 const z=state.view.zoom;
 $('#wires').innerHTML=state.edges.map(edge=>{
  let path=edgePath(edge);if(!path)return '';
  if(drag?.kind==='endpoint'&&drag.edgeId===edge.id&&drag.preview){path=[...path];path[drag.endpoint==='from'?0:path.length-1]=drag.preview;}
  const appearance=itemAppearance(outputItemName(edge.from));
  const active=selectedEdge===edge.id,marked=selectedWirePoints.get(edge.id),d=FactoryModel.wirePath(path[0],path[path.length-1],path.slice(1,-1),edgeCornerRadius(edge));
  const center=edgeLabelCenter(edge,path),label={x:center.x+(edge.labelOffset?.x||0),y:center.y+(edge.labelOffset?.y||0)};
  const visiblePath=appearance.lineStyle==='flow'?FactoryModel.wireFlowArrows(path,edgeCornerRadius(edge),appearance.lineWidth*4):d;
  return `<g class="wire-group ${active?'selected':''}" data-edge="${esc(edge.id)}" style="--item-color:${outputColor(edge.from)};--wire-width:${appearance.lineWidth};--wire-dash:${wireDash(appearance.lineStyle)};--wire-cap:${appearance.lineStyle==='dotted'?'round':'butt'}"><path class="wire-hit" d="${d}"/>${appearance.borderStyle!=='none'&&appearance.borderWidth>0?`<path class="wire-outline ${appearance.lineStyle==='flow'?'wire-flow-outline':''}" d="${visiblePath}" style="stroke:${appearance.borderColor};stroke-width:${appearance.lineStyle==='flow'?2*appearance.borderWidth:appearance.lineWidth+2*appearance.borderWidth};stroke-dasharray:${wireDash(appearance.borderStyle)}"/>`:''}<path class="wire-line ${appearance.lineStyle==='flow'?'wire-flow':''}" d="${visiblePath}"/><text class="wire-label" data-wire-label="${esc(edge.id)}" dominant-baseline="central" x="${label.x}" y="${label.y}">${esc(wireFlowLabel(edge))}<title>${esc(wireFlowTitle(edge))}</title></text>${(active||altDown||marked?.size)?(edge.points||[]).map((p,j)=>uiText("<circle class=\"wire-handle{4}\" data-point=\"{0}\" cx=\"{1}\" cy=\"{2}\" r=\"{3}\"><title>Перетащить точку · двойной клик — удалить</title></circle>", [j, p.x, p.y, 5/z, marked?.has(j)?' is-selected':''])).join('')+`<circle class="wire-endpoint" data-endpoint="from" cx="${path[0].x+16}" cy="${path[0].y}" r="${5/z}"/><circle class="wire-endpoint" data-endpoint="to" cx="${path[path.length-1].x-16}" cy="${path[path.length-1].y}" r="${5/z}"/>`:''}</g>`;
 }).join('');
 if(connection){
  const start=portPoint(connection.port);if(start){const path=FactoryModel.wirePath(start,connection.cursor,connection.points,itemAppearance(portInfo(connection.port).row.item).cornerRadius);$('#wires').insertAdjacentHTML('beforeend',`<g class="wire-preview-group" style="--item-color:${itemColor(portInfo(connection.port).row.item)}"><path class="wire-line wire-preview" d="${path}"/>${connection.points.map(p=>`<circle class="wire-handle" cx="${p.x}" cy="${p.y}" r="${4/z}"/>`).join('')}</g>`);}
 }
}
function cleanupEdges(){state.edges=state.edges.filter(edge=>{const a=portInfo(edge.from),b=portInfo(edge.to);return a?.type==='output'&&b?.type==='input'&&a.node!==b.node&&(b.row.acceptTags?.length||b.row.followSource||['modify','pass'].includes(a.row.action)||a.row.item.trim().toLowerCase()===b.row.item.trim().toLowerCase());});}
function fixedRecipePort(info){return !!info&&(!info.node.kind||info.node.kind==='container');}
function recipeItemsCompatible(from,to,gestureSource=from){
 const a=portInfo(from),b=portInfo(to),destination=gestureSource===to?a:b;if(!a||!b)return true;
 if(b.node.fuelSink){const variants=calculation?.outputs[from]?.variants||[];return variants.length?variants.some(v=>FactorySemantics.accepts(v.variant,b.row)):FactorySemantics.accepts(FactorySemantics.baseVariant(a.row,availableLibrary(true)),b.row);}
 if(!fixedRecipePort(destination))return true;
 const variants=calculation?.outputs[from]?.variants||[];if(variants.length)return variants.some(v=>FactorySemantics.accepts(v.variant,b.row));
 if(b.row.fuelConsumer)return FactorySemantics.accepts(FactorySemantics.baseVariant(a.row,availableLibrary(true)),b.row);
 if(b.row.acceptTags?.length||Object.keys(b.row.matchData||{}).length)return false;
 return !!b.row.followSource||['modify','pass'].includes(a.row.action)||FactoryLibrary.key(a.row.item)===FactoryLibrary.key(b.row.item);
}
function connectionError(from,to,gestureSource=from){const a=portInfo(from),b=portInfo(to);if(b?.row.fuelConsumer&&!recipeItemsCompatible(from,to,gestureSource))return uiText('Это топливо не подходит для данной машины');return a&&b&&a.node!==b.node&&!recipeItemsCompatible(from,to,gestureSource)?uiText('Несовместимые предметы: {0} → {1}',[calculation?.outputs[from]?.variants?.[0]?.variant.base||a.row.item,b.row.item]):uiText('Соедините выход и вход разных узлов без повторной связи');}
function compatible(from,to,ignoreEdge=null,gestureSource=from){const a=portInfo(from),b=portInfo(to);if(a?.type!=='output'||b?.type!=='input'||a.node===b.node||state.edges.some(e=>e.id!==ignoreEdge&&e.from===from&&e.to===to))return false;if(!recipeItemsCompatible(from,to,gestureSource))return false;if(b.node.kind==='preview'&&state.edges.some(e=>e.id!==ignoreEdge&&e.to===to))return false;if(b.node.kind==='container'){const variants=calculation?.outputs[from]?.variants||[];return variants.length?variants.some(v=>FactorySemantics.accepts(v.variant,b.row)):!b.row.acceptTags?.length&&!Object.keys(b.row.matchData||{}).length&&FactoryLibrary.key(a.row.item)===FactoryLibrary.key(b.row.item);}if(b.row.acceptTags?.length||Object.keys(b.row.matchData||{}).length){const variants=calculation?.outputs[from]?.variants||[];return variants.some(v=>FactorySemantics.accepts(v.variant,{...b.row,item:b.row.acceptTags?.length?b.row.item:v.variant.base}));}return true;}
function adoptItem(from,to,gestureSource=from){if(fixedRecipePort(portInfo(gestureSource===to?from:to)))return;if(gestureSource===to){if(portInfo(from)?.node.fuelSource)return;const origin=portInfo(to),destination=portInfo(from);if(!origin||!destination)return;const names=[...new Set((calculation?.inputs[to]?.variants||[]).filter(v=>v.rate>1e-9).map(v=>v.variant.base))],name=names.length===1?names[0]:origin.row.item;destination.row.item=name;if(destination.row.members)for(const n of FactoryContainers.allNodes(projectNodes()))for(const r of n.outputs)if(destination.row.members.includes(r.id))r.item=name;cleanupEdges();return;}if(adoptPortalItem(from,to))return;if(portInfo(to)?.node.kind==="container")return;const a=portInfo(from),b=portInfo(to);if(a&&b){if(!b.row.acceptTags?.length){b.row.item=calculation?.outputs[from]?.variants?.[0]?.variant.base||a.row.item;b.row.followSource=isRouting(b.node)||b.node.kind==='preview'||['modify','pass'].includes(a.row.action);}if(b.node.kind==='preview'||b.node.kind==='portal')b.node.outputs[0].item=b.row.item;cleanupEdges();}}
function adoptPortalItem(from,to){
 const a=portInfo(from),b=portInfo(to);if(!a||!b||b.node.kind==='container')return false;
 if(b.node.kind==='script'){b.row.followSource=true;cleanupEdges();return true;}
 if(b.node.kind==='sink'){b.row.followSource=true;cleanupEdges();return true;}
 const names=[...new Set((calculation?.outputs[from]?.variants||[]).map(v=>v.variant.base))];
 if(b.node.kind==='portal'){b.row.followSource=true;b.row.item=names.length===1?names[0]:a.row.item;b.node.outputs[0].item=b.row.item;cleanupEdges();return true;}
 if(a.node.kind==='portal'&&b.node.kind!=='preview'){if(!b.row.acceptTags?.length){if(names.length===1)b.row.item=names[0];b.row.followSource=false;}cleanupEdges();return true;}
 return false;
}
function updateItemSuggestions(){
 $('#fuel-item-suggestions').innerHTML=availableLibrary(true).items.filter(i=>i.fuel).map(i=>'<option value="'+esc(i.name)+'" '+optionIcon(i.icon)+'></option>').join('');
 $('#fuel-category-suggestions').innerHTML=[...new Set(availableLibrary(true).items.flatMap(i=>i.fuel?.categories||[]))].map(c=>'<option value="'+esc(c)+'"></option>').join('');
 $('#process-suggestions').innerHTML=[...new Set([...librarySets().flatMap(source=>source.data.recipes.flatMap(r=>FactoryLibrary.recipeTypes(r))),...availableLibrary(true).nodeTypes.flatMap(type=>type.processTypes||[])].filter(Boolean))].sort((a,b)=>a.localeCompare(b,globalThis.FactoryI18n?.language||'ru')).map(name=>'<option value="'+esc(name)+'"></option>').join('');
 $('#portal-channels').innerHTML=[...new Set(FactoryContainers.allNodes(projectNodes()).filter(n=>n.kind==='portal').map(n=>n.channel))].sort().map(id=>`<option value="${esc(id)}"></option>`).join('');
 const itemIcons=new Map(availableLibrary(true).items.map(i=>[FactoryLibrary.key(i.name),i.icon])),names=new Set(availableLibrary().items.map(i=>i.name));for(const n of FactoryContainers.allNodes(projectNodes()))for(const r of [...n.inputs,...n.outputs])if(!r.followSource&&!['modify','pass'].includes(r.action)&&r.item.trim())names.add(r.item.trim());$('#item-suggestions').innerHTML=[...names].sort((a,b)=>a.localeCompare(b,globalThis.FactoryI18n?.language||'ru')).map(name=>`<option value="${esc(name)}" ${optionIcon(itemIcons.get(FactoryLibrary.key(name)))}></option>`).join('');
 const resources=new Set([...FactoryContainers.allNodes(projectNodes()),...availableLibrary().recipes].flatMap(n=>[...(n.resources||[]),...(n.consumers||[]).filter(c=>c.kind==='resource'),...(n.passiveResources||[])].map(r=>r.name)));$('#resource-suggestions').innerHTML=[...resources].sort((a,b)=>a.localeCompare(b,globalThis.FactoryI18n?.language||'ru')).map(name=>`<option value="${esc(name)}"></option>`).join('');
}
function addConnectionPoint(p,free=false){if(!connection)return;if(connection.points.length>=100){notifyError(uiText("Максимум 100 точек на связь"));return;}const point=free?p:snapWirePoint(p),last=connection.points.at(-1);if(!last||last.x!==point.x||last.y!==point.y)connection.points.push(point);drawWires();}
function completeConnection(port){
 if(!connection)return false;
 const start=portInfo(connection.port),end=portInfo(port);if(!start||!end||start.type===end.type)return false;
 const from=start.type==='output'?connection.port:port,to=start.type==='output'?port:connection.port;
 const target=portInfo(to);if(target?.node.kind==='preview'&&state.edges.some(e=>e.to===to))return notifyError(uiText("У предпросмотра может быть только один входной предмет"));
 if(target?.node.kind==='container'&&!((calculation.outputs[from]?.variants||[]).some(v=>FactorySemantics.accepts(v.variant,target.row))||FactoryLibrary.key(portInfo(from)?.row.item||'')===FactoryLibrary.key(target.row.item)))return notifyError(uiText("Этот вход контейнера принимает другой предмет"));
 if(!compatible(from,to,null,connection.port)){notifyError(connectionError(from,to,connection.port));return false;}
 adoptItem(from,to,connection.port);
 state.edges.push({id:uid(),from,to,points:start.type==='output'?connection.points:[...connection.points].reverse(),style:'straight'});
 connection=null;render();save();return true;
}
function insertBend(edge,p,free=false){const path=edgePath(edge);if(!path)return -1;edge.points??=[];if(edge.points.length>=100){notifyError(uiText("Максимум 100 точек на связь"));return -1;}const snapped=free?p:snapWirePoint(p),i=FactoryModel.insertPointIndex(path,snapped);edge.points.splice(i,0,snapped);return i;}
function updateMode(){
 $('#container-group').disabled=!selected.size;$('#group-container').disabled=!selected.size;$('#canvas-back').hidden=!navigation.length;$('#canvas-location').textContent=navigation.length?uiText("Схема / ")+navigation.map(f=>f.state.nodes.find(n=>n.id===f.id)?.name||uiText("Контейнер")).join(' / '):'';$('#canvas-path').hidden=!navigation.length;
 viewport.classList.toggle('pipette',!!brush);viewport.classList.toggle('connecting',!!connection);viewport.classList.toggle('space-pan',spaceDown);
 $('#mode-hint').hidden=!brush&&!connection;
 $('#mode-hint').textContent=brush?uiText("Копия в курсоре · ЛКМ — поставить · Esc — отменить"):connection?uiText("Выберите второй порт · Ctrl + ЛКМ — точка · ПКМ или Esc — отменить"):'';
}
function updateBrush(){if(!brush)return;const raw={x:worldPoint(lastPointer).x-24,y:worldPoint(lastPointer).y-24},p=lastPointer.shiftKey?raw:snapPoint(raw);brush.x=p.x;brush.y=p.y;$('#ghost').style.left=p.x+'px';$('#ghost').style.top=p.y+'px';}
function clearBrush(){brush=null;regionBrush=null;$('#ghost').hidden=true;$('#ghost').innerHTML='';updateMode();}
function takeCopy(n){clearBrush();connection=null;selectedEdge=null;brush=FactoryModel.duplicate(n,uid);$('#ghost').innerHTML=nodeHTML(brush,true);$('#ghost').hidden=false;updateBrush();drawWires();updateMode();}
function takeNewMachine(n){takeCopy({...n,collapsed:false});}
function placeCopy(){if(!brush)return;updateBrush();if(regionBrush){placeRegion();return;}const copy=brush;state.nodes.push(copy);if(!copy.kind)rememberNodeType(libraryType(copy.typeId));clearBrush();selected=new Set([copy.id]);render();save();if(copy.kind==='note')beginNoteEdit(copy.id);}
function createNode(p){if(state.nodes.length>=500)return notifyError(uiText('Максимум 500 узлов'));openTypePicker({mode:'canvas',point:{...p}});}
function deleteNodes(ids){state.nodes=state.nodes.filter(n=>!ids.has(n.id));cleanupEdges();selected.clear();connection=null;render();save();}
function deleteEdge(){if(!selectedEdge)return;state.edges=state.edges.filter(e=>e.id!==selectedEdge);selectedEdge=null;recalculate();updateMode();save();}
function beginNameEdit(input){if(!input)return;const n=state.nodes.find(n=>n.id===input.closest('[data-node]')?.dataset.node);if(!n||!nodeRecipeEditable(n))return;input.value=n.name;input.readOnly=false;input.tabIndex=0;input.focus();input.select();}
function finishNameEdit(input){
 if(input.readOnly)return;
 const n=state.nodes.find(n=>n.id===input.closest('[data-node]')?.dataset.node);if(!n)return;
 const value=input.value.trim();if(value){n.name=value;input.value=value;save();}else input.value=n.name;
 input.readOnly=true;input.tabIndex=-1;input.value=displayName(n);
}

// Editing keeps the input elements in place so the caret and selection are preserved.
$('#nodes').addEventListener('focusout',e=>{if(e.target.dataset.field==='name'&&!e.target.dataset.row)finishNameEdit(e.target);});
$('#nodes').addEventListener('keydown',e=>{
 if(e.target.dataset.field==='channel'){if(e.key==='Enter'){e.preventDefault();e.target.blur();}if(e.key==='Escape'){e.preventDefault();e.stopPropagation();e.target.value=state.nodes.find(n=>n.id===e.target.closest('[data-node]')?.dataset.node)?.channel||'';e.target.blur();}return;}
 if(e.target.dataset.field!=='name'||e.target.dataset.row)return;
 if(e.key==='Enter'){e.preventDefault();finishNameEdit(e.target);e.target.blur();}
 if(e.key==='Escape'){const n=state.nodes.find(n=>n.id===e.target.closest('[data-node]')?.dataset.node);if(n)e.target.value=displayName(n);e.target.readOnly=true;e.target.tabIndex=-1;e.target.blur();}
});
$('#nodes').addEventListener('wheel',e=>{
 const t=e.target;if(!(t instanceof HTMLInputElement)||document.activeElement!==t||e.deltaY===0)return;
 const field=t.dataset.field,quantity=field==='amount'&&t.dataset.row;if(t.readOnly||!quantity&&!['machines','efficiency','seconds'].includes(field))return;
 const n=state.nodes.find(n=>n.id===t.closest('[data-node]')?.dataset.node);if(!n||!canChangeNodeField(n,t.dataset.field))return;
 e.preventDefault();e.stopPropagation();const value=Number(t.value);if(!Number.isFinite(value))return;
 const step=field==='efficiency'?5/efficiencyInputFactor(n):1,min=quantity?Number(t.min||.001):field==='efficiency'?0:field==='machines'?1:0.001,max=quantity?Number(t.max||1e9):field==='efficiency'?10000/efficiencyInputFactor(n):1e9,next=Math.max(min,Math.min(max,roundedInputValue(value+(e.deltaY<0?step:-step))));
 const candidate=structuredClone(n);if(quantity){const row=[...candidate.inputs,...candidate.outputs].find(r=>r.id===t.dataset.row);if(!row)return;row.amount=next*quantityInputFactor(n);}else candidate[field]=next*(field==='efficiency'?efficiencyInputFactor(n):1);
 try{FactorySemantics.validateNode(candidate);}catch{return;}
 n.inputs=candidate.inputs;n.outputs=candidate.outputs;const edited=quantity?[...n.inputs,...n.outputs].find(r=>r.id===t.dataset.row):n;if(edited?.formulas)delete edited.formulas[field];if(!quantity)n[field]=candidate[field];t.value=String(next);recalculate();save();
},{passive:false});
$('#nodes').addEventListener('input',e=>{
 const t=e.target;if(!(t instanceof HTMLInputElement)||!t.dataset.field)return;
 const n=state.nodes.find(n=>n.id===t.closest('[data-node]')?.dataset.node);if(!n||!canChangeNodeField(n,t.dataset.field))return;
 if(t.dataset.field==='color'){if(/^#[0-9a-f]{6}$/i.test(t.value)){n.color=t.value;applyNodeColor(n);syncNodeInspector();save();}return;}
 if(t.type!=='number'||!t.checkValidity())return;
 if(t.dataset.row&&t.dataset.field==='amount'){
  const candidate=structuredClone(n),r=[...candidate.inputs,...candidate.outputs].find(r=>r.id===t.dataset.row),old=[...n.inputs,...n.outputs].find(r=>r.id===t.dataset.row);if(!r||!old)return;r.amount=Number(t.value)*quantityInputFactor(n);
  try{FactorySemantics.validateNode(candidate);}catch(err){t.value=quantityDisplay(n,old.amount);notifyError(err.message);return;}n.inputs=candidate.inputs;n.outputs=candidate.outputs;
 }else if(t.dataset.row){const r=[...n.inputs,...n.outputs].find(r=>r.id===t.dataset.row);if(r)r[t.dataset.field]=Number(t.value)/(t.dataset.field==='requirement'&&state.unit==='m'?60:1);}else n[t.dataset.field]=Number(t.value)*(t.dataset.field==='efficiency'?efficiencyInputFactor(n):1);
 recalculate();save();
});
$('#nodes').addEventListener('change',e=>{
 const t=e.target;if(!(t instanceof HTMLInputElement)||!t.dataset.field)return;
 const n=state.nodes.find(n=>n.id===t.closest('[data-node]')?.dataset.node);if(!n||!canChangeNodeField(n,t.dataset.field))return;
 const row=t.dataset.row?[...n.inputs,...n.outputs].find(r=>r.id===t.dataset.row):null,field=t.dataset.field,record=row||n;
 if(field==='color'){if(/^#[0-9a-f]{6}$/i.test(t.value)){n.color=t.value;applyNodeColor(n);save();}return;}
 if(field==='name'&&t.readOnly)return;
 if(!t.checkValidity()||(t.type!=='number'&&field!=='subtitle'&&!t.value.trim())){t.value=field==='requirement'?requirementValue(record[field]):field==='amount'?quantityDisplay(n,record[field]):field==='efficiency'?record[field]/efficiencyInputFactor(n):record[field];notifyError(uiText("Введите корректное значение"));return;}
 record[field]=t.type==='number'?Number(t.value)*(field==='amount'?quantityInputFactor(n):field==='efficiency'?efficiencyInputFactor(n):field==='requirement'&&state.unit==='m'?1/60:1):t.value.trim();t.value=field==='requirement'?requirementValue(record[field]):field==='amount'?quantityDisplay(n,record[field]):field==='efficiency'?record[field]/efficiencyInputFactor(n):record[field];
 if(field==='item'){record.followSource=false;updateItemSuggestions();cleanupEdges();const wrap=t.closest('.ingredient'),port=wrap.querySelector('[data-port]');wrap.style.setProperty('--item-color',itemColor(record.item));port.setAttribute('aria-label',`${port.dataset.type==='input'?uiText("Вход"):uiText("Выход")}: ${record.item}`);}
 recalculate();save();
});
$('#nodes').addEventListener('click',e=>{
 if(suppressClick)return;
 const rate=e.target.closest('[data-toggle-rate]');if(rate){e.stopPropagation();const id=rate.dataset.toggleRate;if(plannedRateRows.has(id))plannedRateRows.delete(id);else plannedRateRows.add(id);renderDisplayedRates();return;}
 if(e.target.closest('[data-close-inspector]')){nodeInspector=null;render();return;}
 const button=e.target.closest('button');if(!button||button.dataset.port)return;
 const n=state.nodes.find(n=>n.id===button.closest('[data-node]')?.dataset.node);if(!n)return;
 if(button.dataset.itemAppearance){const row=[...n.inputs,...n.outputs].find(row=>row.id===button.dataset.itemAppearance);if(row)openCanvasItemAppearance(row);return;}
 if(button.dataset.fuelToggle){connection=null;n.fuelExpanded=n.fuelExpanded!==true;render();save();return;}
 if(button.dataset.openPreview){openPreviewData(n.id);return;}
 if(button.dataset.quantityMode){n.quantityMode=n.quantityMode==='time'?'cycle':'time';render();save();return;}
 if(button.dataset.nodeEditMode){toggleNodeEditing(n.id);return;}
 if(button.dataset.fitMachines){fitMachineCount(n.id,e.shiftKey);return;}
 if(button.dataset.inspectNode){openNodeInspector(n.id);return;}
 if(button.dataset.calculationMode){n.calculationMode=n.calculationMode==='backward'?'forward':'backward';render();save();return;}
 if(button.dataset.saveRecipe){openRecipeSave(n.id);return;}
 if(button.dataset.changeType){openNodeType(n.id);return;}
 if(button.dataset.rowSettings){openMetadata({kind:'row',nodeId:n.id,rowId:button.dataset.rowSettings});return;}
 if(button.dataset.nodeResources){openResources(n.id);return;}
 if(button.dataset.deleteNode){deleteNodes(new Set([n.id]));return;}
 if(button.dataset.editScript){openScriptEditor(n.id);return;}
 if(button.dataset.findPortals){showRelatedPortals(n.channel);return;}
 if(button.dataset.containerGroup){openContainerGroup([n.id]);return;}
 if(button.dataset.renameContainer){beginNameEdit(nodeElement(n.id)?.querySelector('.node-name'));return;}
 if(button.dataset.openContainer){enterContainer(n.id);return;}
 if(button.dataset.ungroupContainer){const ids=FactoryContainers.ungroup(state,n.id,uid);selected=new Set(ids);render();save();return;}
 if(button.dataset.collapseNode){if(n.kind==='preview')return;n.collapsed=!n.collapsed;render();save();return;}
 if((button.dataset.addRow||button.dataset.removeRow||button.dataset.rowSettings)&&!nodeRecipeEditable(n))return;
 if(button.dataset.addRow){if(n.inputs.length+n.outputs.length>=100)return notifyError(uiText("Максимум 100 предметов на рецепт"));n[button.dataset.addRow].push(item('New item'));render();const input=nodeElement(n.id).querySelector(`.${button.dataset.addRow} .ingredient:last-of-type .ingredient-name`);input?.focus();input?.select();save();}
 if(button.dataset.removeRow){removeRow(n,button.dataset.removeRow);}
});
$('#nodes').addEventListener('keydown',e=>{const rate=e.target.closest('[data-toggle-rate]');if(!rate||!['Enter',' '].includes(e.key))return;e.preventDefault();e.stopPropagation();rate.click();});

function clearRowDrag(){if(drag?.kind==='rows'){for(const entry of drag.entries){entry.element.classList.remove('row-being-dragged','row-reorder-animated','row-drop-before','row-drop-after');entry.element.style.transform=entry.originalTransform;}}$('#row-drag-preview').hidden=true;}
function startRowDrag(e){
 const handle=e.target.closest('[data-reorder-row]');if(!handle||!e.isPrimary||e.button!==0||drag||brush||connection||spaceDown||e.altKey||altDown)return false;
 const element=handle.closest('[data-node]'),n=state.nodes.find(n=>n.id===element?.dataset.node),side=handle.dataset.reorderSide;if(!canReorderNodeRows(n)||!['inputs','outputs'].includes(side)||n[side].length<2)return false;
 const entries=[...element.querySelectorAll('[data-reorder-row]')].filter(button=>button.dataset.reorderSide===side).map(button=>({id:button.dataset.reorderRow,element:button.closest('.ingredient,.compact-ingredient')})).filter(entry=>entry.element);
 const sourceIndex=entries.findIndex(entry=>entry.id===handle.dataset.reorderRow);if(sourceIndex<0||!entries.length)return false;
 for(const entry of entries){entry.box=entry.element.getBoundingClientRect();entry.originalTransform=entry.element.style.transform||'';entry.element.classList.add('row-reorder-animated');}
 const scrollContainer=handle.closest('.inspector-content');
 window.FactoryChoices?.close();undoHistory.breakGroup();drag={kind:'rows',nodeId:n.id,side,rowId:handle.dataset.reorderRow,from:sourceIndex,targetIndex:sourceIndex,entries,handle,scrollContainer,startScroll:scrollContainer?.scrollTop||0,scale:scrollContainer?1:state.view.zoom,pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,moved:false};return true;
}
function moveRowDrag(e){
 e.preventDefault?.();if(!drag.rowFocusCleared){drag.rowFocusCleared=true;window.FactoryChoices?.close();document.getSelection?.()?.removeAllRanges();if(document.activeElement===drag.handle)drag.handle.blur();}
 const source=drag.entries.find(entry=>entry.id===drag.rowId);source.element.classList.add('row-being-dragged');const others=drag.entries.filter(entry=>entry!==source),scroll=(drag.scrollContainer?.scrollTop||0)-drag.startScroll,dy=e.clientY-drag.startY+scroll,center=source.box.top+source.box.height/2+dy;
 drag.targetIndex=others.filter(entry=>center>entry.box.top+entry.box.height/2).length;
 const boxes=drag.entries.map(entry=>entry.box),top=Math.min(...boxes.map(box=>box.top)),bottom=Math.max(...boxes.map(box=>box.bottom));
 drag.validTarget=e.clientX>=Math.min(...boxes.map(box=>box.left))-16&&e.clientX<=Math.max(...boxes.map(box=>box.right))+16&&e.clientY>=top-scroll-20&&e.clientY<=bottom-scroll+20;if(drag.validTarget&&drag.scrollContainer){const clip=drag.scrollContainer.getBoundingClientRect();drag.validTarget=e.clientY>=clip.top&&e.clientY<=clip.bottom;}
 const order=[...others];order.splice(drag.targetIndex,0,source);const slots=[...drag.entries].sort((a,b)=>a.box.top-b.box.top);
 for(let index=0;index<order.length;index++){const entry=order[index],offset=entry===source?Math.max(top-source.box.top,Math.min(bottom-source.box.bottom,dy)):slots[index].box.top-entry.box.top;entry.element.style.transform='translateY('+(offset/(drag.scale||1))+'px)';}
 $('#row-drag-preview').hidden=true;
}
$('#row-reorder-toggle').onclick=()=>{reorderRowsEnabled=!reorderRowsEnabled;try{localStorage.setItem('potok-reorder-rows',reorderRowsEnabled?'1':'0');}catch{}render();};
function capture(e){viewport.setPointerCapture(e.pointerId);}
// Canvas gestures cancel native pointer defaults, including the usual focus change.
// Commit and blur the old field before any gesture handler can cancel that change.
window.addEventListener('pointerdown',e=>{
 const active=document.activeElement;
 if(isEditable(active)&&active!==e.target&&!active.contains(e.target)){
  // Blurring alone preserves a text field's selection for its next paint/focus.
  if(typeof active.selectionEnd==='number'&&typeof active.setSelectionRange==='function')active.setSelectionRange(active.selectionEnd,active.selectionEnd);
  active.blur();
 }
},true);
viewport.addEventListener('pointerdown',e=>{
 if(!isEditable(e.target))document.getSelection?.()?.removeAllRanges();
 closeProjectMenu();
 if(startRowDrag(e))return;
 if(e.target.closest('[data-inspector]')){
  if(e.target.closest('.inspector-bar')&&!e.target.closest('button')&&e.isPrimary&&e.button===0&&!drag&&nodeInspector){
   e.preventDefault();window.FactoryChoices?.close();drag={kind:'inspector',pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,x:nodeInspector.x,y:nodeInspector.y,moved:false};capture(e);
  }else if(!e.target.closest('input,button,select,textarea,[data-toggle-rate]'))e.preventDefault();
  return;
 }
 if(!e.isPrimary||drag||(e.button!==0&&e.button!==1))return;
 lastPointer={clientX:e.clientX,clientY:e.clientY,shiftKey:e.shiftKey};
 if(e.altKey||altDown){
  e.preventDefault();const handle=e.target.closest('[data-point]'),wire=e.target.closest('[data-edge]');if(!handle||!wire||e.button!==0)return;
  const edge=state.edges.find(x=>x.id===wire.dataset.edge);if(!edge)return;
  drag={kind:'point',edgeId:edge.id,pointIndex:Number(handle.dataset.point),pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,original:structuredClone(edge.points||[]),moved:false};capture(e);return;
 }
 const p=worldPoint(e),pan=e.button===1||(spaceDown&&e.button===0);
 if(pan){e.preventDefault();drag={kind:'pan',pointerId:e.pointerId,start:p,startX:e.clientX,startY:e.clientY,x:state.view.x,y:state.view.y,moved:false};viewport.classList.add('panning');capture(e);return;}
 if(brush){e.preventDefault();e.stopPropagation();if(state.nodes.length>=500)return notifyError(uiText("Максимум 500 узлов"));placeCopy();suppressClick=true;return;}
 const port=e.target.closest('[data-port]');
 if(connection){
  e.preventDefault();
  if(port){completeConnection(port.dataset.port);return;}
  if(e.ctrlKey)addConnectionPoint(p,e.shiftKey);
  else if(!e.target.closest('[data-node],[data-edge]'))openLinkedNodeDialog(connection,{...p,free:e.shiftKey});else notifyError(uiText("Выберите порт или пустое место"));
  return;
 }
 if(port){
  e.preventDefault();selectedEdge=null;connection={port:port.dataset.port,points:[],cursor:p};drag={kind:'connect',pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,moved:false};capture(e);drawWires();updateMode();return;
 }
 if(e.target.closest('input,button,select,textarea,[data-toggle-rate]'))return;
 if(e.target.closest('.preview-content'))return;
 const wire=e.target.closest('[data-edge]');
 if(wire){
  e.preventDefault();selected.clear();for(const el of $('#nodes').querySelectorAll('[data-node]'))el.classList.remove('selected');const edge=state.edges.find(x=>x.id===wire.dataset.edge),point=e.target.closest('[data-point]'),endpoint=e.target.closest('[data-endpoint]');
  const changed=selectedEdge!==edge.id;selectedEdge=edge.id;
  const label=e.target.closest('[data-wire-label]');if(label){const center=edgeLabelCenter(edge);drag={kind:'label',edgeId:edge.id,pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,original:edge.labelOffset?{...edge.labelOffset}:null,grab:{x:p.x-center.x-(edge.labelOffset?.x||0),y:p.y-center.y-(edge.labelOffset?.y||0)},moved:false};for(const group of $('#wires').querySelectorAll('.wire-group.selected'))group.classList.remove('selected');wire.classList.add('selected');renderBalance();updateMode();return;}
  if(e.ctrlKey&&!point&&!endpoint){insertBend(edge,p,e.shiftKey);drawWires();renderBalance();save();return;}
  if(point||endpoint){drag={kind:point?'point':'endpoint',edgeId:edge.id,pointIndex:point?Number(point.dataset.point):null,endpoint:endpoint?.dataset.endpoint,pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,original:structuredClone(edge.points||[]),moved:false};}
  if(changed)drawWires();renderBalance();updateMode();return;
 }
 const node=e.target.closest('[data-node]');
 if(node){
  e.preventDefault();const id=node.dataset.node;
  if(e.shiftKey){const next=new Set(selected);if(next.has(id))next.delete(id);else next.add(id);selectNodes(next);}else if(!selected.has(id))selectNodes([id]);
  else {selectedEdge=null;drawWires();}
  if(!selected.has(id))return;
  const target=state.nodes.find(n=>n.id===id),frameMove=target?.kind==='frame'&&(e.ctrlKey||!!e.target.closest('.frame-title'));if(target?.kind==='frame'&&!frameMove)return;
  const moving=new Set([...selected].filter(id=>e.ctrlKey||frameMove||state.nodes.find(n=>n.id===id)?.kind!=='frame'));if(e.ctrlKey||frameMove)for(const id of FactoryFrames.members(state.nodes,state.nodes.filter(n=>n.kind==='frame'&&moving.has(n.id))))moving.add(id);
  const positions=state.nodes.filter(n=>moving.has(n.id)).map(n=>({id:n.id,x:n.x,y:n.y})),ports=new Set(state.nodes.filter(n=>moving.has(n.id)).flatMap(n=>[...n.inputs,...n.outputs].map(row=>row.id)));
  drag={kind:'nodes',pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,start:p,anchor:positions.find(position=>position.id===id),positions,wires:state.edges.filter(edge=>(ports.has(edge.from)&&ports.has(edge.to))||selectedWirePoints.get(edge.id)?.size).map(edge=>({id:edge.id,points:structuredClone(edge.points||[]),indices:ports.has(edge.from)&&ports.has(edge.to)?null:[...selectedWirePoints.get(edge.id)]})),moved:false};
  // Delay capture until motion so a plain click retains its normal target.
  return;
 }
 e.preventDefault();selectedEdge=null;
 const base=e.shiftKey?new Set(selected):new Set(),basePoints=e.shiftKey?new Map([...selectedWirePoints].map(([id,indices])=>[id,new Set(indices)])):new Map();selectNodes(base);
 drag={kind:'marquee',pointerId:e.pointerId,start:p,startX:e.clientX,startY:e.clientY,base,basePoints,moved:false};capture(e);
});
viewport.addEventListener('pointermove',e=>{
 lastPointer={clientX:e.clientX,clientY:e.clientY,shiftKey:e.shiftKey};
 if(brush)updateBrush();
 if(connection){connection.cursor=e.ctrlKey&&!e.shiftKey?snapWirePoint(worldPoint(e)):worldPoint(e);drawWires();}
 if(!drag||drag.pointerId!==e.pointerId)return;
 const dx=e.clientX-drag.startX,dy=e.clientY-drag.startY;
 if(Math.abs(dx)+Math.abs(dy)>3)drag.moved=true;
 if(!drag.moved)return;
 if(!viewport.hasPointerCapture(e.pointerId))capture(e);
 if(drag.kind==='rows'){moveRowDrag(e);return;}
 const p=worldPoint(e);
 if(drag.kind==='inspector'){if(nodeInspector){nodeInspector.x=Math.max(0,Math.min(window.innerWidth-80,drag.x+dx));nodeInspector.y=Math.max(0,Math.min(window.innerHeight-32,drag.y+dy));positionNodeInspector();}return;}
 if(drag.kind==='pan'){state.view.x=drag.x+dx;state.view.y=drag.y+dy;transform();if(brush)updateBrush();return;}
 if(drag.kind==='connect')return;
 if(drag.kind==='nodes'){
  const anchor=drag.anchor||drag.positions[0],deltaX=e.shiftKey?p.x-drag.start.x:FactoryModel.snap(anchor.x+p.x-drag.start.x)-anchor.x,deltaY=e.shiftKey?p.y-drag.start.y:FactoryModel.snap(anchor.y+p.y-drag.start.y)-anchor.y;
  for(const start of drag.positions){const n=state.nodes.find(n=>n.id===start.id);n.x=start.x+deltaX;n.y=start.y+deltaY;const el=graphNodeElement(n.id);el.style.left=n.x+'px';el.style.top=n.y+'px';}
  for(const wire of drag.wires||[]){const edge=state.edges.find(edge=>edge.id===wire.id);if(edge)edge.points=wire.points.map((point,index)=>!wire.indices||wire.indices.includes(index)?{x:point.x+deltaX,y:point.y+deltaY}:{...point});}
  drawWires();return;
 }
 if(drag.kind==='marquee'){
  const left=Math.min(p.x,drag.start.x),top=Math.min(p.y,drag.start.y),right=Math.max(p.x,drag.start.x),bottom=Math.max(p.y,drag.start.y),box=$('#marquee');box.hidden=false;
  Object.assign(box.style,{left:left+'px',top:top+'px',width:right-left+'px',height:bottom-top+'px'});
  const next=new Set(drag.base);for(const n of state.nodes){const {width,height}=FactoryModel.nodeLayout(n);if(n.kind==='frame'?(n.x>=left&&n.x+width<=right&&n.y>=top&&n.y+height<=bottom):(n.x<=right&&n.x+width>=left&&n.y<=bottom&&n.y+height>=top))next.add(n.id);}selected=next;selectedWirePoints=new Map([...drag.basePoints].map(([id,indices])=>[id,new Set(indices)]));for(const edge of state.edges)(edge.points||[]).forEach((point,index)=>{if(point.x>=left&&point.x<=right&&point.y>=top&&point.y<=bottom){if(!selectedWirePoints.has(edge.id))selectedWirePoints.set(edge.id,new Set());selectedWirePoints.get(edge.id).add(index);}});updateSelection();return;
 }
 const edge=state.edges.find(x=>x.id===drag.edgeId);if(!edge)return;
 if(drag.kind==='label'){const center=FactoryModel.pathMidpoint(edgePath(edge));edge.labelOffset={x:p.x-drag.grab.x-center.x,y:p.y-drag.grab.y-center.y};drawWires();}
 if(drag.kind==='point'){edge.points[drag.pointIndex]=e.shiftKey?p:snapWirePoint(p);drawWires();}
 if(drag.kind==='endpoint'){drag.preview=p;drawWires();}
});
function finishDrag(e){
 if(!drag||drag.pointerId!==e.pointerId)return;
 const finished=drag,normal=e.type==='pointerup';let blankDrop=null;
 if(finished.kind==='rows'){if(normal&&finished.moved)moveRowDrag(e);const n=state.nodes.find(n=>n.id===finished.nodeId);clearRowDrag();drag=null;if(viewport.hasPointerCapture(e.pointerId))viewport.releasePointerCapture(e.pointerId);if(finished.moved){suppressClick=true;setTimeout(()=>suppressClick=false,0);}if(normal&&finished.moved&&finished.validTarget&&n&&FactoryModel.reorderRow(n,finished.side,finished.rowId,finished.targetIndex)){render();save();}undoHistory.breakGroup();return;}
 if(finished.kind==='inspector'){if(!normal&&nodeInspector){nodeInspector.x=finished.x;nodeInspector.y=finished.y;positionNodeInspector();}drag=null;if(viewport.hasPointerCapture(e.pointerId))viewport.releasePointerCapture(e.pointerId);return;}
 if(finished.kind==='connect'&&connection){
  const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-port]');
  if(normal&&target&&target.dataset.port!==connection.port){completeConnection(target.dataset.port);}
  else if(normal&&e.ctrlKey)addConnectionPoint(worldPoint(e),e.shiftKey);
  else if(normal&&finished.moved){const hit=document.elementFromPoint(e.clientX,e.clientY);if(hit&&viewport.contains(hit)&&!hit.closest('[data-node],[data-edge]'))blankDrop={link:structuredClone(connection),point:{...worldPoint(e),free:e.shiftKey}};connection=null;}else if(!normal){connection=null;}
 }
 if(finished.kind==='endpoint'){
  const edge=state.edges.find(x=>x.id===finished.edgeId),port=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-port]');
  if(normal&&edge&&port){const from=finished.endpoint==='from'?port.dataset.port:edge.from,to=finished.endpoint==='to'?port.dataset.port:edge.to;if(compatible(from,to,edge.id,finished.endpoint==='from'?to:from)){edge.from=from;edge.to=to;adoptItem(from,to,finished.endpoint==='from'?to:from);render();}else notifyError(connectionError(from,to,finished.endpoint==='from'?to:from));}
 }
 if(!normal){
  if(finished.kind==='label'){const edge=state.edges.find(x=>x.id===finished.edgeId);if(edge){if(finished.original)edge.labelOffset=finished.original;else delete edge.labelOffset;}}
  if(finished.kind==='point'){const edge=state.edges.find(x=>x.id===finished.edgeId);if(edge)edge.points=finished.original;}
  if(finished.kind==='nodes'){for(const wire of finished.wires||[]){const edge=state.edges.find(edge=>edge.id===wire.id);if(edge)edge.points=wire.points.map(point=>({...point}));}}
  if(finished.kind==='nodes')for(const start of finished.positions){const n=state.nodes.find(n=>n.id===start.id);if(n){n.x=start.x;n.y=start.y;const el=graphNodeElement(n.id);el.style.left=n.x+'px';el.style.top=n.y+'px';}}
 }
 drag=null;$('#marquee').hidden=true;viewport.classList.remove('panning');
 if(viewport.hasPointerCapture(e.pointerId))viewport.releasePointerCapture(e.pointerId);
 if(finished.moved){suppressClick=true;setTimeout(()=>suppressClick=false,0);save();}
 if(finished.moved||finished.kind==='connect'||finished.kind==='endpoint')recalculate();
 updateMode();if(blankDrop)openLinkedNodeDialog(blankDrop.link,blankDrop.point);
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(event,finishDrag);
for(const event of ['pointerup','pointercancel'])window.addEventListener(event,finishDrag);
window.addEventListener('pointerup',()=>{if(suppressClick)setTimeout(()=>suppressClick=false,0);});
viewport.addEventListener('click',e=>{if(suppressClick){e.preventDefault();e.stopImmediatePropagation();}},true);
viewport.addEventListener('dragstart',e=>{if(!isEditable(e.target))e.preventDefault();});
viewport.addEventListener('dblclick',e=>{
 if(e.altKey||altDown)return;
 const groupButton=e.target.closest('[data-select-node-group]');if(groupButton){e.preventDefault();openContainerGroup(state.nodes.filter(n=>n.multiplierGroup?.id===groupButton.dataset.selectNodeGroup).map(n=>n.id));return;}

 if(e.target.closest('[data-inspector]')&&!e.target.closest('[data-node]')){e.preventDefault();return;}
 if(e.altKey||altDown)return;
 if(isEditable(e.target)||e.target.closest('button')||brush||connection||spaceDown)return;
 const note=state.nodes.find(n=>n.id===e.target.closest('[data-node]')?.dataset.node&&n.kind==='note');if(note){e.preventDefault();beginNoteEdit(note.id);return;}
 const container=state.nodes.find(n=>n.id===e.target.closest('[data-node]')?.dataset.node&&n.kind==='container');if(container&&!e.target.closest('.node-name')){e.preventDefault();enterContainer(container.id);return;}
 const nameArea=e.target.closest('[data-name-area]');if(nameArea){e.preventDefault();beginNameEdit(nameArea.querySelector('.node-name'));return;}
 const wire=e.target.closest('[data-edge]');
 if(wire){if(e.target.closest('[data-wire-label]')){const edge=state.edges.find(x=>x.id===wire.dataset.edge);delete edge.labelOffset;drawWires();save();return;}const point=e.target.closest('[data-point]');if(point){const edge=state.edges.find(x=>x.id===wire.dataset.edge);edge.points.splice(Number(point.dataset.point),1);drawWires();save();}return;}
 if(!e.target.closest('[data-node]')){e.preventDefault();createNode({...worldPoint(e),free:e.shiftKey});}
});
let contextCommands=[];
$('#context-menu').hidden=true;
function hideContextMenu(){$('#context-menu').hidden=true;}
function expandedNodeElement(n){if(n.collapsed){n.collapsed=false;render();save();}return nodeElement(n.id);}
function runContextCommand(index){const command=contextCommands[index];hideContextMenu();if(command)try{command.run();}catch(err){notifyError(err.message);}}
function editWireItem(id){
 const edge=state.edges.find(e=>e.id===id);if(!edge)return;const origin=portInfo(edge.from);if(origin?.node.fuelSource&&(origin.node.fuelSourceMode==='power'||!origin.node.fuelItem)){openFuelSourceEditor(origin.node.id);return;}const name=outputItemName(edge.from),key=FactoryLibrary.key(name);
 const source=[...librarySets()].reverse().find(s=>s.enabled&&s.data.items.some(item=>FactoryLibrary.key(item.name)===key));
 if(!source)return notifyError(uiText('Предмет отсутствует в подключённых библиотеках'));
 if(source.id!==state.activeLibraryId)chooseLibrary(source.id);openMetadata({kind:'item',name});
}
function contextGroup(label,node,wire){
 const match=labels=>labels.some(raw=>label===uiText(raw)||label.startsWith(uiText(raw)+'…'));
 if(wire)return match(['Удалить связь'])?2:match(['Вместимость линии','Радиус углов','Редактировать предмет'])?1:0;
 const groups=node?[
 ['Включить узел','Отключить узел','Включить выделенные','Отключить выделенные'],
 ['Открыть контейнер','Найти связанные порталы'],
 ['Подобрать машины','Перемещение предмета','Настроить доход','Переименовать','Изменить иконку','Изменить цвет','Изменить ID','Изменить операции','Редактировать надпись','Настройки надписи','Настройки рамки','Подсчёт с начала','Подсчёт с конца','Выбрать тип узла','Выбрать рецепт','Сохранить рецепт','Сохранить тип узла','Редактировать узел','Закрепить узел'],
 ['Свернуть','Развернуть','Свернуть выделенные','Развернуть выделенные'],
 ['Создать копию · Q'],
 ['Группа узлов','Объединить выделенные в контейнер','Распаковать'],
 ['Выделить группу узлов','Снять выделение'],
 ['Удалить узел','Удалить выделенные']
 ]:[['Создать узел'],['Источник','Источник топлива','Поглотитель','Поглотитель топлива','Пассивный доход'],['Распределитель','Коллектор','Портал'],['Счётчик','Предпросмотр'],['Рамка','Надпись','Обработка данных'],['В контейнер','Группа узлов'],['Снять выделение'],['Показать всю схему']];
 const index=groups.findIndex(match);return index<0?6:index;
}
function cancelConnectionDrag(){
 if(!connection&&!['connect','endpoint'].includes(drag?.kind))return false;const pointerId=drag?.pointerId;if(['connect','endpoint'].includes(drag?.kind))drag=null;connection=null;if(pointerId!==undefined&&viewport.hasPointerCapture(pointerId))viewport.releasePointerCapture(pointerId);hideContextMenu();drawWires();updateMode();return true;
}
window.addEventListener('contextmenu',e=>{if(cancelConnectionDrag()){e.preventDefault();e.stopImmediatePropagation();}},true);
function showContextMenu(e){
 if(cancelConnectionDrag()){e.preventDefault();return;}
 if(isEditable(e.target)&&!(e.target instanceof HTMLInputElement&&e.target.readOnly))return;e.preventDefault();if(drag)return;if(e.altKey||altDown){const h=e.target.closest('[data-point]'),w=e.target.closest('[data-edge]');if(h&&w){const edge=state.edges.find(x=>x.id===w.dataset.edge);edge?.points.splice(Number(h.dataset.point),1);drawWires();save();}return;}const p=worldPoint(e),commands=[],add=(label,run)=>commands.push({label,run}),node=state.nodes.find(n=>n.id===e.target.closest('[data-node]')?.dataset.node),wire=e.target.closest('[data-edge]');
 if(wire){const edge=state.edges.find(x=>x.id===wire.dataset.edge);if(!edge)return;selected.clear();selectedEdge=edge.id;updateSelection();const handle=e.target.closest('[data-point]'),radius=9/state.view.zoom,index=handle?Number(handle.dataset.point):(edge.points||[]).findIndex(point=>Math.hypot(point.x-p.x,point.y-p.y)<=radius);if(index>=0)add(uiText("Удалить точку"),()=>{edge.points.splice(index,1);drawWires();save();});else add(uiText("Добавить точку"),()=>{insertBend(edge,p);drawWires();save();});add(uiText('Редактировать предмет…'),()=>editWireItem(edge.id));add(uiText('Вместимость линии…'),()=>openWireCapacity(edge.id));add(uiText('Радиус углов…'),()=>{openWireCapacity(edge.id);$('#wire-corner-radius').focus();});add(uiText("Удалить связь"),()=>{selectedEdge=edge.id;deleteEdge();});
 }else if(node){
  if(!selected.has(node.id))selectNodes([node.id]);add(node.disabled?uiText("Включить узел"):uiText("Отключить узел"),()=>toggleNodeDisabled(node.id));
  const itemTitle=e.target.closest('[data-compact-name],.ingredient-title'),itemCard=e.target.closest('.ingredient,.compact-ingredient'),itemId=itemTitle?.dataset.compactName||itemCard?.querySelector('[data-port]')?.dataset.port,itemRow=[...node.inputs,...node.outputs].find(row=>row.id===itemId);if(itemRow)add(uiText('Иконка и цвет предмета'),()=>openCanvasItemAppearance(itemRow));
  if(node.kind==='frame')add(uiText('Настройки рамки'),()=>openFrameSettings(node.id));
  if(node.kind==='container'){add(uiText("Открыть контейнер"),()=>enterContainer(node.id));add(uiText("Распаковать"),()=>{selected=new Set(FactoryContainers.ungroup(state,node.id,uid));render();save();});}
  {add(uiText('Группа узлов…'),()=>openContainerGroup());if(node.multiplierGroup)add(uiText('Выделить группу узлов'),()=>selectNodes(state.nodes.filter(n=>n.multiplierGroup?.id===node.multiplierGroup.id).map(n=>n.id)));}
  if(node.kind==='script')add(uiText("Изменить операции…"),()=>openScriptEditor(node.id));
  if(node.kind==='portal'){add(uiText("Изменить ID"),()=>nodeElement(node.id)?.querySelector('.portal-channel')?.focus());add(uiText("Найти связанные порталы"),()=>showRelatedPortals(node.channel));}
  const port=e.target.closest('[data-port]');if(port)add(uiText('Перемещение предмета'),()=>openPortTransport(node.id,port.dataset.port));if(!node.kind)add(uiText('Подобрать машины'),()=>fitMachineCount(node.id,e.shiftKey));
  if(node.kind==='passive')add(uiText('Настроить доход'),()=>openPassive(node.id));
  if(node.kind==='note'){add(uiText("Редактировать надпись"),()=>beginNoteEdit(node.id));add(uiText("Настройки надписи"),()=>openNoteSettings(node.id));}
  if(nodeRecipeEditable(node)&&!['portal','source','sink','counter','note','frame','passive'].includes(node.kind))add(uiText("Переименовать"),()=>beginNameEdit(expandedNodeElement(node)?.querySelector('.node-name')));
  if(node.kind==='preview')add(uiText("Изменить цвет"),()=>expandedNodeElement(node)?.querySelector('.node-color')?.click());
  if(!['source','sink','portal','script','container','preview','splitter','collector','counter','note','passive'].includes(node.kind)){add(uiText("Изменить цвет"),()=>expandedNodeElement(node)?.querySelector('.node-color')?.click());add(node.calculationMode==='backward'?uiText("Подсчёт с начала"):uiText("Подсчёт с конца"),()=>{node.calculationMode=node.calculationMode==='backward'?'forward':'backward';render();save();});add(uiText('Выбрать тип узла…'),()=>openNodeType(node.id));if(compatibleRecipes(node).length)add(uiText("Выбрать рецепт…"),()=>{const select=expandedNodeElement(node)?.querySelector('.node-recipe-select');select?.focus();if(window.FactoryChoices)window.FactoryChoices.open(select);else try{select?.showPicker?.();}catch{}});if(nodeRecipeEditable(node))add(uiText("Сохранить рецепт…"),()=>openRecipeSave(node.id));add(nodeRecipeEditable(node)?uiText('Закрепить узел'):uiText('Редактировать узел'),()=>toggleNodeEditing(node.id));}
  if(!['source','sink','portal','script','splitter','collector','counter','note','passive','preview'].includes(node.kind))add(node.collapsed?uiText("Развернуть"):uiText("Свернуть"),()=>{node.collapsed=!node.collapsed;render();save();});
  add(uiText("Создать копию · Q"),()=>takeCopy(node));if(selected.size>1){add(uiText("Объединить выделенные в контейнер"),()=>$('#group-container').onclick());const fold=state.nodes.filter(n=>selected.has(n.id)&&!['source','sink','portal','script','splitter','collector','counter','note','passive','preview'].includes(n.kind));if(fold.length){add(uiText("Свернуть выделенные"),()=>{for(const n of fold)n.collapsed=true;render();save();});add(uiText("Развернуть выделенные"),()=>{for(const n of fold)n.collapsed=false;render();save();});}add(uiText("Отключить выделенные"),()=>{for(const n of state.nodes)if(selected.has(n.id))n.disabled=true;render();save();});add(uiText("Включить выделенные"),()=>{for(const n of state.nodes)if(selected.has(n.id))n.disabled=false;render();save();});add(uiText("Снять выделение"),()=>selectNodes([]));add(uiText("Удалить выделенные"),()=>deleteNodes(new Set(selected)));}else add(uiText("Удалить узел"),()=>deleteNodes(new Set([node.id])));
 }else{
  add(uiText("Создать узел"),()=>createNode(p));add(uiText("Пассивный доход"),createPassive);add(uiText("Источник"),()=>createUtility('source'));add(uiText('Источник топлива'),createFuelSource);add(uiText("Поглотитель"),()=>createUtility('sink'));add(uiText('Поглотитель топлива'),createFuelSink);add(uiText("Распределитель"),()=>createRouting('splitter'));add(uiText("Коллектор"),()=>createRouting('collector'));add(uiText("Счётчик"),()=>createRouting('counter'));add(uiText('Рамка'),()=>createVisualFrame());add(uiText("Надпись"),createNote);add(uiText("Обработка данных"),createScript);add(uiText("Предпросмотр"),createPreview);add(uiText("Портал"),()=>$('#add-portal').onclick());if(selected.size){add(uiText('Группа узлов…'),()=>openContainerGroup());add(uiText("В контейнер"),()=>$('#group-container').onclick());add(uiText("Снять выделение"),()=>selectNodes([]));}add(uiText("Показать всю схему"),fit);
 }
 for(const command of commands)command.group=contextGroup(command.label,!!node,!!wire);commands.sort((a,b)=>a.group-b.group);
 contextCommands=commands;const menu=$('#context-menu');menu.innerHTML=commands.map((c,i)=>`${i&&commands[i-1].group!==c.group?'<div class="context-divider" role="separator"></div>':''}<button role="menuitem" data-context-action="${i}">${esc(c.label)}</button>`).join('');menu.hidden=false;if(typeof FactoryUIIcons!=='undefined')FactoryUIIcons.decorate(menu);menu.style.left=Math.max(8,Math.min(e.clientX,window.innerWidth-(menu.offsetWidth||240)-8))+'px';menu.style.top=Math.max(8,Math.min(e.clientY,window.innerHeight-(menu.offsetHeight||200)-8))+'px';menu.querySelector('button')?.focus();
}
viewport.addEventListener('contextmenu',showContextMenu);
$('#context-menu').addEventListener('click',e=>{const button=e.target.closest('[data-context-action]');if(button)runContextCommand(Number(button.dataset.contextAction));});
$('#context-menu').addEventListener('keydown',e=>{if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;const buttons=[...$('#context-menu').querySelectorAll('[data-context-action]')];if(!buttons.length)return;e.preventDefault();let index=buttons.indexOf(document.activeElement);index=e.key==='Home'?0:e.key==='End'?buttons.length-1:(index+(e.key==='ArrowUp'?-1:1)+buttons.length)%buttons.length;buttons[index].focus();});
window.addEventListener('pointerdown',e=>{if(!e.target.closest('#context-menu'))hideContextMenu();});
viewport.addEventListener('pointerover',e=>{if(brush)return;const node=e.target.closest('[data-node]');hoveredId=node?.dataset.node||null;});
viewport.addEventListener('pointerleave',()=>{hoveredId=null;});
viewport.addEventListener('wheel',e=>{
 if(e.target.closest('.preview-content')&&!e.ctrlKey)return;
 e.preventDefault();if(drag){if(drag.kind==='rows'&&drag.scrollContainer){drag.scrollContainer.scrollTop+=e.deltaY;moveRowDrag(lastPointer);}return;}
 const r=viewport.getBoundingClientRect(),x=e.clientX-r.x,y=e.clientY-r.y,v=state.view,next=Math.max(.2,Math.min(2,v.zoom*Math.exp(-e.deltaY*.0015)));
 v.x=x-(x-v.x)*next/v.zoom;v.y=y-(y-v.y)*next/v.zoom;v.zoom=next;transform();drawWires();if(brush)updateBrush();save();
},{passive:false});
window.addEventListener('keydown',e=>{
 if(e.key==='Alt'&&!isEditable(e.target)){e.preventDefault();altDown=true;viewport.classList.add('points-only');drawWires();return;}
 if(altDown)return;
 if(!$('#context-menu').hidden){if(e.key==='Escape'){hideContextMenu();e.preventDefault();}return;}
 const dialogs=['pwa-guide-dialog','processing-manager-dialog','frame-dialog','balance-display-dialog','preview-data-dialog','fuel-source-dialog','variable-dialog','port-transport-dialog','transport-profile-dialog','consumers-dialog','passive-dialog','machine-type-dialog','recipe-machine-dialog','public-library-dialog','help','file-menu','connection-create-dialog','note-dialog','script-dialog','icon-dialog','metadata-dialog','resources-dialog','recipe-editor-dialog','canvas-dialog','node-type-dialog','recipe-save-dialog','portal-dialog','portal-related-dialog','library-panel'],openDialog=$('#icon-dialog').open?'icon-dialog':dialogs.find(id=>$('#'+id)?.open);
 if(e.key==='Escape'&&openDialog){if(['help','file-menu'].includes(openDialog))closeModalPanel(openDialog);else if(openDialog==='machine-type-dialog')closeMachineTypeEditor();else if(openDialog==='node-type-dialog')closeTypePicker();else $('#'+openDialog).close();e.preventDefault();return;}
 if(openDialog)return;
 if(e.key==='Escape'){
  if(!$('#confirm-dialog').open){if(drag)finishDrag({type:'pointercancel',pointerId:drag.pointerId,clientX:lastPointer.clientX,clientY:lastPointer.clientY});clearBrush();connection=null;selectedEdge=null;selectNodes([]);closeHelp();closeProjectMenu();closeLibraryWindow();document.activeElement?.blur();updateMode();e.preventDefault();}return;
 }
 if(isEditable(e.target)||$('#confirm-dialog').open)return;
 const key=e.code||('Key'+String(e.key||'').toUpperCase());
 if(e.ctrlKey||e.metaKey){
  if(key==='KeyZ'){e.preventDefault();if(drag)finishDrag({type:'pointercancel',pointerId:drag.pointerId,clientX:lastPointer.clientX,clientY:lastPointer.clientY});if(e.shiftKey)redoEditor();else undoEditor();return;}
  if(['KeyC','KeyX','KeyV'].includes(key)){e.preventDefault();if(key==='KeyV'){if(selectionClipboardFresh)pasteRegion();else window.FactoryFactorioImport?.pasteAnythingFromClipboard().then(imported=>{if(!imported)pasteRegion();});}else copyRegion(key==='KeyX');return;}
 }
 if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&['KeyW','KeyA','KeyS','KeyD'].includes(key)){e.preventDefault();startViewMovement(key);return;}
 if(e.code==='Space'){e.preventDefault();spaceDown=true;updateMode();return;}
 if(e.code==='KeyQ'&&!e.ctrlKey&&!e.metaKey&&!e.repeat&&!drag){
  const el=document.elementFromPoint(lastPointer.clientX,lastPointer.clientY)?.closest('[data-node]'),n=state.nodes.find(n=>n.id===(el?.dataset.node||hoveredId));if(n){e.preventDefault();takeCopy(n);}return;
 }
 if((e.key==='Delete'||e.key==='Backspace')&&!connection&&!brush){e.preventDefault();if(selectedEdge)deleteEdge();else if(selected.size)deleteNodes(selected);}
});
window.addEventListener('keyup',e=>{if(e.key==='Alt'){altDown=false;viewport.classList.remove('points-only');drawWires();}if(e.code==='Space'){spaceDown=false;updateMode();}});
window.addEventListener('blur',()=>{spaceDown=false;altDown=false;viewport.classList.remove('points-only');drawWires();if(drag)finishDrag({type:'pointercancel',pointerId:drag.pointerId,clientX:lastPointer.clientX,clientY:lastPointer.clientY});updateMode();});
window.addEventListener('resize',()=>{transform();drawWires();});
function fit(){
 if(!state.nodes.length){state.view={x:0,y:0,zoom:1};transform();save();return;}
 const r=viewport.getBoundingClientRect(),points=state.edges.flatMap(e=>e.points||[]),minX=Math.min(...state.nodes.map(n=>n.x),...points.map(p=>p.x)),minY=Math.min(...state.nodes.map(n=>n.y),...points.map(p=>p.y)),maxX=Math.max(...state.nodes.map(n=>n.x+FactoryModel.nodeLayout(n).width),...points.map(p=>p.x)),maxY=Math.max(...state.nodes.map(n=>n.y+FactoryModel.nodeLayout(n).height),...points.map(p=>p.y));
 const z=Math.max(.2,Math.min(1,(r.width-100)/(maxX-minX),(r.height-180)/(maxY-minY)));state.view={zoom:z,x:(r.width-(maxX-minX)*z)/2-minX*z,y:90+(r.height-180-(maxY-minY)*z)/2-minY*z};transform();drawWires();save();
}
$('#fit').onclick=fit;
$('#theme-toggle').onclick=()=>{state.theme=state.theme==='dark'?'light':'dark';applyTheme();save();};
$('#precision-select').value=String(numericPrecision);$('#precision-select').onchange=e=>{numericPrecision=Number(e.target.value);try{localStorage.setItem('potok-number-precision',String(numericPrecision));}catch{}render();renderLibrary();};
$('#unit-toggle').onclick=()=>{state.unit=state.unit==='s'?'m':'s';render();save();};
$('#clear-selection').onclick=()=>selectNodes([]);
$('#balance-toggle').onclick=toggleBalanceMode;
$('#balance').addEventListener('click',e=>{if(!e.target.closest('button'))toggleBalanceMode();});
$('#balance').addEventListener('keydown',e=>{if(e.target===$('#balance')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();toggleBalanceMode();}});
window.addEventListener('resize',renderBalance);
function closeModalPanel(id){const panel=$('#'+id);if(panel.open)panel.close();panel.hidden=true;$('#'+(id==='help'?'help-toggle':'menu-toggle')).setAttribute('aria-expanded','false');}
function closeHelp(){closeModalPanel('help');}
function closeProjectMenu(){closeModalPanel('file-menu');}
function openModalPanel(id){window.FactoryWorkspaceMenu?.close();const wasOpen=$('#'+id).open;closeHelp();closeProjectMenu();if(wasOpen)return;const panel=$('#'+id);if(id==='file-menu'){if(storageOK)rememberProject();renderRecentProjects();}panel.hidden=false;panel.showModal();$('#'+(id==='help'?'help-toggle':'menu-toggle')).setAttribute('aria-expanded','true');$('#main-menu').hidden=true;$('#tools-panel').hidden=false;$('#app-menu-toggle').setAttribute('aria-expanded','false');$('#tools-toggle').setAttribute('aria-expanded','false');}
$('#help-toggle').onclick=()=>openModalPanel('help');
$('#close-help').onclick=closeHelp;
$('#project-close').onclick=closeProjectMenu;
$('#menu-toggle').onclick=()=>openModalPanel('file-menu');
for(const id of ['help','file-menu']){const panel=$('#'+id);let outsideStart=false;const outside=e=>{const r=panel.getBoundingClientRect();return e.target===panel&&(e.clientX<r.left||e.clientX>(r.right??r.left+r.width)||e.clientY<r.top||e.clientY>(r.bottom??r.top+r.height));};panel.addEventListener('close',()=>{outsideStart=false;closeModalPanel(id);});panel.addEventListener('pointerdown',e=>{outsideStart=e.button===0&&outside(e);});panel.addEventListener('pointercancel',()=>{outsideStart=false;});panel.addEventListener('click',e=>{const dismiss=outsideStart&&outside(e);outsideStart=false;if(dismiss)closeModalPanel(id);});}
const RECENT_STORAGE='potok-recent-projects';
let recentProjects=[];try{const records=JSON.parse(localStorage.getItem(RECENT_STORAGE)||'[]');if(Array.isArray(records))recentProjects=records.filter(r=>r&&typeof r.id==='string'&&r.project&&Array.isArray(r.project.nodes)).slice(0,8);}catch{}
function persistCurrentProject(){
 if(window.FactoryOnboarding?.active)return;
 const contents=JSON.stringify(projectRoot());for(;;){try{localStorage.setItem(STORAGE,contents);return;}catch(error){if(!recentProjects.length)throw error;recentProjects.pop();localStorage.setItem(RECENT_STORAGE,JSON.stringify(recentProjects));}}
}
function rememberProject(){
 if(window.FactoryOnboarding?.active)return;
 const project=structuredClone(projectRoot());project.projectId??=uid();state.projectId=project.projectId;
 recentProjects=[{id:project.projectId,name:project.name,updatedAt:Date.now(),project},...recentProjects.filter(r=>r.id!==project.projectId)].slice(0,8);
 while(recentProjects.length){try{localStorage.setItem(RECENT_STORAGE,JSON.stringify(recentProjects));break;}catch{recentProjects.pop();}}
 if($('#file-menu').open)renderRecentProjects();
}
function renderRecentProjects(){
 $('#recent-projects').innerHTML=recentProjects.length?recentProjects.map(r=>'<button type="button" data-recent-project="'+esc(r.id)+'"'+(r.id===state.projectId?' aria-current="true"':'')+'><span>'+esc(r.name||'Untitled')+'</span>'+(r.id===state.projectId?'<small>'+uiText('Текущий')+'</small>':'')+'</button>').join(''):'<p class="metadata-note">'+uiText('Недавних проектов пока нет')+'</p>';
}
function switchRecentProject(id){
 if(id===state.projectId){closeProjectMenu();return;}const record=recentProjects.find(r=>r.id===id);if(!record)return;
 try{const project=structuredClone(record.project);loadProjectDocument(project);}catch(err){notifyError(err.message);}
}
$('#recent-projects').addEventListener('click',e=>{const button=e.target.closest('[data-recent-project]');if(button)switchRecentProject(button.dataset.recentProject);});

function projectDocument(){return {...projectRoot(),format:'potok-project'};}
function updateProjectTitle(){document.title=state.name+uiText(" — Поток");$('#project-name').value=state.name;}
function renameProject(){state.name=$('#project-name').value.trim().slice(0,120)||'Untitled';updateProjectTitle();save();}
$('#project-name').onchange=renameProject;
$('#project-name').onkeydown=e=>{if(e.key==='Enter'){renameProject();e.target.blur();e.preventDefault();}};
function projectFileName(){return (state.name.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/[. ]+$/g,'').slice(0,120)||'project')+'.json';}
async function saveProjectFile(){
 renameProject();const contents=JSON.stringify(projectDocument(),null,2),name=projectFileName();
 try{
  if(typeof window.showSaveFilePicker==='function'){
   const handle=await window.showSaveFilePicker({id:'potok-project',suggestedName:name,types:[{description:uiText("Проект Потока"),accept:{'application/json':['.json']}}]});
   const writable=await handle.createWritable();
   try{await writable.write(contents);await writable.close();}catch(err){try{await writable.abort();}catch{}throw err;}
   toast(uiText("Проект сохранён: ")+handle.name);
  }else{
   const blob=new Blob([contents],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
   toast(uiText("Проект передан браузеру. Для выбора папки включите запрос места сохранения в настройках загрузок."));
  }
  closeProjectMenu();
 }catch(err){if(err.name!=='AbortError')notifyError(uiText("Не удалось сохранить проект: ")+err.message);}
}
function loadProjectDocument(data){
 if(!data||data.format!==undefined&&data.format!=='potok-project')throw Error(uiText("Это не файл проекта"));
 const imported=validate(structuredClone(data));if(storageOK)save();resetProjectEditors();navigation=[];state=imported;calculationSignature=null;drag=null;spaceDown=false;connection=null;selected.clear();selectedEdge=null;hoveredId=null;clearBrush();closeLibraryWindow();closeProjectMenu();render();resetEditorSession();save();return state;
}
function resetProjectEditors(){
 plannedRateRows.clear();
 closeLibraryWindow();
 for(const id of ['pwa-guide-dialog','frame-dialog','balance-display-dialog','processing-manager-dialog'])$('#'+id)?.close();
 window.FactoryOnboarding?.finish();
 clearErrorNotices();lastCalculationErrors.clear();
 typePickerIntent=null;machineTypeDraft=null;machineTypeCreating=false;machineTypeCreateIntent=null;
 resetNewItemIcon(true);
 publicLibraryRun++;$('#public-library-dialog').close();
 selectedWirePoints.clear();
 $('#wire-capacity-dialog').close();wireCapacityId=null;
 $('#container-group-dialog').close();containerGroupTargets=[];
 closeHelp();closeProjectMenu();
 nodeInspector=null;machineTypeEditId=null;pendingRecipePlacement=null;
 recipeDraft=null;recipeEditId=null;recipeSaveNodeId=null;typeNodeId=null;resourceDraft=null;metadataState=null;iconTarget=null;scriptEditId=null;libraryTab='recipes';recipeTypeFilter='all';$('#library-search').value='';
 for(const id of ['preview-data-dialog','fuel-source-dialog','variable-dialog','port-transport-dialog','transport-profile-dialog','consumers-dialog','passive-dialog','machine-type-dialog','recipe-machine-dialog','connection-create-dialog','note-dialog','recipe-editor-dialog','recipe-save-dialog','node-type-dialog','metadata-dialog','resources-dialog','icon-dialog','script-dialog'])$('#'+id).close();
 $('#library-list').innerHTML='';
}
function newProject(name='Untitled'){
 name=String(name).trim();if(!name||name.length>120){const field=$('#new-project-name');field?.focus();field?.reportValidity?.();return false;}
 if(storageOK)save();
 const {theme,unit,canvas,balanceMode}=state;document.activeElement?.blur();resetProjectEditors();navigation=[];state={...example(),name,theme,unit,canvas,balanceMode};calculationSignature=null;drag=null;spaceDown=false;connection=null;selected.clear();selectedEdge=null;hoveredId=null;clearBrush();closeLibraryWindow();render();renderLibrary();resetEditorSession();save();$('#confirm-dialog').close();toast(uiText("Новый проект создан"));
}
$('#export').onclick=saveProjectFile;
$('#save-before-new').onclick=saveProjectFile;
$('#import').onclick=()=>$('#file-input').click();
$('#file-input').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{if(file.size>50e6)throw Error(uiText("Максимальный размер проекта — 50 МБ"));loadProjectDocument(JSON.parse(await file.text()));toast(uiText("Проект загружен"));}catch(err){notifyError(uiText("Не удалось загрузить: ")+err.message);}e.target.value='';
};
$('#new-project').onclick=()=>{closeProjectMenu();$('#new-project-name').value='';$('#confirm-dialog').showModal();$('#new-project-name').focus();};
$('#cancel-new').onclick=()=>$('#confirm-dialog').close();
$('#confirm-new').onclick=()=>newProject($('#new-project-name').value);
$('#new-project-name').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();newProject(e.target.value);}});
let machineTypeEditId=null,pendingRecipePlacement=null;
let libraryTab='recipes',recipeTypeFilter='all',typeNodeId=null,recipeSaveNodeId=null,recipeDraft=null,recipeEditId=null;
const editingNode=id=>state.nodes.find(n=>n.id===id)||(recipeDraft?.id===id?recipeDraft:null);
const isRecipeDraft=n=>n&&n===recipeDraft;
function recipeEditorRow(r,type){
 return uiText("<div class=\"recipe-edit-row\"><div class=\"ingredient-title\">{0}{1}<input list=\"item-suggestions\" data-edit-row=\"{2}\" data-edit-field=\"item\" value=\"{3}\" {4} maxlength=\"80\" required aria-label=\"Название предмета\">{5}</div><input data-edit-row=\"{6}\" data-edit-field=\"amount\" type=\"number\" value=\"{7}\" min=\"0.001\" max=\"1000000000\" step=\"any\" required aria-label=\"Количество за цикл\"><button type=\"button\" data-edit-metadata=\"{8}\" title=\"Теги, данные и действие\">{9}</button><button type=\"button\" data-edit-remove=\"{10}\" aria-label=\"Удалить строку\">×</button></div>", [itemStatusDot(r), itemIconSlot(r), esc(r.id), esc(r.item), type==='outputs'&&r.action==='modify'?'readonly':'', "", esc(r.id), r.amount, esc(r.id), type==='outputs'&&r.action==='modify'?uiText("Изменить"):'⋯', esc(r.id)]);
}
function renderRecipeEditor(){renderRecipeEditorContent();decorateUI();}
function renderRecipeEditorContent(){
 $('#recipe-editor-heading').textContent=recipeEditId?uiText("Редактирование рецепта"):uiText("Новый рецепт");$('#recipe-editor-apply-label').hidden=!recipeEditId;
 if(recipeDraft)$('#recipe-icon-edit').innerHTML=iconHTML(recipeDraft.recipeIcon)||uiText("Выбрать иконку");
 if(recipeDraft)$('#recipe-editor-color').value=recipeDraft.color||'#888888';
 if(!recipeDraft)return;const timeMode=recipeDraft.quantityMode==='time';$('#recipe-cycle-field').hidden=timeMode;$('#recipe-quantity-mode').dataset.quantityModeValue=timeMode?'time':'cycle';$('#recipe-quantity-mode').textContent=uiText(timeMode?'За время':'За цикл');$('#recipe-editor-name').value=recipeDraft.name;$('#recipe-editor-type').value=recipeDraft.recipeProcessTypes?recipeDraft.recipeProcessTypes.join(', '):recipeDraft.processType||'General';$('#recipe-editor-seconds').value=recipeDraft.seconds;
 $('#recipe-editor-rows').innerHTML=['inputs','outputs'].map(type=>uiText("<section class=\"recipe-edit-section\"><div><strong>{0}</strong><span>за один цикл</span></div>{1}<button type=\"button\" data-edit-add=\"{2}\">＋ Предмет</button></section>", [type==='inputs'?uiText("Входные предметы"):uiText("Выходные предметы"), recipeDraft[type].map(r=>compoundAmountHTML(r,quantityAmountHTML(recipeDraft,recipeEditorRow(r,type)))).join(''), type])).join('');
 if(timeMode)$('#recipe-editor-rows').innerHTML=$('#recipe-editor-rows').innerHTML.replaceAll(uiText('за один цикл'),uiText('шт')+'/'+unit());
 $('#recipe-editor-resources').textContent=uiText("¤ Глобальные ресурсы{0}", [recipeDraft.resources?.length?' ('+recipeDraft.resources.length+')':'']);
}
function openRecipeEditor(id){
 const recipe=state.library.recipes.find(r=>r.id===id);if(!recipe)return;recipeEditId=id;recipeDraft=FactoryLibrary.instantiate(recipe,uid);recipeDraft.name=recipe.name;delete recipeDraft.subtitle;renderRecipeEditor();$('#recipe-editor-apply').checked=true;$('#recipe-editor-dialog').showModal();
}
function commitRecipeEditor(apply=true){
 if(!recipeDraft)throw Error(uiText("Рецепт не выбран"));
 if(!recipeEditId){const recipe=FactoryLibrary.snapshot({...recipeDraft,typeId:undefined},uid());if(state.library.recipes.length>=500)throw Error(uiText("Максимум 500 рецептов"));state.library.recipes.push(recipe);activeLibrary().enabled=true;FactoryLibrary.ensureItems(state.library);libraryCatalogCache=[null,null];render();renderLibrary();save();return {recipe,library:state.library};}
 const root=projectRoot(),result=FactoryLibrary.editRecipe(state.library,recipeEditId,recipeDraft,root.nodes,root.edges,uid,apply,availableLibrary(true).typeAliases);
 root.nodes=result.nodes;root.edges=result.edges;root.library=result.library;let scene=root;for(const frame of navigation){frame.state.nodes=scene.nodes;frame.state.edges=scene.edges;frame.state.library=result.library;scene=scene.nodes.find(n=>n.id===frame.id).content;}state.nodes=scene.nodes;state.edges=scene.edges;state.library=result.library;connection=null;cleanupEdges();render();renderLibrary();save();return result;
}
$('#recipe-quantity-mode').onclick=()=>{if(recipeDraft){recipeDraft.quantityMode=recipeDraft.quantityMode==='time'?'cycle':'time';renderRecipeEditor();}};
$('#recipe-editor-close').onclick=()=>$('#recipe-editor-dialog').close();$('#recipe-editor-cancel').onclick=()=>$('#recipe-editor-dialog').close();
$('#recipe-icon-edit').onclick=()=>{if(recipeDraft)openIconEditor({kind:'draft'});};
$('#recipe-editor-dialog').addEventListener('close',()=>{recipeDraft=null;recipeEditId=null;});
$('#recipe-editor-form').addEventListener('input',e=>{
 if(!recipeDraft)return;const t=e.target;
 if(t.id==='recipe-editor-name')recipeDraft.name=t.value;
 if(t.id==='recipe-editor-seconds')recipeDraft.seconds=Number(t.value);
 if(t.id==='recipe-editor-color')recipeDraft.color=t.value;
 if(t.dataset.editRow){const row=[...recipeDraft.inputs,...recipeDraft.outputs].find(r=>r.id===t.dataset.editRow);if(row){row[t.dataset.editField]=t.dataset.editField==='amount'?Number(t.value)*quantityInputFactor(recipeDraft):t.value;if(t.dataset.editField==='item'){row.followSource=false;updateRowIcons(recipeDraft);}}}
});
const parseRecipeTypes=value=>FactoryLibrary.processingTypes(value.split(/[,;\n]/).map(name=>name.trim()).filter(Boolean));
function setDraftRecipeTypes(value){const types=parseRecipeTypes(value);recipeDraft.recipeProcessTypes=types;recipeDraft.processType=types[0]||'';}
$('#recipe-editor-type').onchange=e=>{if(recipeDraft)try{setDraftRecipeTypes(e.target.value);}catch(error){notifyError(error.message);}};
$('#recipe-editor-rows').addEventListener('click',e=>{
 const add=e.target.closest('[data-edit-add]'),remove=e.target.closest('[data-edit-remove]'),meta=e.target.closest('[data-edit-metadata]');if(!recipeDraft)return;
 if(add){if(recipeDraft.inputs.length+recipeDraft.outputs.length>=100)return notifyError(uiText("Максимум 100 предметов"));const row=item('');recipeDraft[add.dataset.editAdd].push(row);renderRecipeEditor();const input=$('#recipe-editor-rows').querySelector('[data-edit-row="'+CSS.escape(row.id)+'"][data-edit-field="item"]');if(input){input.dataset.suggestionList='item-suggestions';if(window.FactoryChoices)input.removeAttribute('list');input.focus();}}
 if(remove)removeRow(recipeDraft,remove.dataset.editRemove);
 if(meta)openMetadata({kind:'row',nodeId:recipeDraft.id,rowId:meta.dataset.editMetadata});
});
$('#recipe-editor-resources').onclick=()=>{if(recipeDraft)openResources(recipeDraft.id);};
$('#library-list').addEventListener('click',e=>{const button=e.target.closest('[data-edit-recipe]');if(button)openRecipeEditor(button.dataset.editRecipe);});
$('#recipe-editor-form').onsubmit=e=>{e.preventDefault();try{recipeDraft.name=$('#recipe-editor-name').value.trim();setDraftRecipeTypes($('#recipe-editor-type').value);recipeDraft.seconds=Number($('#recipe-editor-seconds').value);commitRecipeEditor($('#recipe-editor-apply').checked);$('#recipe-editor-dialog').close();toast(uiText("Рецепт обновлён"));}catch(err){notifyError(uiText("Не удалось сохранить: ")+err.message);}};
function openNewRecipe(){recipeEditId=null;recipeDraft={id:uid(),typeId:null,name:'',processType:'General',seconds:1,machines:1,efficiency:100,x:0,y:0,color:'#888888',inputs:[],outputs:[],resources:[]};renderRecipeEditor();$('#recipe-editor-dialog').showModal();}
$('#library-recipe-new').onclick=openNewRecipe;

function renderMachineTypeIcon(){$('#machine-type-icon').innerHTML=iconHTML(machineTypeDraft?.icon)||uiText('Выбрать иконку');}
function renderMachineSubtypes(){
 $('#machine-subtypes-list').innerHTML=(machineTypeDraft?.subtypes||[]).map(variant=>'<div class="machine-subtype-row"><button type="button" data-subtype-icon="'+esc(variant.id)+'" title="'+esc(uiText('Иконка подтипа'))+'">'+(iconHTML(variant.icon)||(typeof FactoryUIIcons!=='undefined'?FactoryUIIcons.html('imageEdit'):'◇'))+'</button><label><span>'+uiText('Название подтипа')+'</span><input data-subtype-id="'+esc(variant.id)+'" data-subtype-field="name" value="'+esc(variant.name)+'" maxlength="80" required></label><label><span>'+uiText('Эффективность')+efficiencyUnitToggle(variant.efficiencyUnit,'data-subtype-efficiency-unit="'+esc(variant.id)+'"')+'</span><input type="number" data-subtype-id="'+esc(variant.id)+'" data-subtype-field="baseEfficiency" value="'+variant.baseEfficiency/efficiencyInputFactor(variant)+'" min="0" max="'+10000/efficiencyInputFactor(variant)+'" step="any" required></label><button type="button" data-subtype-consumers="'+esc(variant.id)+'" title="'+esc(uiText('Потребление'))+'">'+uiText('Потребление')+'</button><button type="button" data-subtype-remove="'+esc(variant.id)+'" aria-label="'+esc(uiText('Удалить подтип'))+'">×</button></div>').join('');
}
function fillMachineTypeEditor(){updateItemSuggestions();const settings=FactoryLibrary.machineSettings(machineTypeDraft);$('#machine-type-name').value=machineTypeDraft.name;$('#machine-type-efficiency').value=settings.baseEfficiency/efficiencyInputFactor(machineTypeDraft);$('#machine-type-efficiency').max=10000/efficiencyInputFactor(machineTypeDraft);$('#machine-type-efficiency-unit').value=machineTypeDraft.efficiencyUnit||'percent';$('#machine-type-efficiency-unit').textContent=machineTypeDraft.efficiencyUnit==='factor'?'#':'%';$('#machine-type-all').checked=settings.acceptAllRecipes;$('#machine-type-abstract').checked=!!machineTypeDraft.abstract;$('#machine-type-processes').value=settings.processTypes.join(', ');$('#machine-process-field').hidden=settings.acceptAllRecipes;$('#machine-type-save').textContent=uiText(machineTypeCreating?'Создать':'Сохранить настройки');renderMachineTypeIcon();renderMachineSubtypes();$('#machine-type-dialog').showModal();}
function openMachineType(id){const type=state.library.nodeTypes.find(t=>t.id===id);if(!type)return;machineTypeEditId=id;machineTypeCreating=false;machineTypeCreateIntent=null;machineTypeDraft=structuredClone(type);machineTypeDraft.subtypes??=[];fillMachineTypeEditor();}
function openNewMachineType(intent=null){machineTypeEditId=null;machineTypeCreating=true;machineTypeCreateIntent=intent;const recipe=intent?.recipeId?availableLibrary().recipes.find(r=>r.id===intent.recipeId):null;machineTypeDraft={name:'',baseEfficiency:100,abstract:false,acceptAllRecipes:!recipe,processTypes:recipe?FactoryLibrary.recipeTypes(recipe):[],subtypes:[]};const node=intent?.mode==='draft-type'?state.nodes.find(n=>n.id===intent.nodeId):null;if(node){machineTypeDraft.name=node.name;machineTypeDraft.icon=libraryType(node.typeId)?.icon||node.icon;machineTypeDraft.baseEfficiency=node.baseEfficiency??100;machineTypeDraft.consumers=structuredClone(node.consumers||[]);machineTypeDraft.color=node.color;machineTypeDraft.acceptAllRecipes=node.acceptAllRecipes??true;machineTypeDraft.processTypes=node.processTypes||[];}fillMachineTypeEditor();$('#machine-type-name').focus();}
function closeMachineTypeEditor(){const intent=machineTypeCreating?machineTypeCreateIntent:null;machineTypeCreateIntent=null;machineTypeDraft=null;machineTypeCreating=false;$('#machine-type-dialog').close();if(intent&&intent.mode!=='draft-type')openTypePicker(intent);}
$('#machine-type-efficiency-unit').onchange=e=>{if(!machineTypeDraft)return;const field=$('#machine-type-efficiency'),percent=Number(field.value)*efficiencyInputFactor(machineTypeDraft);machineTypeDraft.efficiencyUnit=e.target.value;field.value=percent/efficiencyInputFactor(machineTypeDraft);field.max=10000/efficiencyInputFactor(machineTypeDraft);};
$('#machine-type-name').oninput=e=>{if(machineTypeDraft)machineTypeDraft.name=e.target.value;};
$('#machine-type-icon').onclick=()=>openIconEditor({kind:'type-draft'});
$('#machine-type-all').onchange=e=>{$('#machine-process-field').hidden=e.target.checked;};
$('#machine-type-close').onclick=closeMachineTypeEditor;
$('#machine-subtype-add').onclick=()=>{if(!machineTypeDraft)return;machineTypeDraft.subtypes??=[];if(machineTypeDraft.subtypes.length>=100)return notifyError(uiText('Максимум 100 подтипов'));machineTypeDraft.subtypes.push({id:uid(),name:'',efficiencyUnit:machineTypeDraft.efficiencyUnit||'percent',baseEfficiency:Number.isFinite(Number($('#machine-type-efficiency').value))?Number($('#machine-type-efficiency').value)*efficiencyInputFactor(machineTypeDraft):100});renderMachineSubtypes();};
$('#machine-subtypes-list').addEventListener('change',e=>{const id=e.target.dataset.subtypeEfficiencyUnit,variant=machineTypeDraft?.subtypes?.find(s=>s.id===id);if(variant){variant.efficiencyUnit=e.target.value;renderMachineSubtypes();}});
$('#machine-subtypes-list').addEventListener('input',e=>{const variant=machineTypeDraft?.subtypes?.find(s=>s.id===e.target.dataset.subtypeId),field=e.target.dataset.subtypeField;if(variant&&['name','baseEfficiency'].includes(field))variant[field]=field==='baseEfficiency'?Number(e.target.value)*efficiencyInputFactor(variant):e.target.value;});
$('#machine-subtypes-list').addEventListener('click',e=>{const consumer=e.target.closest('[data-subtype-consumers]');if(consumer){openConsumers(consumer.dataset.subtypeConsumers);return;}const icon=e.target.closest('[data-subtype-icon]');if(icon){openIconEditor({kind:'subtype-draft',id:icon.dataset.subtypeIcon});return;}const remove=e.target.closest('[data-subtype-remove]');if(remove&&machineTypeDraft){machineTypeDraft.subtypes=machineTypeDraft.subtypes.filter(s=>s.id!==remove.dataset.subtypeRemove);renderMachineSubtypes();}});
$('#machine-type-form').onsubmit=e=>{e.preventDefault();try{
 if(!machineTypeDraft)return;const name=$('#machine-type-name').value.trim();if(!name||name.length>80)throw Error(uiText('Введите название типа до 80 символов'));if(!String($('#machine-type-efficiency').value).trim())throw Error(uiText('Введите корректное значение'));const settings=FactoryLibrary.machineSettings({name,consumers:machineTypeDraft.consumers||[],baseEfficiency:Number($('#machine-type-efficiency').value)*efficiencyInputFactor(machineTypeDraft),acceptAllRecipes:$('#machine-type-all').checked,processTypes:parseRecipeTypes($('#machine-type-processes').value)}),subtypes=FactoryLibrary.normalizeSubtypes({...machineTypeDraft,...settings}),icon=FactoryIcons.normalize(machineTypeDraft.icon),intent=machineTypeCreating?machineTypeCreateIntent:null;
 if(machineTypeCreating&&state.library.nodeTypes.some(t=>FactoryLibrary.key(t.name)===FactoryLibrary.key(name)))throw Error(uiText('Тип узла с таким названием уже существует'));
 const recipe=intent?.recipeId?availableLibrary().recipes.find(r=>r.id===intent.recipeId):null;if(recipe&&!FactoryLibrary.canProcess({id:'new-type',...settings},recipe))throw Error(uiText('Узел не поддерживает тип обработки этого рецепта'));
 const type=machineTypeCreating?createType(name):state.library.nodeTypes.find(t=>t.id===machineTypeEditId);if(!type)throw Error(uiText('Тип узла не найден'));if(!machineTypeCreating)FactoryLibrary.renameType(state.library,projectNodes(),type.id,name);if(type.formulas)delete type.formulas.baseEfficiency;FactoryFormulas.preserve(machineTypeDraft,settings);Object.assign(type,settings,{efficiencyUnit:machineTypeDraft.efficiencyUnit||'percent',subtypes,abstract:$('#machine-type-abstract').checked});if(icon)type.icon=icon;else delete type.icon;if(machineTypeDraft.color){type.color=machineTypeDraft.color;for(const n of FactoryContainers.allNodes(projectNodes()))if(canonicalTypeId(n.typeId)===canonicalTypeId(type.id))n.color=type.color;}if(intent)activeLibrary().enabled=true;
 libraryCatalogCache=[null,null];calculationSignature=null;machineTypeDraft=null;machineTypeCreating=false;machineTypeCreateIntent=null;$('#machine-type-dialog').close();render();renderLibrary();save();if(intent?.mode==='draft-type'){const n=state.nodes.find(n=>n.id===intent.nodeId);if(n){if(type.abstract){openTypePicker({mode:'change',nodeId:n.id});chooseNodeType(canonicalTypeId(type.id));}else{assignType(n,type.id);n.editable=true;render();save();}}}else if(intent){openTypePicker(intent);chooseNodeType(canonicalTypeId(type.id));}
 }catch(error){notifyError(error.message);}};
function placeLibraryRecipe(recipe,typeId){const n=FactoryLibrary.instantiate(recipe,uid,availableLibrary(),typeId);takeNewMachine(n);brush.recipeId=recipe.id;closeLibraryWindow();}
function takeLibraryRecipe(id){const original=state.library.recipes.find(r=>r.id===id),recipe=original&&recipeForCurrentCatalog(original);if(!recipe)return notifyError(uiText('Включите библиотеку, чтобы использовать рецепт'));openTypePicker({mode:'recipe',recipeId:recipe.id});}
$('#recipe-machine-close').onclick=()=>$('#recipe-machine-dialog').close();
$('#recipe-machine-form').onsubmit=e=>{e.preventDefault();try{const recipe=availableLibrary().recipes.find(recipe=>recipe.id===pendingRecipePlacement);if(!recipe)throw Error(uiText("Рецепт больше недоступен"));placeLibraryRecipe(recipe,$('#recipe-machine-select').value);$('#recipe-machine-dialog').close();}catch(err){notifyError(err.message);}};
function createType(name){name=name.trim();if(!name||name.length>80)throw Error(uiText("Введите название типа до 80 символов"));let type=state.library.nodeTypes.find(t=>FactoryLibrary.key(t.name)===FactoryLibrary.key(name));if(!type){if(state.library.nodeTypes.length>=500)throw Error(uiText("Максимум 500 типов узлов"));type={id:uid(),name,baseEfficiency:100,acceptAllRecipes:true,processTypes:[]};state.library.nodeTypes.push(type);}libraryCatalogCache=[null,null];return type;}
function fillTypeSelect(element,value){const types=element.id==='recipe-editor-type'?state.library.nodeTypes:availableLibrary().nodeTypes;element.innerHTML=types.map(t=>`<option value="${esc(t.id)}" ${optionIcon(t.icon)}>${esc(t.name)}</option>`).join('');element.value=(element.id==='recipe-editor-type'?value:canonicalTypeId(value))||types[0]?.id||'';}
function assignType(n,id,subtypeId){
 const type=libraryType(id);if(!type)throw Error(uiText('Тип узла не найден'));const variant=FactoryLibrary.subtype(type,subtypeId);if(subtypeId&&!variant)throw Error(uiText('Подтип не найден'));if(type.abstract&&!variant)throw Error(uiText('Для этого типа необходимо выбрать подтип'));n.name=FactoryLibrary.machineName(type,variant?.id);n.typeId=id;if(variant){n.subtypeId=variant.id;n.subtypeName=variant.name;}else{delete n.subtypeId;delete n.subtypeName;}if(type.color)n.color=type.color;Object.assign(n,FactoryLibrary.machineSettings(type,variant?.id));
 const recipe=availableLibrary().recipes.find(recipe=>recipe.id===n.recipeId);if(recipe&&!FactoryLibrary.canProcess(n,recipe)){delete n.recipeId;delete n.recipeName;delete n.recipeIcon;delete n.processType;delete n.recipeProcessTypes;}rememberNodeType(type);
}

function rememberNodeType(type){if(!type)return;recentTypeNames=[type.name,...recentTypeNames.filter(name=>FactoryLibrary.key(name)!==FactoryLibrary.key(type.name))].slice(0,5);try{if(!window.FactoryOnboarding?.active)localStorage.setItem('potok-recent-node-types',JSON.stringify(recentTypeNames));}catch{}}
function machineFromType(type,subtypeId){const variant=FactoryLibrary.subtype(type,subtypeId);if(subtypeId&&!variant)throw Error(uiText('Подтип не найден'));if(type.abstract&&!variant)throw Error(uiText('Для этого типа необходимо выбрать подтип'));return {id:uid(),calculationMode:'backward',typeId:type.sourceTypeId||type.id,name:FactoryLibrary.machineName(type,subtypeId),...(variant?{subtypeId:variant.id,subtypeName:variant.name}:{}),...(type.color?{color:type.color}:{}),...FactoryLibrary.machineSettings(type,subtypeId),seconds:1,machines:1,efficiency:100,x:0,y:0,collapsed:false,inputs:[],outputs:[]};}
function pickerTypes(){const recipe=typePickerIntent?.recipeId?availableLibrary().recipes.find(r=>r.id===typePickerIntent.recipeId):null,rank=name=>{const index=recentTypeNames.findIndex(n=>FactoryLibrary.key(n)===FactoryLibrary.key(name));return index<0?1000:index;};return availableLibrary().nodeTypes.filter(type=>!recipe||FactoryLibrary.canProcess(type,recipe)).sort((a,b)=>rank(a.name)-rank(b.name)||a.name.localeCompare(b.name,globalThis.FactoryI18n?.language||'en'));}
function pickerTypeValue(typeId,subtypeId){return JSON.stringify([canonicalTypeId(typeId),subtypeId||null]);}
function pickerRecipes(intent,type){return availableLibrary().recipes.filter(r=>(!type||FactoryLibrary.canProcess(type,r))&&(!intent.link||r[intent.link.side].some(row=>FactoryLibrary.key(row.item)===FactoryLibrary.key(intent.link.name))));}
function renderTypePicker(){
 const intent=typePickerIntent;if(!intent)return;const change=intent.mode==='change',n=change?state.nodes.find(n=>n.id===intent.nodeId):null;
 const types=pickerTypes(),type=intent.chosenTypeId?libraryType(intent.chosenTypeId):null;
 const options=[];
 for(const t of types){
  if(!t.abstract)options.push({type:t,variant:null,label:t.name,icon:t.icon});
  for(const variant of t.subtypes||[])options.push({type:t,variant,label:t.name+' · '+variant.name,icon:variant.icon||t.icon});
 }
 $('#node-type-picker-title').textContent=uiText(change?'Тип узла':'Новый узел');
 const typeSelect=$('#node-picker-type');
 typeSelect.innerHTML='<option value="">'+esc(uiText(change?'Выберите тип узла':'Новый тип узла'))+'</option>'+options.map(o=>'<option value="'+esc(pickerTypeValue(o.type.id,o.variant?.id))+'" '+optionIcon(o.icon)+'>'+esc(o.label)+'</option>').join('');
 typeSelect.value=type?pickerTypeValue(type.id,intent.chosenSubtypeId):'';
 const recipes=pickerRecipes(intent,type);if(intent.chosenRecipeId&&!recipes.some(r=>r.id===intent.chosenRecipeId))intent.chosenRecipeId=null;
 const recipeSelect=$('#node-picker-recipe');
 recipeSelect.innerHTML='<option value="">'+esc(uiText('Новый рецепт'))+'</option>'+recipes.map(r=>'<option value="'+esc(r.id)+'" '+optionIcon(r.icon)+'>'+esc(r.name)+'</option>').join('');
 recipeSelect.value=intent.chosenRecipeId||'';recipeSelect.disabled=change;$('#node-picker-recipe-field').hidden=change;
 $('#node-picker-hint').textContent=uiText(change?'Выбор типа сохраняет ингредиенты и цикл. Рецепт выбирать не нужно.':'Можно выбрать готовые тип и рецепт или оставить новый вариант и продолжить редактирование на канвасе.');
 const submit=$('#node-picker-confirm'),label=uiText(change?'Применить тип':'Новый узел');submit.textContent=label;submit.disabled=change&&!type;
 $('#node-picker-save-type').hidden=!change||!n||!nodeRecipeEditable(n);$('#node-picker-edit-type').hidden=!change||!n||!nodeRecipeEditable(n)||!type;
 $('#node-picker-paste').hidden=intent.mode!=='canvas';
 if(typeof FactoryUIIcons!=='undefined')FactoryUIIcons.decorate($('#node-type-dialog'));
}
function openTypePicker(intent){
 typePickerIntent={...intent,projectId:state.projectId,chosenTypeId:null,chosenSubtypeId:null,chosenRecipeId:intent.recipeId||null};
 if(intent.mode==='change'){const n=state.nodes.find(n=>n.id===intent.nodeId);if(n){typePickerIntent.chosenTypeId=canonicalTypeId(n.typeId);typePickerIntent.chosenSubtypeId=n.subtypeId||null;}}
 renderTypePicker();if(!$('#node-type-dialog').open)$('#node-type-dialog').showModal();$('#node-picker-type').focus();
}
function closeTypePicker(){window.FactoryChoices?.close();typePickerIntent=null;$('#node-type-dialog').close();}
function openNodeType(id){const n=state.nodes.find(n=>n.id===id);if(n&&!n.kind)openTypePicker({mode:'change',nodeId:id});}
function chooseNodeType(id,subtypeId){
 const intent=typePickerIntent,type=libraryType(id);if(!intent||!type||intent.projectId!==state.projectId)return;
 let variant=subtypeId?FactoryLibrary.subtype(type,subtypeId):null;
 if(subtypeId&&!variant)return notifyError(uiText('Подтип не найден'));
 if(type.abstract&&!variant)variant=type.subtypes?.[0]||null;
 if(type.abstract&&!variant)return notifyError(uiText('Для этого типа необходимо выбрать подтип'));
 intent.chosenTypeId=type.id;intent.chosenSubtypeId=variant?.id||null;renderTypePicker();
}
function chooseCreationRecipe(id){const intent=typePickerIntent;if(!intent||intent.mode==='change')return;const type=intent.chosenTypeId?libraryType(intent.chosenTypeId):null;if(id&&!pickerRecipes(intent,type).some(r=>r.id===id))return;intent.chosenRecipeId=id||null;renderTypePicker();}
function confirmTypePicker(){
 const intent=typePickerIntent;if(!intent||intent.projectId!==state.projectId)return;
 try{
  const type=intent.chosenTypeId?libraryType(intent.chosenTypeId):null,variant=intent.chosenSubtypeId?FactoryLibrary.subtype(type,intent.chosenSubtypeId):null;
  if(intent.chosenTypeId&&!type)throw Error(uiText('Тип узла не найден'));
  if(type?.abstract&&!variant)throw Error(uiText('Для этого типа необходимо выбрать подтип'));
  if(intent.mode==='change'){
   const n=state.nodes.find(n=>n.id===intent.nodeId);if(!n||!type)return;
   const editable=nodeRecipeEditable(n);assignType(n,type.sourceTypeId||type.id,variant?.id);
   n.editable=editable||!n.recipeId;closeTypePicker();render();save();return;
  }
  const recipe=intent.chosenRecipeId?pickerRecipes(intent,type).find(r=>r.id===intent.chosenRecipeId):null;
  if(intent.chosenRecipeId&&!recipe)throw Error(uiText('Рецепт больше недоступен'));
  if(!type){createDraftNode({...intent,recipeId:recipe?.id});return;}
  if(intent.mode==='linked'){
   pendingLink=structuredClone(intent.link);if(createLinkedNode(recipe?.id||null,null,type.id,variant?.id)){rememberNodeType(type);closeTypePicker();}return;
  }
  if(state.nodes.length>=500)throw Error(uiText('Максимум 500 узлов'));
  const n=recipe?FactoryLibrary.instantiate(recipe,uid,availableLibrary(),type.id,variant?.id):machineFromType(type,variant?.id);n.editable=!recipe;
  if(intent.mode==='recipe'||intent.mode==='type-brush'){closeTypePicker();takeNewMachine(n);closeLibraryWindow();return;}
  const point=intent.point||worldPoint(lastPointer);Object.assign(n,point.free?{x:point.x,y:point.y}:snapPoint(point));
  state.nodes.push(n);selected=new Set([n.id]);selectedEdge=null;nodeInspector=null;rememberNodeType(type);closeTypePicker();render();save();
 }catch(error){notifyError(error.message);}
}
$('#node-type-close').onclick=closeTypePicker;
$('#node-picker-type').onchange=e=>{
 const intent=typePickerIntent;if(!intent)return;window.FactoryChoices?.close();
 if(!e.target.value){intent.chosenTypeId=null;intent.chosenSubtypeId=null;renderTypePicker();return;}
 try{const [id,variant]=JSON.parse(e.target.value);chooseNodeType(id,variant);}catch(error){notifyError(error.message);}
};
$('#node-picker-recipe').onchange=e=>chooseCreationRecipe(e.target.value);
$('#node-picker-form').onsubmit=e=>{e.preventDefault();confirmTypePicker();};
$('#node-picker-paste').onclick=async()=>{
 const intent=typePickerIntent;if(!intent||intent.mode!=='canvas')return;
 const imported=await window.FactoryFactorioImport?.pasteFromClipboard(intent.point);
 if(imported&&typePickerIntent===intent)closeTypePicker();
};
$('#node-picker-edit-type').onclick=()=>{
 const intent=typePickerIntent;if(!intent||intent.mode!=='change')return;const type=libraryType(intent.chosenTypeId);if(!type)return;
 const source=[...librarySets()].reverse().find(s=>s.data.nodeTypes.some(t=>t.id===(type.sourceTypeId||type.id)));if(!source)return;
 closeTypePicker();if(source.id!==state.activeLibraryId)chooseLibrary(source.id);openMachineType(type.sourceTypeId||type.id);
};
$('#node-picker-save-type').onclick=()=>{const intent=typePickerIntent,n=intent?.mode==='change'?state.nodes.find(n=>n.id===intent.nodeId):null;if(!n||!nodeRecipeEditable(n))return;closeTypePicker();openNewMachineType({mode:'draft-type',nodeId:n.id,recipeId:n.recipeId});};
function defaultRecipeName(n){return FactoryModel.visualRows(n,'outputs')[0]?.item?.trim()||n.recipeName||n.name;}
function openRecipeSave(id){
 const n=state.nodes.find(n=>n.id===id);if(!n||n.kind||!nodeRecipeEditable(n))return;recipeSaveNodeId=id;$('#recipe-save-name').value=defaultRecipeName(n);$('#recipe-save-type').value=n.recipeProcessTypes?.join(', ')||n.processType||libraryType(n.typeId)?.processTypes?.[0]||'General';
 $('#recipe-save-update').hidden=!state.library.recipes.some(r=>r.id===n.recipeId);$('#recipe-save-dialog').showModal();
}
$('#recipe-save-close').onclick=()=>$('#recipe-save-dialog').close();
$('#recipe-save-form').onsubmit=e=>{e.preventDefault();try{
 const n=state.nodes.find(n=>n.id===recipeSaveNodeId),name=$('#recipe-save-name').value.trim(),processTypes=parseRecipeTypes($('#recipe-save-type').value),asNew=e.submitter?.value!=='update';if(!n||!name||!processTypes.length)throw Error(uiText('Введите название рецепта и тип обработки'));
 FactoryLibrary.snapshot({...n,name,recipeProcessTypes:processTypes,processType:processTypes[0],typeId:undefined},'validate');if((asNew||!state.library.recipes.some(recipe=>recipe.id===n.recipeId))&&state.library.recipes.length>=500)throw Error(uiText('Максимум 500 рецептов'));
 saveRecipe(n,{name,processTypes,asNew});$('#recipe-save-dialog').close();
 }catch(err){notifyError(err.message);}};

function switchRecipe(id,recipeId){
 libraryCatalogCache=[null,null];
 const n=state.nodes.find(n=>n.id===id),r=availableLibrary().recipes.find(r=>r.id===recipeId);if(!n||!r||!FactoryLibrary.canProcess(n,r))return;
 try{const oldPorts=new Set([...n.inputs,...n.outputs].map(row=>row.id)),mapping=FactoryLibrary.applyRecipe(n,r,uid);state.edges=state.edges.flatMap(edge=>{if((oldPorts.has(edge.from)&&!mapping.has(edge.from))||(oldPorts.has(edge.to)&&!mapping.has(edge.to)))return [];return [{...edge,from:mapping.get(edge.from)||edge.from,to:mapping.get(edge.to)||edge.to}];});connection=null;cleanupEdges();render();save();toast(uiText("Рецепт выбран: ")+r.name);}catch(err){notifyError(err.message);render();}
}
$('#nodes').addEventListener('change',e=>{const target=e.target.closest('[data-node-recipe]');if(target&&target.value)switchRecipe(target.dataset.nodeRecipe,target.value);});
function takeType(id){const type=availableLibrary().nodeTypes.find(t=>t.id===canonicalTypeId(id));if(!type)return;openTypePicker({mode:'type-brush'});chooseNodeType(type.id);closeLibraryWindow();}

$('#add-preview').onclick=createPreview;
$('#type-create').onsubmit=e=>{e.preventDefault();openNewMachineType();};
$('#library-recipe-type').onchange=e=>{recipeTypeFilter=e.target.value;renderLibrary();};
$('#library-list').addEventListener('click',e=>{const settings=e.target.closest('[data-machine-settings]');if(settings){openMachineType(settings.dataset.machineSettings);return;}const take=e.target.closest('[data-take-type]'),recipes=e.target.closest('[data-type-recipes]'),remove=e.target.closest('[data-delete-type]');if(take)takeType(take.dataset.takeType);if(recipes){libraryTab='recipes';recipeTypeFilter='@machine:'+recipes.dataset.typeRecipes;renderLibrary();}if(remove){try{const id=remove.dataset.deleteType;FactoryLibrary.deleteType(state.library,projectNodes(),id);if(brush?.typeId===id)clearBrush();renderLibrary();save();toast(uiText("Тип узла удалён"));}catch(err){notifyError(err.message);}}});
let metadataState=null,resourceDraft=null;
function compoundAmountHTML(row,html){
 if(!row.yieldParts)return html;
 return html.replace(/<input\b[^>]*(?:data-field|data-edit-field)="amount"[^>]*>/g,tag=>{
  const value=Number(tag.match(/value="([^"]*)"/)?.[1]??row.amount),hint=uiText('Средний выпуск. Диапазоны и шансы — в настройках предмета');
  return `<span class="compound-amount" role="textbox" aria-readonly="true" tabindex="0" title="${esc(hint)}" aria-label="${esc(uiText('Средний выпуск'))}: ${esc(number(value))}"><span class="compound-lock" aria-hidden="true">${typeof FactoryUIIcons!=='undefined'?FactoryUIIcons.html('lock'):'▣'}</span><strong>${esc(number(value))}</strong></span>`;
 });
}
function readYieldParts(){return [...document.querySelectorAll('#meta-yield-rows .yield-part')].map(el=>Object.fromEntries(['min','max','chance'].map(key=>[key,el.querySelector(`[data-yield="${key}"]`).value.trim()===''?NaN:Number(el.querySelector(`[data-yield="${key}"]`).value)])));}
function mountYieldEditor(row){
 const section=document.createElement('section');section.id='meta-yield-editor';section.className='yield-editor';
 section.innerHTML=uiText('<label class="yield-toggle"><input id="meta-yield-enabled" type="checkbox">Составной выпуск: диапазоны и шансы</label><div id="meta-yield-details"><p class="metadata-note">Составляющие складываются независимо. Для точного количества укажите одинаковые границы. Шансы не обязаны давать в сумме 100%.</p><div class="yield-columns"><span>От</span><span>До</span><span>Шанс, %</span><span></span></div><div id="meta-yield-rows"></div><button type="button" id="meta-yield-add">＋ Составляющая</button><output id="meta-yield-average" class="metadata-note" aria-live="polite"></output></div>');
 $('#meta-chance-field').before(section);
 const enabled=$('#meta-yield-enabled'),list=$('#meta-yield-rows');enabled.checked=!!row.yieldParts;
 const update=()=>{try{const parts=FactorySemantics.normalizeYieldParts(readYieldParts());$('#meta-yield-average').textContent=uiText('Средний выпуск за цикл: {0}',[number(FactorySemantics.yieldMean(parts))]);}catch(err){$('#meta-yield-average').textContent=err.message;}};
 const add=part=>{const el=document.createElement('div');el.className='yield-part';el.innerHTML=['min','max','chance'].map((key,i)=>`<input type="number" data-yield="${key}" value="${part[key]}" min="0" max="${key==='chance'?100:1e9}" step="any" required aria-label="${esc(uiText(['Минимальное количество','Максимальное количество','Шанс выпуска в процентах'][i]))}">`).join('')+`<button type="button" title="${esc(uiText('Удалить строку'))}">×</button>`;el.querySelector('button').onclick=()=>{if(list.children.length>1){el.remove();update();} };list.append(el);};
 for(const part of row.yieldParts||[{min:row.amount,max:row.amount,chance:row.chance??100}])add(part);
 $('#meta-yield-add').onclick=()=>{if(list.children.length>=100)return;add({min:0,max:1,chance:100});update();list.lastElementChild.querySelector('input').focus();};
 list.addEventListener('input',update);enabled.onchange=syncMetadataAction;update();
}
function syncMetadataAction(){
 const selector=$('#meta-action');if(!selector)return;const modify=selector.value==='modify';
 if($('#meta-yield-editor'))$('#meta-yield-editor').hidden=modify;const compound=$('#meta-yield-enabled')?.checked;$('#meta-modify-fields').hidden=!modify;$('#meta-create-note').hidden=modify||compound;if($('#meta-chance-field'))$('#meta-chance-field').hidden=modify||compound;if($('#meta-chance'))$('#meta-chance').disabled=modify||compound;if($('#meta-variants'))$('#meta-variants').hidden=!modify;
 if($('#meta-yield-details')){const active=compound&&!modify;$('#meta-yield-details').hidden=!compound;$('#meta-yield-details').querySelectorAll('input,button').forEach(el=>el.disabled=!active);}
}
const parseTags=value=>FactorySemantics.tags(value.split(',').map(s=>s.trim()).filter(Boolean));
const jsonField=(id,label,value)=>`<label class="metadata-field">${label}<textarea id="${id}" rows="5" spellcheck="false">${esc(JSON.stringify(value||{},null,2))}</textarea></label>`;
function removeRow(n,id){
 if(!isRecipeDraft(n)&&!nodeRecipeEditable(n))return;
 for(const side of ['inputs','outputs']){const removed=n[side].findIndex(r=>r.id===id);if(removed>=0)n.resources=(n.resources||[]).flatMap(r=>{const basis=FactorySemantics.resourceBasis(n,r);return basis.side!==side?[{...r,...basis}]:basis.index===removed?[]:[{...r,...basis,index:basis.index>removed?basis.index-1:basis.index}];});}
 const index=n.inputs.findIndex(r=>r.id===id);for(const type of ['inputs','outputs'])n[type]=n[type].filter(r=>r.id!==id);
 if(index>=0)for(const r of n.outputs)if(r.action==='modify'){if(r.sourceInput===index){r.action='create';delete r.sourceInput;}else if(r.sourceInput>index)r.sourceInput--;}
 if(isRecipeDraft(n)){renderRecipeEditor();return;}
 cleanupEdges();connection=null;render();save();
}
function itemAppearanceFields(item){
 const a=FactoryLibrary.itemAppearance(item),options=(selected,values)=>values.map(([value,label])=>'<option value="'+value+'"'+(value===selected?' selected':'')+'>'+uiText(label)+'</option>').join('');
 return uiText('<fieldset class="item-appearance-fields"><legend>Оформление предмета</legend><label class="metadata-field">Тип обводки<select id="meta-border-style">{0}</select></label><label class="metadata-field">Цвет обводки<input id="meta-border-color" type="color" value="{1}"></label><label class="metadata-field">Толщина связи<input id="meta-line-width" type="number" min="0.5" max="12" step="any" value="{2}" required></label><label class="metadata-field">Тип связи<select id="meta-line-style">{3}</select></label><label class="metadata-field">Толщина обводки<input id="meta-border-width" type="number" min="0" max="12" step="any" value="{4}" required></label><label class="metadata-field">Радиус углов<input id="meta-corner-radius" type="number" min="0" max="1000" step="any" value="{5}" required></label></fieldset>',[options(a.borderStyle,[['none','Без обводки'],['solid','Сплошная'],['dashed','Пунктир'],['dotted','Точки']]),a.borderColor,a.lineWidth,options(a.lineStyle,[['solid','Сплошная'],['dashed','Пунктир'],['dotted','Точки'],['dash-dot','Штрихпунктир'],['flow','Поток']]),a.borderWidth,a.cornerRadius]);
}
function openMetadata(target){
 if(target.kind==='row'){const n=editingNode(target.nodeId);if(n&&!isRecipeDraft(n)&&!nodeRecipeEditable(n))return;}
 metadataState=target;const fields=$('#metadata-fields');$('#metadata-delete').hidden=target.kind==='item';
 if(target.kind==='item'){
  const item=state.library.items.find(i=>FactoryLibrary.key(i.name)===FactoryLibrary.key(target.name));if(!item)return;
  $('#metadata-title').textContent=item.name;
  fields.innerHTML=uiText("<label class=\"metadata-field\">Теги через запятую<input id=\"meta-tags\" value=\"{0}\" placeholder=\"тег, другой_тег\"></label>{1}<p class=\"metadata-note\">Это свойства базового предмета. Изменения по рецептам хранятся в потоке и не создают записей в библиотеке.</p>", [esc((item.tags||[]).join(', ')), jsonField('meta-data','Additional data (JSON)',item.data)]);
  fields.insertAdjacentHTML('beforeend',fuelFields(item)+itemAppearanceFields(item));
 }else{
  const n=editingNode(target.nodeId),type=n?.inputs.some(r=>r.id===target.rowId)?'input':'output',row=[...(n?.inputs||[]),...(n?.outputs||[])].find(r=>r.id===target.rowId);if(!n||!row)return;
  metadataState.type=type;$('#metadata-title').textContent=type==='input'?uiText("Вход: выбор предметов"):uiText("Выход: действие с предметом");
  if(type==='input')fields.innerHTML=uiText("<label class=\"metadata-field\">Любые предметы с тегами<input id=\"meta-tags\" value=\"{0}\" placeholder=\"тег\"></label><p class=\"metadata-note\">Если теги заданы, название входа — только подпись. Предмет должен иметь все перечисленные теги. Без тегов используется точное название.</p>{1}", [esc((row.acceptTags||[]).join(', ')), jsonField('meta-data',uiText("Фильтр additional data (JSON, совпадение полей)"),row.matchData)]);
  else{
   const patch=FactorySemantics.change(row.change);
   fields.innerHTML=uiText("<label class=\"metadata-field\">Действие<select id=\"meta-action\"><option value=\"create\" {0}>Создать новый предмет</option><option value=\"modify\" {1} {2}>Изменить предмет со входа</option></select></label><div id=\"meta-modify-fields\"><label class=\"metadata-field\">Исходный вход<select id=\"meta-source\">{3}</select></label><label class=\"metadata-field\">Название изменения в истории<input id=\"meta-label\" maxlength=\"160\" value=\"{4}\" placeholder=\"Описание изменения\"></label><label class=\"metadata-field\">Добавить теги<input id=\"meta-tags\" value=\"{5}\" placeholder=\"тег\"></label><label class=\"metadata-field\">Убрать теги<input id=\"meta-remove-tags\" value=\"{6}\"></label>{7}<label class=\"metadata-field\">Операции над JSON<textarea id=\"meta-script\" rows=\"4\" maxlength=\"8000\" spellcheck=\"false\" placeholder=\"field += 1\">{8}</textarea></label><p class=\"metadata-note\">«Изменить» сохраняет базовый предмет, его данные и историю. Сумма изменяемых предметов не может превышать количество на выбранном входе. Другие выходы этого узла могут создавать новые предметы.</p></div><label id=\"meta-chance-field\" class=\"metadata-field\">Шанс выпуска, %<input id=\"meta-chance\" type=\"number\" min=\"0\" max=\"100\" step=\"any\" value=\"{9}\" required aria-label=\"Шанс выпуска в процентах\"></label><p id=\"meta-create-note\" class=\"metadata-note\">Название и количество нового предмета задаются в строке выхода узла. Его теги и additional data берутся из библиотеки предметов.</p>", [row.action!=='modify'?'selected':'', row.action==='modify'?'selected':'', n.inputs.length?'':'disabled', n.inputs.map((r,i)=>`<option value="${i}" ${optionIcon(itemIcon(r))} ${row.sourceInput===i?'selected':''}>${i+1}. ${esc(r.item)}</option>`).join(''), esc(patch.label), esc(patch.tagsAdd.join(', ')), esc(patch.tagsRemove.join(', ')), jsonField('meta-data',uiText("Добавить или изменить additional data (JSON)"),patch.data), esc(patch.script||''), row.chance??100]);
  }
  const variants=calculation[type==='input'?'inputs':'outputs'][row.id]?.variants||[];
  if(!isRecipeDraft(n))fields.insertAdjacentHTML('beforeend',uiText("<div id=\"meta-variants\" class=\"variant-inspector\"><strong>Варианты в потоке</strong>")+variants.map(v=>`<details><summary>${esc(FactorySemantics.label(v.variant))} · ${fmt(v.rate)}/${unit()}</summary><pre>${esc(JSON.stringify({tags:v.variant.tags,data:v.variant.data,history:v.variant.history},null,2))}</pre></details>`).join('')+(variants.length?'':uiText("<p>Подключите источник, подходящий по тегам и данным.</p>"))+'</div>');
  if(type==='output'){mountYieldEditor(row);$('#meta-action').addEventListener('change',syncMetadataAction);syncMetadataAction();}
 }
 if(target.kind==='row'&&!isRecipeDraft(editingNode(target.nodeId)))fields.insertAdjacentHTML('afterbegin','<button type="button" class="metadata-item-appearance" data-meta-item-appearance>'+uiText('Иконка и цвет предмета')+'</button>');
 $('#metadata-dialog').showModal();
}
$('#metadata-fields').addEventListener('click',e=>{if(!e.target.closest('[data-meta-item-appearance]')||metadataState?.kind!=='row')return;const n=editingNode(metadataState.nodeId),row=[...(n?.inputs||[]),...(n?.outputs||[])].find(row=>row.id===metadataState.rowId);if(row)openCanvasItemAppearance(row);});
$('#metadata-close').onclick=()=>$('#metadata-dialog').close();
$('#metadata-delete').onclick=()=>{if(metadataState?.kind==='row'){const n=editingNode(metadataState.nodeId);if(n)removeRow(n,metadataState.rowId);}$('#metadata-dialog').close();};
$('#metadata-form').onsubmit=e=>{
 e.preventDefault();try{
  const creating=metadataState.kind==='row'&&metadataState.type==='output'&&$('#meta-action').value==='create';
  const data=creating?{}:FactorySemantics.data(JSON.parse($('#meta-data').value||'{}')),tags=creating?[]:parseTags($('#meta-tags').value);
  if(metadataState.kind==='item'){
   const item=state.library.items.find(i=>FactoryLibrary.key(i.name)===FactoryLibrary.key(metadataState.name));const appearance=FactoryLibrary.itemAppearance({...item,appearance:{borderStyle:$('#meta-border-style').value,borderColor:$('#meta-border-color').value,borderWidth:Number($('#meta-border-width').value),cornerRadius:Number($('#meta-corner-radius').value),lineWidth:Number($('#meta-line-width').value),lineStyle:$('#meta-line-style').value}});const fuel=readItemFuel();item.tags=tags;item.data=data;item.appearance=appearance;if(fuel)item.fuel=fuel;else delete item.fuel;
  }else{
   const n=editingNode(metadataState.nodeId),candidate=structuredClone(n),row=[...candidate.inputs,...candidate.outputs].find(r=>r.id===metadataState.rowId);
   if(metadataState.type==='input'){row.acceptTags=tags;row.matchData=data;}
   else {const previousAction=row.action;row.action=$('#meta-action').value;delete row.yieldParts;if(row.action==='modify'){row.change={label:$('#meta-label').value.trim(),tagsAdd:tags,tagsRemove:parseTags($('#meta-remove-tags').value),data,script:$('#meta-script')?.value||''};row.sourceInput=Number($('#meta-source').value);row.item=candidate.inputs[row.sourceInput]?.item||row.item;}else {row.chance=Number($('#meta-chance').value);if($('#meta-yield-enabled')?.checked){row.yieldParts=readYieldParts();if(row.formulas){delete row.formulas.amount;delete row.formulas.chance;}}else if(row.amount===0)row.amount=1;delete row.sourceInput;if(previousAction==='modify')row.change=FactorySemantics.change({});}}
   FactorySemantics.validateNode(candidate);if(isRecipeDraft(n)){recipeDraft=candidate;renderRecipeEditor();$('#metadata-dialog').close();return;}state.nodes[state.nodes.findIndex(v=>v.id===n.id)]=candidate;
  }
  render();renderLibrary();save();$('#metadata-dialog').close();
 }catch(err){notifyError(uiText("Не удалось сохранить: ")+err.message);}
};
function renderResourceDraft(){renderResourceDraftContent();decorateUI();}
function renderResourceDraftContent(){
 const n=editingNode(resourceDraft.nodeId);
 $('#resource-rows').innerHTML=resourceDraft.rows.map((r,i)=>{const basis=FactorySemantics.resourceBasis(n,r);return uiText("<div class=\"resource-row\"><input data-resource-index=\"{0}\" data-resource-field=\"name\" list=\"resource-suggestions\" value=\"{1}\" placeholder=\"Ресурс\" maxlength=\"80\" aria-label=\"Название глобального ресурса\" required><input data-resource-index=\"{2}\" data-resource-field=\"amount\" type=\"number\" step=\"any\" min=\"-1000000000000\" max=\"1000000000000\" value=\"{3}\" placeholder=\"Изменение за штуку\" aria-label=\"Доход или расход за штуку\" title=\"Сумма за 1 штуку\" required><button type=\"button\" data-remove-resource=\"{4}\" aria-label=\"Удалить ресурс\">×</button><label class=\"resource-basis\">За 1 шт.<select data-resource-index=\"{5}\" data-resource-field=\"basis\" aria-label=\"Предмет для расчёта ресурса\" required><option value=\"\">Выберите предмет</option>{6}</select></label></div>", [i, esc(r.name), i, r.amount, i, i, ['inputs','outputs'].flatMap(side=>n[side].map((row,index)=>row.consumerId?'':`<option value="${side}:${index}" ${optionIcon(itemIcon(row))} ${basis.side===side&&basis.index===index?'selected':''}>${side==='inputs'?uiText("Вход"):uiText("Выход")} ${index+1}: ${esc(row.item)}</option>`)).join('')]);}).join('');
}
function openResources(id){const n=editingNode(id);if(!n)return;resourceDraft={nodeId:id,rows:structuredClone(n.resources||[])};renderResourceDraft();$('#resources-dialog').showModal();}
$('#resources-close').onclick=()=>$('#resources-dialog').close();
$('#resource-add').onclick=()=>{const n=editingNode(resourceDraft.nodeId);if(!n.inputs.length&&!n.outputs.length){notifyError(uiText("Сначала добавьте входной или выходной предмет"));return;}resourceDraft.rows.push({name:'',amount:0,...FactorySemantics.resourceBasis(n)});renderResourceDraft();};
$('#resource-rows').addEventListener('input',e=>{const t=e.target;if(t.dataset.resourceIndex!==undefined){const r=resourceDraft.rows[Number(t.dataset.resourceIndex)];if(t.dataset.resourceField==='basis'){const [side,index]=t.value.split(':');r.side=side;r.index=Number(index);}else r[t.dataset.resourceField]=t.dataset.resourceField==='amount'?Number(t.value):t.value;}});
$('#resource-rows').addEventListener('click',e=>{const b=e.target.closest('[data-remove-resource]');if(b){resourceDraft.rows.splice(Number(b.dataset.removeResource),1);renderResourceDraft();}});
$('#resources-form').onsubmit=e=>{e.preventDefault();try{const n=editingNode(resourceDraft.nodeId),candidate={...n,resources:resourceDraft.rows.map(r=>({...r,name:r.name.trim()}))};FactorySemantics.validateNode(candidate);n.resources=candidate.resources;if(isRecipeDraft(n))renderRecipeEditor();else {render();save();}$('#resources-dialog').close();}catch(err){notifyError(err.message);}};
$('#library-list').addEventListener('click',e=>{const button=e.target.closest('[data-item-meta]');if(button)openMetadata({kind:'item',name:button.dataset.itemMeta});});
function renderLibrarySources(){
 const sources=librarySets();$('#library-source-select').innerHTML=sources.map(source=>'<option value="'+esc(source.id)+'">'+esc(source.name)+(source.enabled?'':uiText(" · отключена"))+'</option>').join('');$('#library-source-select').value=state.activeLibraryId;
 if(libraryTab!=='libraries')return;
 $('#library-sources-list').innerHTML=sources.map((source,index)=>uiText("<div class=\"library-source-card {0}\"><div class=\"library-source-heading\"><input data-library-name=\"{1}\" value=\"{2}\" maxlength=\"80\" aria-label=\"Название библиотеки\"><label class=\"library-enable\"><input type=\"checkbox\" data-library-enabled=\"{3}\" {4}><span>{5}</span></label></div><small>{6} типов · {7} рецептов · {8} предметов</small><div class=\"library-source-actions\"><button data-library-edit=\"{9}\">Редактировать</button><span>Порядок {10}</span><button data-library-move=\"{11}\" data-move-step=\"-1\" {12} aria-label=\"Переместить выше\" title=\"Переместить выше\">↑</button><button data-library-move=\"{13}\" data-move-step=\"1\" {14} aria-label=\"Переместить ниже\" title=\"Переместить ниже\">↓</button></div></div>", [source.id===state.activeLibraryId?'current':'', esc(source.id), esc(source.name), esc(source.id), source.enabled?'checked':'', source.enabled?uiText("Включена"):uiText("Отключена"), source.data.nodeTypes.length, source.data.recipes.length, source.data.items.length, esc(source.id), index+1, esc(source.id), index===0?'disabled':'', esc(source.id), index===sources.length-1?'disabled':''])).join('');
}
$('#library-source-select').onchange=e=>chooseLibrary(e.target.value);
$('#library-create').onsubmit=e=>{e.preventDefault();const name=$('#library-new-name').value.trim();if(!name)return;try{createLibrary(name);$('#library-new-name').value='';toast(uiText("Библиотека создана"));}catch(err){notifyError(err.message);}};
$('#library-sources-list').addEventListener('change',e=>{
 if(e.target.dataset.libraryEnabled){toggleLibrary(e.target.dataset.libraryEnabled,e.target.checked);return;}
 if(e.target.dataset.libraryName){const source=librarySets().find(source=>source.id===e.target.dataset.libraryName),name=e.target.value.trim();if(!source)return;if(!name)return renderLibrary();source.name=name.slice(0,80);renderLibrary();save();}
});
$('#library-sources-list').addEventListener('click',e=>{
 const edit=e.target.closest('[data-library-edit]');if(edit){libraryTab='recipes';chooseLibrary(edit.dataset.libraryEdit);return;}
 const move=e.target.closest('[data-library-move]');if(move){const sources=librarySets(),index=sources.findIndex(source=>source.id===move.dataset.libraryMove),next=index+Number(move.dataset.moveStep);if(index<0||next<0||next>=sources.length)return;[sources[index],sources[next]]=[sources[next],sources[index]];libraryCatalogCache=[null,null];calculationSignature=null;render();renderLibrary();save();}
});
function recipePriorityNote(recipe){
 if(!activeLibrary().enabled)return uiText("<small class=\"recipe-source-note\">Библиотека отключена</small>");
 const winner=recipeForCurrentCatalog(recipe);if(!winner||winner.id===recipe.id)return '';
 const source=librarySets().find(source=>source.data.recipes.some(r=>r.id===winner.id));return uiText("<small class=\"recipe-source-note\">Приоритетная версия: ")+esc(source?.name||uiText("другая библиотека"))+'</small>';
}
function renderLibrary(){renderLibraryContent();decorateUI();}
function renderLibraryContent(){
 libraryCatalogCache=[null,null];librarySets();renderLibrarySources();
 const query=($('#library-search').value||'').trim().toLowerCase();
 document.querySelectorAll('[data-library-tab]').forEach(b=>{const active=b.dataset.libraryTab===libraryTab;b.classList.toggle('active',active);b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;});
 $('#library-tabs').style.setProperty('--library-tab-index',String(['libraries','nodeTypes','recipes','items','variables','transports'].indexOf(libraryTab)));
 const managing=libraryTab==='libraries';$('#library-sources').hidden=!managing;$('#library-scope').hidden=managing;$('#library-recipe-new').hidden=libraryTab!=='recipes';$('#library-transport-new').hidden=libraryTab!=='transports';$('#library-variable-new').hidden=libraryTab!=='variables';$('#library-list').hidden=managing;$('#library-search').hidden=managing;$('#library-description').hidden=managing;
 $('#item-create').hidden=libraryTab!=='items';renderNewItemIcon();
 $('#type-create').hidden=libraryTab!=='nodeTypes';$('#library-recipe-type').hidden=libraryTab!=='recipes';
 if(managing)return;
 if(libraryTab==='transports'){renderTransportLibrary(query);return;}
 if(libraryTab==='variables'){renderVariableLibrary(query);return;}
 const categories=[...new Map(state.library.recipes.flatMap(recipe=>FactoryLibrary.recipeTypes(recipe).map(type=>[FactoryLibrary.key(type),type]))).values()],filterMachine=recipeTypeFilter.startsWith('@machine:')?libraryType(recipeTypeFilter.slice(9)):null;
 if(recipeTypeFilter!=='all'&&!filterMachine&&!categories.includes(recipeTypeFilter))recipeTypeFilter='all';
 $('#library-recipe-type').innerHTML=uiText("<option value=\"all\">Все типы обработки</option>")+(filterMachine?'<option '+optionIcon(filterMachine.icon)+' value="'+esc(recipeTypeFilter)+uiText("\">Совместимые: ")+esc(filterMachine.name)+'</option>':'')+categories.map(name=>'<option value="'+esc(name)+'">'+esc(name)+'</option>').join('');$('#library-recipe-type').value=recipeTypeFilter;
 $('#library-description').textContent=libraryTab==='recipes'?uiText("Рецепт задаёт предметы, тип обработки и время при эффективности 100%. Его могут выполнять разные совместимые узлы."):uiText("Цвет применяется ко всем портам и связям этого предмета. Переименование обновляет узлы и сохранённые рецепты.");
 if(libraryTab==='recipes'){
  const recipes=state.library.recipes.filter(r=>(recipeTypeFilter==='all'||(filterMachine?FactoryLibrary.canProcess(filterMachine,r):FactoryLibrary.recipeTypes(r).some(type=>FactoryLibrary.key(type)===FactoryLibrary.key(recipeTypeFilter))))&&(r.name.toLowerCase().includes(query)||[...r.inputs,...r.outputs].some(i=>i.item.toLowerCase().includes(query))));
  $('#library-list').innerHTML=recipes.map(r=>uiText("<div class=\"recipe-card\" style=\"{0}\"><strong class=\"recipe-card-title\">{1}<span>{2}</span></strong><small>{3} · {4}</small>{5}<p>{6} → {7}</p><div><button data-take-recipe=\"{8}\" {9}>Взять в курсор</button><button data-edit-recipe=\"{10}\">Изменить</button><button data-delete-recipe=\"{11}\" class=\"library-delete\">Удалить</button></div></div>", [r.color?'border-left:3px solid '+r.color:'', iconHTML(r.icon), esc(r.name), esc(FactoryLibrary.recipeTypes(r).join(', ')), r.quantityMode==='time'?uiText('За время · шт/{0}',[unit()]):uiText('цикл {0} с',[number(r.seconds)]), recipePriorityNote(r), esc(r.inputs.map(i=>`${number(r.quantityMode==='time'?quantityDisplay(r,i.amount):i.amount)} ${i.item}`).join(' + ')||uiText("Источник")), esc(r.outputs.map(i=>`${number(r.quantityMode==='time'?quantityDisplay(r,i.amount):i.amount)} ${i.item}`).join(' + ')||uiText("Потребитель")), esc(r.id), activeLibrary().enabled?'':'disabled', esc(r.id), esc(r.id)])).join('')||uiText("<p class=\"library-empty\">Рецептов пока нет. Сохраните узел кнопкой ▣.</p>");
 }else if(libraryTab==='items'){
  $('#library-list').innerHTML=state.library.items.filter(i=>i.name.toLowerCase().includes(query)).map(i=>uiText("<div class=\"library-item\"><input type=\"color\" data-item-color=\"{0}\" value=\"{1}\" aria-label=\"Цвет {2}\"><button class=\"library-icon-button\" data-item-icon-edit=\"{3}\" title=\"Иконка предмета\">{4}</button><input data-item-name=\"{5}\" value=\"{6}\" maxlength=\"80\" aria-label=\"Название предмета\"><button data-item-meta=\"{7}\" title=\"Свойства и оформление предмета\">⋯</button><button data-delete-item=\"{8}\" title=\"Удалить неиспользуемый предмет\">×</button></div>", [esc(i.name), i.color, esc(i.name), esc(i.name), iconHTML(i.icon)||"◇", esc(i.name), esc(i.name), esc(i.name), esc(i.name)])).join('')||uiText("<p class=\"library-empty\">Добавьте предмет или сохраните рецепт.</p>");
 }else{ $('#library-description').textContent=uiText("Настройки типа задают базовую эффективность и совместимые типы обработки. Один рецепт может выполняться разными узлами.");$('#library-list').innerHTML=state.library.nodeTypes.filter(t=>t.name.toLowerCase().includes(query)).map(t=>uiText("<div class=\"recipe-card\"><div class=\"type-title\"><button class=\"library-icon-button\" data-type-icon-edit=\"{0}\" title=\"Иконка типа узла\">{1}</button><input class=\"type-name\" data-type-name=\"{2}\" value=\"{3}\" maxlength=\"80\" required aria-label=\"Название типа узла\" title=\"Измените название и нажмите Enter или кликните вне поля\"></div><small>База: {4}% · {5} · Рецептов: {6} · Узлов: {7}</small><div><button data-take-type=\"{8}\" {9}>Взять узел</button><button data-machine-settings=\"{10}\">Настройки</button><button data-type-recipes=\"{11}\">Рецепты</button><button data-delete-type=\"{12}\" class=\"library-delete\">Удалить</button></div></div>", [esc(t.id), iconHTML(t.icon)||"◇", esc(t.id), esc(t.name), number(t.baseEfficiency??100), t.acceptAllRecipes?uiText("Любые рецепты"):esc((t.processTypes||[t.name]).join(', ')||uiText("Нет типов обработки")), availableLibrary().recipes.filter(r=>FactoryLibrary.canProcess(t,r)).length, FactoryContainers.allNodes(projectNodes()).filter(n=>n.kind!=='preview'&&canonicalTypeId(n.typeId)===canonicalTypeId(t.id)).length, esc(t.id), activeLibrary().enabled?'':'disabled', esc(t.id), esc(t.id), esc(t.id)])).join('')||uiText("<p class=\"library-empty\">Добавьте тип узла, например «Зачарователь».</p>");}
}
function saveRecipe(n,options={}){
 try{
  if(!nodeRecipeEditable(n))return;
  if(['preview','portal','container','source','sink','script','splitter','collector','counter','note','passive'].includes(n.kind))return notifyError(uiText("Этот узел не является производственной машиной"));

  activeLibrary().enabled=true;libraryCatalogCache=[null,null];
  FactoryLibrary.ensureTypes(state.library);
  let index=options.asNew?-1:state.library.recipes.findIndex(r=>r.id===n.recipeId);
  if(index<0&&state.library.recipes.length>=500)return notifyError(uiText("Максимум 500 рецептов в библиотеке"));
  const id=index>=0?n.recipeId:uid(),name=options.name||defaultRecipeName(n),processTypes=options.processTypes??(options.processType?parseRecipeTypes(options.processType):n.recipeProcessTypes??[n.processType||libraryType(n.typeId)?.processTypes?.[0]||'General']),source={...n,name,recipeProcessTypes:processTypes,processType:processTypes[0]};delete source.typeId;delete source.subtitle;const recipe=FactoryLibrary.snapshot(source,id);
  if(index>=0)state.library.recipes[index]=recipe;else state.library.recipes.push(recipe);
  if(FactoryLibrary.canProcess(n,recipe)){n.recipeId=id;n.recipeName=name;n.processType=recipe.processType;n.recipeProcessTypes=FactoryLibrary.recipeTypes(recipe);}FactoryLibrary.ensureItems(state.library);render();save();renderLibrary();toast(index>=0?uiText("Рецепт обновлён в библиотеке"):uiText("Рецепт сохранён в библиотеку"));
 }catch(err){notifyError(err.message);}
}
function openLibraryWindow(){const panel=$('#library-panel');panel.hidden=false;if(!panel.open)panel.showModal?.();renderLibrary();$('#library-toggle').setAttribute('aria-expanded','true');window.FactoryOnboarding?.sync();}
function closeLibraryWindow(){const panel=$('#library-panel');if(panel.open)panel.close();panel.hidden=true;$('#library-toggle').setAttribute('aria-expanded','false');window.FactoryOnboarding?.sync();}
$('#library-toggle').onclick=()=>{$('#library-panel').hidden?openLibraryWindow():closeLibraryWindow();};
$('#library-panel').addEventListener('close',()=>{closeLibraryWindow();$('#library-toggle').setAttribute('aria-expanded','false');});
$('#library-close').onclick=()=>closeLibraryWindow();
document.querySelectorAll('[data-library-tab]').forEach(button=>button.onclick=()=>{libraryTab=button.dataset.libraryTab;$('#library-search').value='';renderLibrary();});
$('#library-tabs').addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;const tabs=['libraries','nodeTypes','recipes','items'],index=tabs.indexOf(libraryTab);libraryTab=tabs[e.key==='Home'?0:e.key==='End'?tabs.length-1:(index+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length];e.preventDefault();renderLibrary();document.querySelector('[data-library-tab="'+libraryTab+'"]')?.focus();});
$('#library-search').oninput=renderLibrary;
$('#library-list').addEventListener('click',e=>{
 const take=e.target.closest('[data-take-recipe]'),removeRecipe=e.target.closest('[data-delete-recipe]'),removeItem=e.target.closest('[data-delete-item]');
 if(take){takeLibraryRecipe(take.dataset.takeRecipe);return;}
 if(removeRecipe){const id=removeRecipe.dataset.deleteRecipe;state.library.recipes=state.library.recipes.filter(r=>r.id!==id);for(const n of FactoryContainers.allNodes(projectNodes()))if(n.recipeId===id)delete n.recipeId;renderLibrary();save();return;}
 if(removeItem){const name=removeItem.dataset.deleteItem,usage=FactoryLibrary.itemUsage(state.library,projectNodes(),name),list=entries=>entries.map(n=>`«${n.name}${n.subtitle?' — '+n.subtitle:''}»`).join(', ');if(usage.nodes.length||usage.recipes.length||usage.types?.length)return notifyError([usage.types?.length?uiText("Используется в типах узлов: ")+list(usage.types):'',usage.nodes.length?uiText("Используется в узлах: ")+list(usage.nodes):'',usage.recipes.length?uiText("Используется в библиотеке рецептов: ")+list(usage.recipes):''].filter(Boolean).join('. '));state.library.items=state.library.items.filter(i=>FactoryLibrary.key(i.name)!==FactoryLibrary.key(name));renderLibrary();updateItemSuggestions();save();}
});
$('#library-list').addEventListener('change',e=>{
 const t=e.target;
 try{
  if(t.dataset.itemColor){const item=state.library.items.find(i=>FactoryLibrary.key(i.name)===FactoryLibrary.key(t.dataset.itemColor));if(!/^#[0-9a-f]{6}$/i.test(t.value))throw Error(uiText("Некорректный цвет"));if(item)item.color=t.value;}
  if(t.dataset.itemName)FactoryLibrary.renameItem(state.library,projectNodes(),t.dataset.itemName,t.value);
  if(t.dataset.typeName){FactoryLibrary.renameType(state.library,brush?[...projectNodes(),brush]:projectNodes(),t.dataset.typeName,t.value);if(brush)$('#ghost').innerHTML=nodeHTML(brush,true);}
  render();renderLibrary();save();
 }catch(err){notifyError(err.message);renderLibrary();}
});
$('#library-list').addEventListener('click',e=>{const item=e.target.closest('[data-item-icon-edit]'),type=e.target.closest('[data-type-icon-edit]');if(item)openIconEditor({kind:'item',name:item.dataset.itemIconEdit});if(type)openIconEditor({kind:'type',id:type.dataset.typeIconEdit});});
$('#library-list').addEventListener('keydown',e=>{
 if(!e.target.dataset.typeName)return;
 if(e.key==='Enter'){e.preventDefault();e.target.blur();}
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();e.target.value=state.library.nodeTypes.find(t=>t.id===e.target.dataset.typeName)?.name||'';e.target.blur();}
});

let newItemIcon,newItemIconRun=0,newItemIconPending=false,newItemIconError='';
function renderNewItemIcon(){$('#item-create-icon').innerHTML=iconHTML(newItemIcon)||(typeof FactoryUIIcons!=='undefined'?FactoryUIIcons.html('imageEdit'):'◇');}
function resetNewItemIcon(resetColor=false){newItemIconRun++;newItemIcon=undefined;newItemIconPending=false;newItemIconError='';$('#item-create-icon-value').value='';$('#item-create-icon-file').value='';$('#item-create-icon-fields').hidden=true;$('#item-create-icon-status').textContent='';$('#item-create-add').disabled=false;if(resetColor)$('#item-create-color').value='#888888';renderNewItemIcon();}
async function setNewItemIcon(value,file=false){
 const run=++newItemIconRun,colorBefore=$('#item-create-color').value;newItemIconPending=true;newItemIconError='';$('#item-create-add').disabled=true;$('#item-create-icon-status').textContent=uiText('Загрузка иконки…');
 try{const icon=file?await FactoryIcons.fromFile(value):FactoryIcons.normalize(value);if(run!==newItemIconRun)return;newItemIcon=icon;if(file)$('#item-create-icon-value').value='';renderNewItemIcon();$('#item-create-icon-status').textContent=icon?uiText('Определяем средний цвет…'):'';
  if(icon){try{const color=await FactoryIcons.suggestColor(icon);if(run!==newItemIconRun)return;const applied=color&&/^#[0-9a-f]{6}$/i.test(color)&&$('#item-create-color').value===colorBefore;if(applied)$('#item-create-color').value=color;$('#item-create-icon-status').textContent=applied?uiText('Цвет подобран по иконке'):uiText('Иконка выбрана');}catch{if(run===newItemIconRun)$('#item-create-icon-status').textContent=uiText('Иконка выбрана. Цвет можно указать вручную.');}}
 }catch(error){if(run===newItemIconRun){newItemIconError=error.message;$('#item-create-icon-status').textContent=error.message;if(file)notifyError(error.message);}}
 finally{if(run===newItemIconRun){newItemIconPending=false;$('#item-create-add').disabled=!!newItemIconError;}}
}
$('#item-create-icon').onclick=()=>{$('#item-create-icon-fields').hidden=!$('#item-create-icon-fields').hidden;if(!$('#item-create-icon-fields').hidden)$('#item-create-icon-value').focus();};
$('#item-create-icon-value').oninput=e=>{$('#item-create-icon-file').value='';setNewItemIcon(e.target.value);};
$('#item-create-icon-file').onchange=e=>{const file=e.target.files[0];if(file)setNewItemIcon(file,true);};
$('#item-create-icon-clear').onclick=()=>resetNewItemIcon();
$('#item-create').onsubmit=e=>{
 e.preventDefault();const name=$('#item-create-name').value.trim();if(!name||newItemIconPending)return;if(newItemIconError)return notifyError(newItemIconError);
 if(state.library.items.some(i=>FactoryLibrary.key(i.name)===FactoryLibrary.key(name)))return notifyError(uiText('Предмет уже есть в библиотеке'));
 state.library.items.push({name,color:$('#item-create-color').value,...(newItemIcon?{icon:newItemIcon}:{})});$('#item-create-name').value='';resetNewItemIcon(true);renderLibrary();updateItemSuggestions();save();
};
$('#library-export').onclick=()=>{
 const blob=new Blob([JSON.stringify({format:'potok-library',version:1,name:activeLibrary().name,...state.library},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=activeLibrary().name.replace(/[<>:"/\\|?*]/g,'_')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};

let publicLibraryCatalog=[],publicLibraryStatus='idle',publicLibraryError='',publicLibraryRun=0;
const publicLibraryConnecting=new Set();
function renderPublicLibraryCatalog(){
 const query=$('#public-library-search').value.trim().toLocaleLowerCase(),entries=publicLibraryCatalog.filter(e=>(e.name+' '+e.description).toLocaleLowerCase().includes(query));
 $('#public-library-refresh').disabled=publicLibraryStatus==='loading';
 if(publicLibraryStatus==='loading'){$('#public-library-list').innerHTML='<p class="metadata-note">'+uiText('Загрузка каталога…')+'</p>';return;}
 if(publicLibraryStatus==='error'){$('#public-library-list').innerHTML='<p class="metadata-note" role="alert">'+esc(publicLibraryError)+'</p>';return;}
 $('#public-library-list').innerHTML=entries.length?entries.map(entry=>{const attached=librarySets().find(source=>source.catalogFile===entry.file),pending=publicLibraryConnecting.has(entry.file);return '<article class="public-library-card"><strong>'+esc(entry.name)+'</strong>'+(entry.description?'<p>'+esc(entry.description)+'</p>':'')+'<small>'+uiText('{0} типов узлов · {1} рецептов · {2} предметов',[entry.nodeTypes,entry.recipes,entry.items])+'</small><div class="dialog-actions"><button type="button" data-connect-public-library="'+esc(entry.file)+'"'+(pending||attached?.enabled?' disabled':'')+'>'+uiText(pending?'Подключение…':attached?.enabled?'Подключена':attached?'Включить':'Подключить')+'</button></div></article>';}).join(''):'<p class="metadata-note">'+uiText(publicLibraryCatalog.length?'Ничего не найдено':'В каталоге пока нет библиотек')+'</p>';decorateUI();
}
async function refreshPublicLibraryCatalog(){
 const run=++publicLibraryRun;publicLibraryStatus='loading';renderPublicLibraryCatalog();
 try{const entries=await FactoryPublicLibraries.list();if(run!==publicLibraryRun)return;publicLibraryCatalog=entries;publicLibraryStatus='ready';}catch(error){if(run!==publicLibraryRun)return;publicLibraryError=uiText('Не удалось открыть каталог. Попробуйте обновить список.')+' '+error.message;publicLibraryStatus='error';notifyError(publicLibraryError);}renderPublicLibraryCatalog();
}
async function openPublicLibraryCatalog(){$('#public-library-search').value='';$('#public-library-dialog').showModal();return refreshPublicLibraryCatalog();}
async function connectPublicLibrary(file){
 if(publicLibraryConnecting.has(file))return;const entry=publicLibraryCatalog.find(entry=>entry.file===file);if(!entry)return;const projectId=state.projectId;publicLibraryConnecting.add(file);renderPublicLibraryCatalog();
 try{let source=librarySets().find(source=>source.catalogFile===file);if(!source){const raw=await FactoryPublicLibraries.load(file);if(state.projectId!==projectId)return;source=FactoryLibrary.attach(librarySets(),raw,entry.name,uid);source.catalogFile=file;state.librarySets.push(source);}source.enabled=true;chooseLibrary(source.id);render();renderLibrary();save();toast(uiText('Библиотека подключена'));}catch(error){notifyError(uiText('Не удалось подключить библиотеку: ')+error.message);}finally{publicLibraryConnecting.delete(file);renderPublicLibraryCatalog();}
}
$('#library-catalog').onclick=openPublicLibraryCatalog;
$('#public-library-refresh').onclick=refreshPublicLibraryCatalog;
$('#public-library-close').onclick=()=>$('#public-library-dialog').close();
$('#public-library-search').oninput=renderPublicLibraryCatalog;
$('#public-library-list').addEventListener('click',e=>{const button=e.target.closest('[data-connect-public-library]');if(button)connectPublicLibrary(button.dataset.connectPublicLibrary);});

$('#library-import').onclick=()=>$('#library-file').click();
$('#library-file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{if(file.size>5e6)throw Error(uiText("Максимум 5 МБ"));const raw=JSON.parse(await file.text());if(raw.format!=='potok-library'||raw.version!==1)throw Error(uiText("Это не файл библиотек Потока"));attachLibrary(raw,raw.name||(file.name||'Library').replace(/\.json$/i,''));toast(uiText("Библиотека подключена"));}catch(err){notifyError(uiText("Не удалось импортировать: ")+err.message);}e.target.value='';
};
function fillCanvasSettings(){const c=FactoryCanvas.resolve(state.canvas,state.theme);$('#canvas-grid-type').value=c.gridType;$('#canvas-grid-color').value=c.gridColor;$('#canvas-secondary-grid-color').value=c.secondaryGridColor;$('#canvas-secondary-grid-size').value=c.secondaryGridSize;$('#canvas-background-color').value=c.backgroundColor;}
$('#canvas-toggle').onclick=()=>{fillCanvasSettings();$('#canvas-dialog').showModal();};
$('#canvas-close').onclick=()=>$('#canvas-dialog').close();
function editCanvasSettings(e){
 const field=({'canvas-grid-type':'gridType','canvas-grid-color':'gridColor','canvas-secondary-grid-color':'secondaryGridColor','canvas-secondary-grid-size':'secondaryGridSize','canvas-background-color':'backgroundColor'})[e.target.id];if(!field)return;
 try{state.canvas=FactoryCanvas.normalize({...state.canvas,[field]:field==='secondaryGridSize'?Number(e.target.value):e.target.value});applyCanvas();save();}catch(err){notifyError(err.message);fillCanvasSettings();}
}
for(const id of ['canvas-grid-type','canvas-grid-color','canvas-secondary-grid-color','canvas-background-color'])for(const event of ['input','change'])$('#'+id).addEventListener(event,editCanvasSettings);
$('#canvas-secondary-grid-size').addEventListener('change',editCanvasSettings);
$('#canvas-reset').onclick=()=>{state.canvas=FactoryCanvas.normalize();applyCanvas();fillCanvasSettings();save();};
$('#language-toggle').onclick=()=>{if(!globalThis.FactoryI18n)return;globalThis.FactoryChoices?.close();FactoryI18n.setLanguage(FactoryI18n.language==='ru'?'en':'ru');calculationSignature=null;render();renderLibrary();$('#toast').classList.remove('visible');};
initializeEditor();render();resetEditorHistory();
if(!storageOK)notifyError(uiText("Сохранённую схему не удалось загрузить. Исходные данные в браузере пока не изменены."));
