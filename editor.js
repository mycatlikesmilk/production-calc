// Editing tools operate on the active scene; history always captures the root project.
const undoHistory=FactoryHistory.create(30);
let selectionClipboard=null,selectionClipboardFresh=false,regionBrush=null,pendingLink=null,noteEditId=null;
window.addEventListener('blur',()=>{selectionClipboardFresh=false;});
const viewKeys=new Set();let viewFrame=null,viewTime=null;
function editorSnapshot(){
 const project=JSON.parse(JSON.stringify(projectRoot())),meaningful=structuredClone(project);
 function strip(scene){delete scene.view;for(const n of scene.nodes){if(n.kind==='container')strip(n.content);if(n.kind==='note')delete n.heightCells;}}
 strip(meaningful);if(meaningful.librarySets){delete meaningful.library;delete meaningful.activeLibraryId;}for(const key of ['theme','unit','canvas','balanceMode','balanceDisplay'])delete meaningful[key];
 return {value:JSON.stringify({project,path:navigation.map(f=>f.id),selected:[...selected]}),key:JSON.stringify(meaningful)};
}
function resetEditorHistory(){const s=editorSnapshot();undoHistory.reset(s.value,s.key);}
function recordEditorHistory(){if(window.FactoryOnboarding?.active)return;const s=editorSnapshot();undoHistory.record(s.value,s.key,isEditable(document.activeElement)?document.activeElement:null);}
function restoreEditorHistory(value){
 const pack=JSON.parse(value),old=projectRoot(),path=navigation.map(f=>f.id),settings={theme:state.theme,unit:state.unit,canvas:state.canvas,balanceMode:state.balanceMode,balanceDisplay:state.balanceDisplay},views=new Map();
 function scenes(scene,id,restore=false){if(restore){if(views.has(id))scene.view=views.get(id);}else views.set(id,scene.view);for(const n of scene.nodes)if(n.kind==='container')scenes(n.content,n.id,restore);}
 scenes(old,'root');Object.assign(pack.project,settings);scenes(pack.project,'root',true);
 stopViewMovement(false);resetProjectEditors();clearLinkedNodeDialog();drag=null;connection=null;clearBrush();navigation=[];state=pack.project;
 for(const id of path){const c=state.nodes.find(n=>n.id===id&&n.kind==='container');if(!c)break;navigation.push({state,id});state={...state,nodes:c.content.nodes,edges:c.content.edges,view:c.content.view};}
 selected=new Set(pack.selected.filter(id=>state.nodes.some(n=>n.id===id)));selectedEdge=null;calculationSignature=null;
 render();renderLibrary();save(false);
}
function undoEditor(){if(window.FactoryOnboarding?.active)return;const value=undoHistory.undo();if(value!==null)restoreEditorHistory(value);}
function redoEditor(){if(window.FactoryOnboarding?.active)return;const value=undoHistory.redo();if(value!==null)restoreEditorHistory(value);}
function copyRegion(cut=false){
 const nodes=state.nodes.filter(n=>selected.has(n.id));if(!nodes.length)return false;
 const ports=new Set(nodes.flatMap(n=>[...n.inputs,...n.outputs].map(r=>r.id)));
 selectionClipboard=structuredClone({nodes,edges:state.edges.filter(e=>ports.has(e.from)&&ports.has(e.to))});
 selectionClipboardFresh=true;
 navigator.clipboard?.writeText?.(JSON.stringify({format:'potok.canvas.fragment',version:1,fragment:selectionClipboard})).catch(()=>{});
 if(cut){recordEditorHistory();deleteNodes(new Set(selected));}pasteRegion();toast((cut?uiText("Выделение вырезано"):uiText("Выделение скопировано"))+" · "+uiText("ЛКМ — поставить")+" · Esc — "+uiText("отменить"));return true;
}
function pasteRegion(){
 if(!selectionClipboard)return false;
 const holder={id:'clipboard',kind:'container',x:0,y:0,inputs:[],outputs:[],content:selectionClipboard},fragment=FactoryModel.duplicate(holder,uid).content;
 const x=Math.min(...fragment.nodes.map(n=>n.x)),y=Math.min(...fragment.nodes.map(n=>n.y));
 for(const n of fragment.nodes){n.x-=x;n.y-=y;}for(const e of fragment.edges)for(const p of e.points||[]){p.x-=x;p.y-=y;}
 clearBrush();connection=null;regionBrush=fragment;brush={kind:'selection',x:0,y:0};
 const ports=new Map(fragment.nodes.flatMap(n=>[...n.inputs.map((r,i)=>[r.id,FactoryModel.portPosition(n,'input',i)]),...n.outputs.map((r,i)=>[r.id,FactoryModel.portPosition(n,'output',i)])]));
 const wires=fragment.edges.map(e=>`<path class="wire-line" d="${FactoryModel.wirePath(ports.get(e.from),ports.get(e.to),e.points||[])}"/>`).join('');
 $('#ghost').innerHTML=`<svg class="region-ghost-wires">${wires}</svg>`+fragment.nodes.map(n=>`<div class="region-ghost-node" style="left:${n.x}px;top:${n.y}px">${nodeHTML(n,true)}</div>`).join('');
 $('#ghost').hidden=false;updateBrush();drawWires();updateMode();return true;
}
function placeRegion(){
 if(!regionBrush)return false;if(state.nodes.length+regionBrush.nodes.length>500){notifyError(uiText("Максимум 500 узлов на канвасе"));return true;}
 const fragment=regionBrush,x=brush.x,y=brush.y;
 for(const n of fragment.nodes){n.x+=x;n.y+=y;}for(const e of fragment.edges)for(const p of e.points||[]){p.x+=x;p.y+=y;}
 state.nodes.push(...fragment.nodes);state.edges.push(...fragment.edges);const ids=fragment.nodes.map(n=>n.id);clearBrush();selected=new Set(ids);render();save();return true;
}
function clearLinkedNodeDialog(){undoHistory.breakGroup();pendingLink=null;$('#connection-create-dialog').close();}
function openLinkedNodeDialog(link,point){
 const origin=portInfo(link.port);if(!origin)return;
 const variants=calculation?.[origin.type==='input'?'inputs':'outputs'][link.port]?.variants||[],names=[...new Set(variants.map(v=>v.variant.base))];
 pendingLink={...structuredClone(link),point,name:names.length===1?names[0]:origin.row.item,side:origin.type==='input'?'outputs':'inputs'};connection=null;
 $('#connection-recipe-search').value='';$('#connection-create-description').textContent=`${pendingLink.name} · ${pendingLink.side==='outputs'?uiText("Нужен рецепт, производящий предмет"):uiText("Нужен рецепт, потребляющий предмет")}`;
 renderLinkedRecipes();drawWires();updateMode();$('#connection-create-dialog').showModal();$('#connection-recipe-search').focus();
}
function matchingLinkedRecipes(){
 if(!pendingLink)return [];
 const query=$('#connection-recipe-search').value.trim().toLowerCase();
 return availableLibrary().recipes.filter(r=>availableLibrary().nodeTypes.some(type=>FactoryLibrary.canProcess(type,r))&&r[pendingLink.side].some(row=>FactoryLibrary.key(row.item)===FactoryLibrary.key(pendingLink.name))&&(!query||(r.name+' '+(availableLibrary().nodeTypes.find(t=>t.id===r.typeId)?.name||'')).toLowerCase().includes(query)));
}
function renderLinkedRecipes(){
 const utility=$('#connection-utility-node');utility.hidden=!pendingLink;
 if(pendingLink){const source=pendingLink.side==='outputs',name=source?uiText("Источник"):uiText("Поглотитель");utility.textContent=name;utility.title=uiText("Создать ")+name.toLowerCase();if(typeof FactoryUIIcons!=='undefined'){utility.classList.add('icon-label-button');utility.innerHTML=FactoryUIIcons.html(source?'source':'sink')+'<span>'+name+'</span>';}}
 $('#connection-recipes').innerHTML=matchingLinkedRecipes().map(r=>`<button type="button" class="linked-recipe" data-link-recipe="${esc(r.id)}">${iconHTML(r.icon)}<span><strong>${esc(r.name)}</strong><small>${esc(availableLibrary().nodeTypes.find(t=>t.id===r.typeId)?.name||'')}</small></span></button>`).join('')||uiText("<p class=\"library-empty\">Подходящих рецептов нет. Можно создать новый узел.</p>");
}
function openLinkedTypePicker(recipeId=null){if(!pendingLink)return;const link=structuredClone(pendingLink);$('#connection-create-dialog').close();openTypePicker({mode:'linked',recipeId,link});}
function createLinkedNode(recipeId=null,utilityKind=null,typeId=null,subtypeId=null){
 if(!pendingLink)return false;if(state.nodes.length>=500)return notifyError(uiText("Максимум 500 узлов"));
 const pending=pendingLink,origin=portInfo(pending.port);if(!origin){clearLinkedNodeDialog();return false;}
 const recipe=recipeId?availableLibrary().recipes.find(r=>r.id===recipeId):null;if(recipeId&&!recipe)return false;
 if(utilityKind&&utilityKind!==(pending.side==='outputs'?'source':'sink'))return false;
 const n=recipe?FactoryLibrary.instantiate(recipe,uid,availableLibrary(),typeId||undefined,subtypeId):typeId?machineFromType(libraryType(typeId),subtypeId):{id:uid(),typeId:null,name:'New node',calculationMode:'backward',seconds:1,machines:1,efficiency:100,x:0,y:0,inputs:[],outputs:[]};
 if(!recipe)n[pending.side].push(item(pending.name,origin.row.amount));
 if(utilityKind){n.kind=utilityKind;n.name=utilityKind==='source'?uiText("Источник"):uiText("Поглотитель");if(utilityKind==='source')n.seconds=origin.node.seconds;FactorySemantics.validateNode(n);}
 if(!n.kind)n.collapsed=false;
 const index=n[pending.side].findIndex(r=>FactoryLibrary.key(r.item)===FactoryLibrary.key(pending.name));if(index<0)return false;
 const layout=FactoryModel.nodeLayout(n);n.x=pending.point.x-(pending.side==='outputs'?layout.width:0);n.y=pending.point.y-layout.firstPortY-index*layout.rowHeight;
 if(!pending.point.free){n.x=FactoryModel.snap(n.x);n.y=FactoryModel.snap(n.y);}
 const oldSelection=selected;state.nodes.push(n);selected=new Set([n.id]);connection={port:pending.port,points:pending.points||[],cursor:pending.point};
 if(!completeConnection(n[pending.side][index].id)){state.nodes=state.nodes.filter(v=>v.id!==n.id);selected=oldSelection;connection=null;render();return false;}
 clearLinkedNodeDialog();return true;
}
function createNote(){
 takeCopy({id:uid(),kind:'note',typeId:null,name:'Note',text:'Note',textColor:state.theme==='dark'?'#ededed':'#202020',color:'#888888',align:'left',widthCells:12,heightCells:1,seconds:1,machines:1,efficiency:100,x:0,y:0,inputs:[],outputs:[]});
}
function noteNodeHTML(n,ghost=false){
 const layout=FactoryModel.nodeLayout(ghost?{...n,heightCells:measureNoteLines(n)}:n);
 return uiText("<article class=\"node note-node {0}\" {1} style=\"left:{2}px;top:{3}px;width:{4}px;height:{5}px;--node-tint:{6}33\"><textarea class=\"note-text\" data-note-text=\"{7}\" style=\"color:{8};text-align:{9}\" readonly tabindex=\"-1\" aria-label=\"Надпись. Двойной клик — редактировать\" maxlength=\"10000\" spellcheck=\"false\">{10}</textarea></article>", [!ghost&&selected.has(n.id)?'selected':'', ghost?'':`data-node="${esc(n.id)}" data-note-area`, n.x, n.y, layout.width, layout.height, n.color||'#888888', esc(n.id), n.textColor, n.align, esc(n.text)]);
}
function measureNoteLines(n){
 const hardLines=Math.max(1,String(n.text||'').replace(/\r\n?/g,'\n').split('\n').length);
 if(!document.body?.appendChild)return hardLines;
 const mirror=document.createElement('div');Object.assign(mirror.style,{position:'fixed',left:'-100000px',top:'0',width:((n.widthCells||12)*GRID)+'px',boxSizing:'border-box',padding:'0 6px',border:'0',fontFamily:'"Exo 2",Segoe UI,sans-serif',fontSize:'18px',fontWeight:'400',lineHeight:GRID+'px',whiteSpace:'pre-wrap',overflowWrap:'anywhere',minHeight:GRID+'px',height:'auto',visibility:'hidden',pointerEvents:'none'});
 mirror.textContent=(n.text||'')+'\u200b';document.body.appendChild(mirror);
 try{return Math.min(10000,Math.max(hardLines,Math.round(mirror.getBoundingClientRect().height/GRID)));}finally{mirror.remove();}
}
function resizeNotes(){
 for(const n of state.nodes.filter(n=>n.kind==='note')){const el=nodeElement(n.id),field=el?.querySelector('.note-text');if(!field)continue;
  n.heightCells=measureNoteLines(n);el.style.height=n.heightCells*GRID+'px';field.style.height='100%';
 }
}
function beginNoteEdit(id){const field=nodeElement(id)?.querySelector('.note-text');if(!field)return;field.readOnly=false;field.tabIndex=0;field.focus();}
function openNoteSettings(id){
 const n=state.nodes.find(n=>n.id===id&&n.kind==='note');if(!n)return;noteEditId=id;
 $('#note-content').value=n.text;$('#note-text-color').value=n.textColor;$('#note-background-color').value=n.color||'#888888';$('#note-align').value=n.align;$('#note-width').value=n.widthCells;$('#note-dialog').showModal();
}
const editorDialogs=['preview-data-dialog','fuel-source-dialog','variable-dialog','port-transport-dialog','transport-profile-dialog','consumers-dialog','passive-dialog','machine-type-dialog','recipe-machine-dialog','public-library-dialog','help','file-menu','connection-create-dialog','note-dialog','script-dialog','icon-dialog','metadata-dialog','resources-dialog','recipe-editor-dialog','canvas-dialog','node-type-dialog','recipe-save-dialog','portal-dialog','portal-related-dialog','confirm-dialog'];
function hasEditorDialog(){return editorDialogs.some(id=>$('#'+id).open);}
function moveView(dt){
 if(!viewKeys.size)return;const x=(viewKeys.has('KeyA')?1:0)-(viewKeys.has('KeyD')?1:0),y=(viewKeys.has('KeyW')?1:0)-(viewKeys.has('KeyS')?1:0),scale=500*dt/(x&&y?Math.SQRT2:1);
 state.view.x+=x*scale;state.view.y+=y*scale;transform();drawWires();if(brush)updateBrush();if(connection)connection.cursor=worldPoint(lastPointer);
}
function viewTick(time){
 viewFrame=null;if(!viewKeys.size)return;if(isEditable(document.activeElement)||hasEditorDialog()){stopViewMovement();return;}
 moveView(Math.min(.05,viewTime===null?1/60:(time-viewTime)/1000));viewTime=time;viewFrame=window.requestAnimationFrame(viewTick);
}
function startViewMovement(code){viewKeys.add(code);if(typeof window.requestAnimationFrame==='function'){if(viewFrame===null)viewFrame=window.requestAnimationFrame(viewTick);}else moveView(1/60);}
function stopViewMovement(persist=true){const moved=viewKeys.size>0;viewKeys.clear();viewTime=null;if(viewFrame!==null&&window.cancelAnimationFrame)window.cancelAnimationFrame(viewFrame);viewFrame=null;if(moved&&persist)save();}
function resetEditorSession(){selectionClipboard=null;clearLinkedNodeDialog();stopViewMovement(false);resetEditorHistory();}
function initializeEditor(){
 $('#connection-create-close').onclick=clearLinkedNodeDialog;$('#connection-create-dialog').addEventListener('close',()=>{pendingLink=null;});
 $('#connection-utility-node').onclick=()=>pendingLink&&createLinkedNode(null,pendingLink.side==='outputs'?'source':'sink');
 $('#connection-recipe-search').oninput=renderLinkedRecipes;$('#connection-new-node').onclick=()=>openLinkedTypePicker();
 $('#connection-recipes').addEventListener('click',e=>{const b=e.target.closest('[data-link-recipe]');if(b)openLinkedTypePicker(b.dataset.linkRecipe);});
 $('#add-note').onclick=createNote;$('#note-close').onclick=()=>$('#note-dialog').close();
 $('#note-form').onsubmit=e=>{e.preventDefault();try{const n=state.nodes.find(n=>n.id===noteEditId);if(!n)return;const candidate={...n,text:$('#note-content').value,textColor:$('#note-text-color').value,color:$('#note-background-color').value,align:$('#note-align').value,widthCells:Number($('#note-width').value)};FactorySemantics.validateNode(candidate);Object.assign(n,candidate);render();save();$('#note-dialog').close();}catch(err){notifyError(err.message);}};
 $('#nodes').addEventListener('input',e=>{if(!e.target.dataset.noteText)return;const n=state.nodes.find(n=>n.id===e.target.dataset.noteText);if(!n)return;n.text=e.target.value;resizeNotes();save();});
 $('#nodes').addEventListener('focusout',e=>{if(e.target.dataset.noteText){e.target.readOnly=true;e.target.tabIndex=-1;}});
 $('#nodes').addEventListener('keydown',e=>{if(e.target.dataset.noteText&&e.key==='Escape'){e.preventDefault();e.stopPropagation();e.target.blur();}});
 window.addEventListener('focusout',()=>undoHistory.breakGroup());
 window.addEventListener('keyup',e=>{if(viewKeys.delete(e.code)&&!viewKeys.size){viewTime=null;if(viewFrame!==null&&window.cancelAnimationFrame)window.cancelAnimationFrame(viewFrame);viewFrame=null;save();}});
 window.addEventListener('blur',()=>stopViewMovement());
 if(document.fonts?.ready)document.fonts.ready.then(()=>resizeNotes());
}
