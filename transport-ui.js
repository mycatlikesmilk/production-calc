let transportProfileDraft=null,transportProfileEditId=null,portTransportTarget=null,transportProfileFromPort=false;
function transportIcon(){return typeof FactoryUIIcons!=='undefined'?FactoryUIIcons.html('transport'):'↔';}
function transportChoice(value){const ids=value.startsWith('subtype:')?JSON.parse(value.slice(8)):[value,null],profile=availableLibrary().transports?.find(p=>p.id===ids[0]),variant=profile?.subtypes?.find(s=>s.id===ids[1]);return {profile,variant};}
function transportChoiceValue(id,subtypeId){return subtypeId?'subtype:'+JSON.stringify([id,subtypeId]):id;}
function resolveTransport(row){
 if(!row.transport)return null;const saved=row.transport,lib=availableLibrary(true),id=lib.transportAliases?.[saved.profileId]||saved.profileId,profile=lib.transports?.find(p=>p.id===id);
 const variant=profile?.subtypes?.find(s=>s.id===saved.subtypeId)||(saved.subtypeName?profile?.subtypes?.find(s=>FactoryLibrary.key(s.name)===FactoryLibrary.key(saved.subtypeName)):null);
 return {capacity:saved.overrideCapacity??(saved.subtypeId&&!variant?saved.capacity:variant?.rate??profile?.rate??saved.capacity),name:(profile?.name||saved.profileName||uiText('Свой транспорт'))+(variant?' · '+variant.name:''),icon:variant?.icon||profile?.icon};
}
function transportCounts(row,key){const config=resolveTransport(row),entry=calculation?.[key]?.[row.id],machines=calculation?.machineCounts?.[entry?.node]??1;return config&&entry?{...FactoryPlanning.devices(entry.actualRate,entry.rate,config.capacity,machines),...config}:null;}
function transportButton(n,row,key,compact=false){
 const counts=transportCounts(row,key),label=counts?number(counts.actual)+' / '+number(counts.planned):'—';
 const title=counts?uiText('Перемещение: {0}. Манипуляторов на одно здание для текущего потока: {1}, для полной загрузки: {2}.',[counts.name,counts.actual,counts.planned]):uiText('Перемещение предмета: настроить транспорт');
 return '<button type="button" class="port-transport '+(compact?'compact-transport':'')+'" data-transport-row="'+esc(row.id)+'" data-transport-node="'+esc(n.id)+'" title="'+esc(title)+'" aria-label="'+esc(title)+'">'+(counts?.icon?iconHTML(counts.icon):transportIcon())+'<span>'+label+'</span></button>';
}
function renderTransportIndicators(n){
 for(const side of ['inputs','outputs'])for(const row of n[side])for(const button of document.querySelectorAll('[data-transport-row="'+CSS.escape(row.id)+'"]')){
  const temp=document.createElement('div');temp.innerHTML=transportButton(n,row,side,button.classList.contains('compact-transport'));const next=temp.firstElementChild;if(next){button.innerHTML=next.innerHTML;button.title=next.title;button.setAttribute('aria-label',next.getAttribute('aria-label'));}
 }
}
function refreshPortTransportOptions(){const lib=availableLibrary();
 $('#port-transport-profile').innerHTML='<option value="">'+uiText('Без ограничений')+'</option><option value="custom">'+uiText('Свой транспорт')+'</option>'+(lib.transports||[]).map(p=>(!p.abstract?'<option value="'+esc(p.id)+'" '+optionIcon(p.icon)+'>'+esc(p.name)+'</option>':'')+(p.subtypes||[]).map(s=>'<option value="'+esc(transportChoiceValue(p.id,s.id))+'" '+optionIcon(s.icon||p.icon)+'>'+esc(p.name+' · '+s.name)+'</option>').join('')).join('');
}
function openPortTransport(nodeId,rowId){
 const n=state.nodes.find(n=>n.id===nodeId),row=[...(n?.inputs||[]),...(n?.outputs||[])].find(r=>r.id===rowId);if(!row)return;
 portTransportTarget={nodeId,rowId};const config=resolveTransport(row),lib=availableLibrary(),profileId=availableLibrary(true).transportAliases?.[row.transport?.profileId]||row.transport?.profileId;
 $('#port-transport-title').textContent=uiText('Перемещение предмета')+': '+row.item;
 refreshPortTransportOptions();
 const profile=lib.transports?.find(p=>p.id===profileId),variant=profile?.subtypes?.find(s=>s.id===row.transport?.subtypeId||row.transport?.subtypeName&&FactoryLibrary.key(s.name)===FactoryLibrary.key(row.transport.subtypeName));
 $('#port-transport-profile').value=config?(profile&&(variant||!profile.abstract)?transportChoiceValue(profileId,variant?.id):'custom'):'';
 $('#port-transport-speed').value=config?Number((config.capacity*(state.unit==='m'?60:1)).toPrecision(12)):'';$('#port-transport-unit').value=state.unit;$('#port-transport-unit').dataset.previousUnit=state.unit;
 updatePortTransportFields();$('#port-transport-dialog').showModal();
}
function updatePortTransportFields(){const enabled=!!$('#port-transport-profile').value;$('#port-transport-rate-field').hidden=!enabled;$('#port-transport-speed').required=enabled;$('#port-transport-speed').disabled=!enabled;$('#port-transport-unit').disabled=!enabled;$('#port-transport-save-profile').hidden=$('#port-transport-profile').value!=='custom';}
document.querySelector('#port-transport-profile').onchange=e=>{const {profile,variant}=transportChoice(e.target.value);if(profile)$('#port-transport-speed').value=(variant?.rate??profile.rate)*($('#port-transport-unit').value==='m'?60:1);$('#port-transport-speed').dataset.stagedFormula='null';updatePortTransportFields();};
document.querySelector('#port-transport-unit').onchange=e=>{const old=e.target.dataset.previousUnit||state.unit,value=Number($('#port-transport-speed').value);$('#port-transport-speed').value=Number((value*(old==='m'?1/60:1)*(e.target.value==='m'?60:1)).toPrecision(12));e.target.dataset.previousUnit=e.target.value;};
document.querySelector('#port-transport-close').onclick=()=>$('#port-transport-dialog').close();
document.querySelector('#port-transport-form').onsubmit=e=>{e.preventDefault();try{
 const n=state.nodes.find(n=>n.id===portTransportTarget?.nodeId),row=[...(n?.inputs||[]),...(n?.outputs||[])].find(r=>r.id===portTransportTarget?.rowId);if(!row)return;
 const selectedProfile=$('#port-transport-profile').value;
 if(!selectedProfile)delete row.transport;
 else{const capacity=Number($('#port-transport-speed').value)/($('#port-transport-unit').value==='m'?60:1);FactoryPlanning.devices(0,0,capacity);if(capacity>1e12)throw Error(uiText('Некорректная скорость перемещения'));const {profile,variant}=transportChoice(selectedProfile);if(profile?.abstract&&!variant)throw Error(uiText('Для этого типа необходимо выбрать подтип'));const rate=variant?.rate??profile?.rate;row.transport={capacity,...(profile?{profileId:profile.id,profileName:profile.name,...(variant?{subtypeId:variant.id,subtypeName:variant.name}:{}),...(Math.abs(rate-capacity)>Math.max(1e-10,rate*1e-10)?{overrideCapacity:capacity}:{})}:{})};}
 $('#port-transport-dialog').close();render();save();
 }catch(err){notifyError(err.message);}};
function renderTransportLibrary(query){
 $('#library-description').textContent=uiText('Производительность одного устройства. Профили можно выбирать отдельно для каждого входа и выхода.');
 $('#library-list').innerHTML=(state.library.transports||[]).filter(p=>(p.name+' '+(p.subtypes||[]).map(s=>s.name).join(' ')).toLowerCase().includes(query)).map(p=>'<article class="recipe-card"><strong class="recipe-card-title">'+iconHTML(p.icon)+'<span>'+esc(p.name)+'</span></strong><p>'+fmt(p.rate)+' '+uiText('шт')+'/'+unit()+(p.abstract?' · '+uiText('Только подтип'):'')+'</p>'+(p.subtypes||[]).map(s=>'<small class="transport-variant-summary">'+iconHTML(s.icon)+' '+esc(s.name)+' · '+fmt(s.rate)+' /'+unit()+'</small>').join('')+'<div><button data-edit-transport="'+esc(p.id)+'">'+uiText('Изменить')+'</button><button data-delete-transport="'+esc(p.id)+'">'+uiText('Удалить')+'</button></div></article>').join('')||'<p class="library-empty">'+uiText('Нет транспортных профилей')+'</p>';
}
function renderTransportProfileIcon(){$('#transport-profile-icon').innerHTML=iconHTML(transportProfileDraft?.icon)||uiText('Выбрать иконку');}
function renderTransportSubtypes(){
 const factor=$('#transport-profile-unit').value==='m'?60:1;
 $('#transport-subtypes-list').innerHTML=(transportProfileDraft?.subtypes||[]).map(s=>'<div class="transport-subtype-row"><button type="button" data-transport-subtype-icon="'+esc(s.id)+'" title="'+uiText('Иконка подтипа')+'">'+(iconHTML(s.icon)||(typeof FactoryUIIcons!=='undefined'?FactoryUIIcons.html('imageEdit'):'◇'))+'</button><label>'+uiText('Название подтипа')+'<input data-transport-subtype="'+esc(s.id)+'" data-transport-subtype-field="name" value="'+esc(s.name)+'" maxlength="80" required></label><label>'+uiText('Производительность одного устройства')+'<input type="number" min="0.000000000001" max="60000000000000" step="any" required data-transport-subtype="'+esc(s.id)+'" data-transport-subtype-field="rate" value="'+s.rate*factor+'"></label><button type="button" data-remove-transport-subtype="'+esc(s.id)+'" aria-label="'+uiText('Удалить подтип')+'">×</button></div>').join('');
}
document.querySelector('#transport-subtype-add').onclick=()=>{if(!transportProfileDraft)return;transportProfileDraft.subtypes??=[];if(transportProfileDraft.subtypes.length>=100)return notifyError(uiText('Максимум 100 подтипов'));transportProfileDraft.subtypes.push({id:uid(),name:'',rate:Number($('#transport-profile-speed').value)/($('#transport-profile-unit').value==='m'?60:1)||1});renderTransportSubtypes();};
document.querySelector('#transport-subtypes-list').addEventListener('input',e=>{const s=transportProfileDraft?.subtypes?.find(s=>s.id===e.target.dataset.transportSubtype);if(s){const key=e.target.dataset.transportSubtypeField;s[key]=key==='rate'?Number(e.target.value)/($('#transport-profile-unit').value==='m'?60:1):e.target.value;}});
document.querySelector('#transport-subtypes-list').addEventListener('click',e=>{const icon=e.target.closest('[data-transport-subtype-icon]');if(icon)return openIconEditor({kind:'transport-subtype-draft',id:icon.dataset.transportSubtypeIcon});const remove=e.target.closest('[data-remove-transport-subtype]');if(remove){transportProfileDraft.subtypes=transportProfileDraft.subtypes.filter(s=>s.id!==remove.dataset.removeTransportSubtype);renderTransportSubtypes();}});
function openTransportProfile(id=null){
 transportProfileFromPort=false;
 const saved=state.library.transports?.find(p=>p.id===id);if(id&&!saved)return;transportProfileEditId=id;transportProfileDraft=saved?structuredClone(saved):{id:uid(),name:'',rate:1};
 $('#transport-profile-name').value=transportProfileDraft.name;$('#transport-profile-speed').value=transportProfileDraft.rate*(state.unit==='m'?60:1);$('#transport-profile-unit').value=state.unit;$('#transport-profile-unit').dataset.previousUnit=state.unit;$('#transport-profile-abstract').checked=!!transportProfileDraft.abstract;renderTransportProfileIcon();renderTransportSubtypes();$('#transport-profile-dialog').showModal();
}
document.querySelector('#library-transport-new').onclick=()=>openTransportProfile();
document.querySelector('#port-transport-save-profile').onclick=()=>{const speed=$('#port-transport-speed');if(!speed.reportValidity())return;openTransportProfile();transportProfileFromPort=true;$('#transport-profile-speed').value=speed.value;$('#transport-profile-unit').value=$('#port-transport-unit').value;$('#transport-profile-unit').dataset.previousUnit=$('#port-transport-unit').value;$('#transport-profile-name').focus();};
document.querySelector('#transport-profile-close').onclick=()=>$('#transport-profile-dialog').close();
document.querySelector('#transport-profile-icon').onclick=()=>openIconEditor({kind:'transport-draft'});
document.querySelector('#transport-profile-unit').onchange=e=>{const old=e.target.dataset.previousUnit||state.unit;$('#transport-profile-speed').value=Number((Number($('#transport-profile-speed').value)*(old==='m'?1/60:1)*(e.target.value==='m'?60:1)).toPrecision(12));e.target.dataset.previousUnit=e.target.value;renderTransportSubtypes();};
document.querySelector('#transport-profile-form').onsubmit=e=>{e.preventDefault();try{
 if(!transportProfileDraft)return;const profile={...transportProfileDraft,name:$('#transport-profile-name').value.trim(),abstract:$('#transport-profile-abstract').checked,rate:Number($('#transport-profile-speed').value)/($('#transport-profile-unit').value==='m'?60:1)},rows=[...(state.library.transports||[]).filter(p=>p.id!==transportProfileEditId),profile];
 state.library.transports=FactoryLibrary.normalizeTransports(rows);transportProfileDraft=null;$('#transport-profile-dialog').close();render();renderLibrary();save();if(transportProfileFromPort){refreshPortTransportOptions();$('#port-transport-profile').value=availableLibrary(true).transportAliases?.[profile.id]||profile.id;$('#port-transport-speed').value=profile.rate*($('#port-transport-unit').value==='m'?60:1);$('#port-transport-speed').dataset.stagedFormula='null';updatePortTransportFields();transportProfileFromPort=false;}
 }catch(err){notifyError(err.message);}};
document.querySelector('#library-list').addEventListener('click',e=>{
 const edit=e.target.closest('[data-edit-transport]');if(edit){openTransportProfile(edit.dataset.editTransport);return;}
 const remove=e.target.closest('[data-delete-transport]');if(remove){const id=remove.dataset.deleteTransport,aliases=availableLibrary(true).transportAliases||{};for(const n of FactoryContainers.allNodes(projectNodes()))for(const row of [...n.inputs,...n.outputs])if(row.transport&&(row.transport.profileId===id||aliases[row.transport.profileId]===id)){const config=resolveTransport(row);const formula=row.transport.formulas?.overrideCapacity||row.transport.formulas?.capacity;row.transport={capacity:config.capacity,...(formula?{formulas:{capacity:formula}}:{})};}state.library.transports=(state.library.transports||[]).filter(p=>p.id!==id);render();renderLibrary();save();}
});
function fitMachineCount(id,recursive=false){try{
 const n=state.nodes.find(n=>n.id===id);if(!n||n.kind)return;const root=refreshProject(),flat=FactoryContainers.flatten(root.nodes,root.edges),fullLoadTarget=!!n.outputs.length&&!n.outputs.some(row=>(row.requirement||0)>0)&&!FactoryPlanning.hasConsumer(flat.nodes,flat.edges,id);if(recursive||fullLoadTarget){const originals=FactoryContainers.allNodes(root.nodes),counts=Object.fromEntries(originals.filter(v=>!v.kind).map(v=>[v.id,v.machines])),changes=FactoryPlanning.fitChain(flat.nodes,flat.edges,id,counts,availableLibrary(true),{fullLoadTarget});for(const change of changes){const node=originals.find(v=>v.id===change.id);node.machines=change.count;node.calculationMode=change.calculationMode;if(node.formulas&&change.fitted!==false)delete node.formulas.machines;}render();save();toast(uiText('Пересчитано узлов: {0}',[changes.length]));return;}const result=FactoryPlanning.fit(flat.nodes,flat.edges,id,n.machines,availableLibrary(true),calculation);
 if(result.count<=1e-9){toast(uiText('Потребность уже покрыта другими источниками'));return;}
 const count=Math.ceil(result.count-1e-8);if(count<.001||count>1e9)throw Error(uiText('Необходимое число машин вне допустимого диапазона'));
 if(n.formulas)delete n.formulas.machines;n.machines=count;render();save();toast(uiText('Количество машин: {0}',[number(count)]));
 }catch(err){notifyError(err.message);}}
