// Editors for machine operation costs and independent global income.
let consumerEditor=null,passiveEditId=null;
const consumptionUnitOptions=(energy=false,selected='')=>(energy?['J','kJ','MJ','GJ','TJ','PJ','EJ']:['W','kW','MW','GW','TW','PW','EW']).map(u=>'<option value="'+u+'" '+(u===selected?'selected':'')+'>'+u+'</option>').join('');
function syncFuelSource(n){
 const definition=n.fuelItem?availableLibrary(true).items.find(i=>i.fuel&&FactoryLibrary.key(i.name)===FactoryLibrary.key(n.fuelItem)):null;
 if(n.fuelItem&&!definition)n.fuelItem=null;
 n.fuelSourceMode=n.fuelSourceMode==='power'?'power':'item';if(definition)n.fuelEnergy=definition.fuel.energy;
 n.outputs[0].item=definition?.name||'Fuel';
 n.outputs[0].virtualFuel=definition?structuredClone(definition.fuel):{energy:n.fuelEnergy||1e6,categories:[],universal:true};
 FactorySemantics.validateNode(n);
}
function createFuelSource(){
 const n={id:uid(),kind:'source',fuelSource:true,fuelSourceMode:'item',name:'Fuel source',sourceMode:'demand',fuelEnergy:1e6,fuelPower:1e6,seconds:1,machines:1,efficiency:100,x:0,y:0,inputs:[],outputs:[item('Fuel',1)]};
 syncFuelSource(n);takeCopy(n);
}
function fuelSourceKindSelect(n){return '<select class="fuel-source-kind" data-fuel-source-kind="'+esc(n.id)+'" aria-label="'+uiText('Вид источника')+'"><option value="item" '+(n.fuelSourceMode!=='power'?'selected':'')+'>'+uiText('Топливо')+'</option><option value="power" '+(n.fuelSourceMode==='power'?'selected':'')+'>'+uiText('Энергия')+'</option></select>';}
function changeFuelSourceKind(n,mode){const previous=n.fuelSourceMode;n.fuelSourceMode=mode==='power'?'power':'item';if(previous!==n.fuelSourceMode)n.sourceMode=n.fuelSourceMode==='power'?'fixed':'demand';syncFuelSource(n);}
function fuelSourceHTML(n,ghost=false){
 const power=n.fuelSourceMode==='power',eu=n.fuelEnergyUnit||FactoryConsumption.measure(n.fuelEnergy,'J').unit,pu=n.fuelPowerUnit||FactoryConsumption.power(n.fuelPower).unit;
 const field=(key,label,unit,energy)=>'<label class="fuel-source-value"><span>'+uiText(label)+'</span><input type="number" min="0.000000001" max="'+(energy?1e18:1e15)/FactoryConsumption.units[unit]+'" step="any" data-fuel-source-node="'+esc(n.id)+'" data-fuel-source-field="'+key+'" data-fuel-unit="'+unit+'" value="'+n[key]/FactoryConsumption.units[unit]+'" aria-label="'+uiText(energy?'Энергия единицы топлива':'Мощность источника топлива')+'"><select data-fuel-source-node="'+esc(n.id)+'" data-fuel-source-unit="'+key+'Unit">'+consumptionUnitOptions(energy,unit)+'</select></label>';
 const item='<div class="ingredient-title">'+itemStatusDot(n.outputs[0])+itemIconSlot(n.outputs[0])+'<select data-fuel-source-item="'+esc(n.id)+'" aria-label="'+uiText('Топливо')+'"><option value="">'+uiText('Условное топливо')+'</option>'+availableLibrary(true).items.filter(i=>i.fuel).map(i=>'<option value="'+esc(i.name)+'" '+optionIcon(i.icon)+' '+(i.name===n.fuelItem?'selected':'')+'>'+esc(i.name)+'</option>').join('')+'</select></div>';
 const body=power?'<div class="fuel-source-mode">'+utilityModeButton(n)+'<span>'+uiText(n.sourceMode==='demand'?'По потребности':'Заданная мощность')+'</span></div>'+(n.sourceMode==='demand'?'':field('fuelPower','Мощность',pu,false)):item+(n.fuelItem?'':field('fuelEnergy','Энергия',eu,true));
 return '<article class="node utility-node fuel-source-node '+(!ghost&&selected.has(n.id)?'selected':'')+'" '+(ghost?'':'data-node="'+esc(n.id)+'"')+' style="left:'+n.x+'px;top:'+n.y+'px;width:168px;height:144px"><div class="utility-head"><strong>'+FactoryUIIcons.html(power?'energy':'fuel')+'<span>'+uiText(power?'Энергия':'Топливо')+'</span></strong><output data-fuel-source-power="'+esc(n.id)+'"></output><button type="button" data-fuel-source-settings="'+esc(n.id)+'" title="'+uiText('Настройки источника топлива')+'">'+FactoryUIIcons.html('settings')+'</button><button data-delete-node="'+esc(n.id)+'" aria-label="'+uiText('Удалить узел')+'">×</button></div><div class="fuel-source-body">'+fuelSourceKindSelect(n)+body+'<div class="fuel-source-summary" data-fuel-source-summary="'+esc(n.id)+'"></div></div><button class="port output" data-port="'+esc(n.outputs[0].id)+'" data-type="output" aria-label="'+uiText('Выход топлива')+'"></button></article>';
}
let fuelSourceDraft=null;
function renderFuelSourceEditor(){
 const n=fuelSourceDraft;if(!n)return;const eu=n.fuelEnergyUnit||FactoryConsumption.measure(n.fuelEnergy,'J').unit,pu=n.fuelPowerUnit||FactoryConsumption.power(n.fuelPower).unit;
 const field=(key,label,unit,energy)=>'<label class="metadata-field">'+uiText(label)+'<span class="fuel-source-value editor-fuel-value"><input type="number" min="0.000000001" max="'+(energy?1e18:1e15)/FactoryConsumption.units[unit]+'" step="any" required data-fuel-source-field="'+key+'" data-fuel-unit="'+unit+'" value="'+n[key]/FactoryConsumption.units[unit]+'" '+(energy&&n.fuelItem?'readonly':'')+'><select data-fuel-source-unit="'+key+'Unit">'+consumptionUnitOptions(energy,unit)+'</select></span></label>';
 document.querySelector('#fuel-source-fields').innerHTML=fuelSourceKindSelect(n)+(n.fuelSourceMode==='power'?'<label class="metadata-field">'+uiText('Режим подачи')+'<select data-fuel-source-mode><option value="fixed" '+(n.sourceMode!=='demand'?'selected':'')+'>'+uiText('Заданная мощность')+'</option><option value="demand" '+(n.sourceMode==='demand'?'selected':'')+'>'+uiText('По потребности')+'</option></select></label>'+(n.sourceMode==='demand'?'':field('fuelPower','Мощность подачи',pu,false)):(n.fuelItem?'':field('fuelEnergy','Энергия одной единицы топлива',eu,true))+'<p class="metadata-note">'+uiText('Расход топлива рассчитывается по мощности подключённых потребителей.')+'</p>');
 decorateUI();
}
function openFuelSourceEditor(id){const n=state.nodes.find(n=>n.id===id);if(!n?.fuelSource)return;fuelSourceDraft=structuredClone(n);renderFuelSourceEditor();document.querySelector('#fuel-source-dialog').showModal();}
 document.querySelector('#nodes').addEventListener('click',e=>{const b=e.target.closest('[data-fuel-source-settings]');if(b)openFuelSourceEditor(b.dataset.fuelSourceSettings);});
 document.querySelector('#fuel-source-close').onclick=()=>document.querySelector('#fuel-source-dialog').close();
 document.querySelector('#fuel-source-dialog').addEventListener('close',()=>{fuelSourceDraft=null;});
 document.querySelector('#fuel-source-fields').addEventListener('input',e=>{const t=e.target;if(!fuelSourceDraft||!t.dataset.fuelSourceField||t.type!=='number'||t.readOnly||!t.checkValidity())return;fuelSourceDraft[t.dataset.fuelSourceField]=Number(t.value)*FactoryConsumption.units[t.dataset.fuelUnit];});
 document.querySelector('#fuel-source-fields').addEventListener('change',e=>{if(!fuelSourceDraft)return;const t=e.target;if(t.dataset.fuelSourceKind!==undefined){changeFuelSourceKind(fuelSourceDraft,t.value);renderFuelSourceEditor();return;}if(t.dataset.fuelSourceUnit){fuelSourceDraft[t.dataset.fuelSourceUnit]=t.value;renderFuelSourceEditor();}if(t.dataset.fuelSourceMode!==undefined){fuelSourceDraft.sourceMode=t.value;renderFuelSourceEditor();}});
 // Enter numeric-expression mode before the browser places the caret at the click.
 function focusFuelSourceNumber(e){
  const t=e.target;if(e.button===0&&t instanceof HTMLInputElement&&t.dataset.fuelSourceField&&!t.readOnly&&document.activeElement!==t)t.focus({preventScroll:true});
 }
 document.querySelector('#fuel-source-fields').addEventListener('pointerdown',focusFuelSourceNumber,true);
 document.querySelector('#nodes').addEventListener('pointerdown',focusFuelSourceNumber,true);
 function scrollFuelSourceNumber(e){
  const t=e.target;if(!(t instanceof HTMLInputElement)||!t.dataset.fuelSourceField||t.readOnly||document.activeElement!==t||!e.deltaY)return;
  const owner=t.closest('#fuel-source-fields')?fuelSourceDraft:state.nodes.find(n=>n.id===t.dataset.fuelSourceNode);if(!owner)return;
  e.preventDefault();e.stopPropagation();let value;try{value=FactoryArithmetic.evaluate(t.value,window.FactoryFormulaFields?.resolve);}catch{return;}if(!Number.isFinite(value))return;
  const next=Math.max(Number(t.min||0),Math.min(Number(t.max||Infinity),roundedInputValue(value+(e.deltaY<0?1:-1)))),candidate=structuredClone(owner);
  candidate[t.dataset.fuelSourceField]=next*FactoryConsumption.units[t.dataset.fuelUnit];
  try{syncFuelSource(candidate);}catch{return;}Object.assign(owner,candidate);t.value=String(next);t.setCustomValidity('');window.FactoryFormulaFields?.write(t,String(next));window.FactoryFormulaFields?.decorate();
  if(owner!==fuelSourceDraft){recalculate();save();}
 }
 document.querySelector('#fuel-source-fields').addEventListener('wheel',scrollFuelSourceNumber,{passive:false});
 document.querySelector('#nodes').addEventListener('wheel',scrollFuelSourceNumber,{passive:false});
 document.querySelector('#fuel-source-form').onsubmit=e=>{e.preventDefault();if(!fuelSourceDraft)return;try{syncFuelSource(fuelSourceDraft);const n=state.nodes.find(n=>n.id===fuelSourceDraft.id);if(!n)return;Object.assign(n,fuelSourceDraft);document.querySelector('#fuel-source-dialog').close();render();save();}catch(err){notifyError(err.message);}};
function renderFuelSource(n){
 const entry=calculation.outputs[n.outputs[0].id],power=document.querySelector('[data-fuel-source-power="'+CSS.escape(n.id)+'"]'),summary=document.querySelector('[data-fuel-source-summary="'+CSS.escape(n.id)+'"]');
 if(power){power.title=n.fuelSourceMode==='power'?measureBaseText(entry?.actualRate||0,'W'):'';power.textContent=n.fuelSourceMode==='power'?resourceFormat(entry?.actualRate||0,'J'):fmt(entry?.sent||0)+'/'+unit();}
 if(!summary)return;
 if(n.fuelSourceMode!=='power'){summary.title=measureBaseText((entry?.sent||0)*n.outputs[0].virtualFuel.energy,'W');summary.textContent=uiText('Потребление: {0}',[resourceFormat((entry?.sent||0)*n.outputs[0].virtualFuel.energy,'J')]);return;}
 const root=projectRoot(),flat=FactoryContainers.flatten(root.nodes,root.edges),needed=FactoryIndicators.demands(flat.nodes,flat.edges,calculation)[n.outputs[0].id]||entry?.sent||0,capacity=entry?.actualRate||0,deficit=Math.max(0,FactoryModel.balancedDifference(needed,capacity)),surplus=Math.max(0,FactoryModel.balancedDifference(capacity,entry?.sent||0));
 summary.title=measureBaseText(deficit>1e-5?deficit:surplus,'W');
 const count=n.fuelPower>0?Math.ceil(Math.max(0,needed/n.fuelPower-1e-8)):0;
 summary.innerHTML=(n.sourceMode==='demand'?'':esc(uiText('Нужно источников: {0}',[count]))+'<br>')+esc(deficit>1e-5?uiText('Дефицит: {0}',[resourceFormat(deficit,'J')]):uiText('Излишек: {0}',[resourceFormat(surplus,'J')]));
}
document.querySelector('#add-fuel-source').onclick=createFuelSource;
document.querySelector('#nodes').addEventListener('change',e=>{
 const t=e.target,id=t.dataset.fuelSourceKind||t.dataset.fuelSourceItem||t.dataset.fuelSourceNode,n=state.nodes.find(n=>n.id===id);if(!n?.fuelSource)return;
 if(t.dataset.fuelSourceKind!==undefined){changeFuelSourceKind(n,t.value);render();save();}
 else if(t.dataset.fuelSourceItem!==undefined){n.fuelItem=t.value||null;if(n.fuelItem&&n.formulas)delete n.formulas.fuelEnergy;syncFuelSource(n);render();save();}
 else if(t.dataset.fuelSourceUnit){n[t.dataset.fuelSourceUnit]=t.value;render();save();}
});
document.querySelector('#nodes').addEventListener('input',e=>{
 const t=e.target;if(!t.dataset.fuelSourceField||t.type!=='number'||!t.checkValidity())return;
 const n=state.nodes.find(n=>n.id===t.dataset.fuelSourceNode);if(!n?.fuelSource||t.readOnly)return;
 const candidate=structuredClone(n);candidate[t.dataset.fuelSourceField]=Number(t.value)*FactoryConsumption.units[t.dataset.fuelUnit];
 try{syncFuelSource(candidate);}catch{return;}Object.assign(n,candidate);recalculate();save();
});
function syncFuelSink(n){
 const definition=n.fuelItem?availableLibrary(true).items.find(i=>i.fuel&&FactoryLibrary.key(i.name)===FactoryLibrary.key(n.fuelItem)):null;
 if(n.fuelItem&&!definition)n.fuelItem=null;
 if(n.fuelSinkMode==='item'&&definition)n.fuelEnergy=definition.fuel.energy;
 FactorySemantics.validateNode(n);
}
function createFuelSink(){
 const n={id:uid(),kind:'sink',fuelSink:true,fuelSinkMode:'power',sinkMode:'limited',name:'Fuel sink',fuelPower:1e6,fuelRate:1,fuelEnergy:1e6,seconds:1,machines:1,efficiency:100,x:0,y:0,inputs:[item('Fuel',1)],outputs:[]};
 syncFuelSink(n);takeCopy(n);
}
function fuelSinkHTML(n,ghost=false){
 const mode=n.fuelSinkMode||'power',row=n.inputs[0],pu=n.fuelPowerUnit||FactoryConsumption.power(n.fuelPower).unit,eu=n.fuelEnergyUnit||FactoryConsumption.measure(n.fuelEnergy,'J').unit;
 const field=(key,label,dimension,unit)=>'<label class="fuel-source-value"><span>'+uiText(label)+'</span><input type="number" min="0.000000001" max="'+(dimension==='J'?1e18:1e15)/FactoryConsumption.units[unit]+'" step="any" data-fuel-sink-node="'+esc(n.id)+'" data-fuel-sink-field="'+key+'" data-fuel-unit="'+unit+'" value="'+n[key]/FactoryConsumption.units[unit]+'" aria-label="'+uiText(label)+'"><select data-fuel-sink-node="'+esc(n.id)+'" data-fuel-sink-unit="'+key+'Unit">'+consumptionUnitOptions(dimension==='J',unit)+'</select></label>';
 const rate='<label class="fuel-source-value fuel-sink-rate"><span>'+uiText('Расход')+'</span><input type="number" min="0.000000001" max="1000000000" step="any" data-fuel-sink-node="'+esc(n.id)+'" data-fuel-sink-field="fuelRate" value="'+n.fuelRate*(state.unit==='m'?60:1)+'" aria-label="'+uiText('Расход топлива в штуках')+'"><span>/'+unit()+'</span></label>';
 const itemSelect='<select class="fuel-source-kind" data-fuel-sink-item="'+esc(n.id)+'" aria-label="'+uiText('Предмет топлива')+'"><option value="">'+uiText('Выберите топливо')+'</option>'+availableLibrary(true).items.filter(i=>i.fuel).map(i=>'<option value="'+esc(i.name)+'" '+optionIcon(i.icon)+' '+(i.name===n.fuelItem?'selected':'')+'>'+esc(i.name)+'</option>').join('')+'</select>';
 const all=n.sinkMode==='all',controls=mode==='power'?(all?'':field('fuelPower','Расход','W',pu)):mode==='item'?itemSelect+(all?'':rate):field('fuelEnergy','Энергия','J',eu)+(all?'':rate);
 const toggle='<div class="fuel-sink-mode">'+utilityModeButton(n)+'<span>'+uiText(all?'Поглощать всё':'Лимит')+'</span></div>';
 return '<article class="node utility-node fuel-sink-node '+(!ghost&&selected.has(n.id)?'selected':'')+'" '+(ghost?'':'data-node="'+esc(n.id)+'"')+' style="left:'+n.x+'px;top:'+n.y+'px;width:168px;height:168px"><div class="utility-head"><strong>'+FactoryUIIcons.html('fuelSink')+'<span>'+uiText('Поглотитель топлива')+'</span></strong><output data-fuel-sink-state="'+esc(n.id)+'"></output><button data-delete-node="'+esc(n.id)+'" aria-label="'+uiText('Удалить узел')+'">×</button></div><div class="fuel-sink-body"><select class="fuel-source-kind" data-fuel-sink-mode="'+esc(n.id)+'" aria-label="'+uiText('Режим поглощения топлива')+'"><option value="power" '+(mode==='power'?'selected':'')+'>'+uiText('Мощность')+'</option><option value="item" '+(mode==='item'?'selected':'')+'>'+uiText('Предмет')+'</option><option value="fuel" '+(mode==='fuel'?'selected':'')+'>'+uiText('Условное топливо')+'</option></select>'+toggle+controls+'<div class="fuel-sink-summary" data-fuel-sink-summary="'+esc(n.id)+'"></div></div><button class="port input" data-port="'+esc(row.id)+'" data-type="input" aria-label="'+uiText('Вход топлива')+'"></button></article>';
}
function renderFuelSink(n){
 const entry=calculation.inputs[n.inputs[0].id],stateEl=document.querySelector('[data-fuel-sink-state="'+CSS.escape(n.id)+'"]'),summary=document.querySelector('[data-fuel-sink-summary="'+CSS.escape(n.id)+'"]');
 if(!stateEl||!summary)return;
 if(isNodeDisabled(n)){stateEl.textContent=uiText('Отключён');summary.textContent='';return;}
 const required=entry?.energyRequired||0,received=entry?.energyReceived||0,missing=Math.max(0,FactoryModel.balancedDifference(required,received));
 stateEl.textContent=measureText(received,'W');stateEl.title=measureBaseText(received,'W')+' / '+measureBaseText(required,'W');
 summary.textContent=missing>1e-5?uiText('Нехватка: {0}',[measureText(missing,'W')]):uiText('Покрыто полностью');summary.title=stateEl.title;
}
document.querySelector('#add-fuel-sink').onclick=createFuelSink;
document.querySelector('#nodes').addEventListener('change',e=>{
 const t=e.target,id=t.dataset.fuelSinkMode||t.dataset.fuelSinkItem||t.dataset.fuelSinkNode;if(!id)return;
 const n=state.nodes.find(n=>n.id===id);if(!n?.fuelSink)return;
 if(t.dataset.fuelSinkMode!==undefined)n.fuelSinkMode=t.value;
 else if(t.dataset.fuelSinkItem!==undefined)n.fuelItem=t.value||null;
 else if(t.dataset.fuelSinkUnit)n[t.dataset.fuelSinkUnit]=t.value;
 else return;
 try{syncFuelSink(n);render();save();}catch(err){notifyError(err.message);render();}
});
document.querySelector('#nodes').addEventListener('input',e=>{
 const t=e.target;if(!t.dataset.fuelSinkField||t.type!=='number'||!t.checkValidity())return;
 const n=state.nodes.find(n=>n.id===t.dataset.fuelSinkNode);if(!n?.fuelSink)return;
 const candidate=structuredClone(n),factor=t.dataset.fuelUnit?FactoryConsumption.units[t.dataset.fuelUnit]:state.unit==='m'?1/60:1;
 candidate[t.dataset.fuelSinkField]=Number(t.value)*factor;
 try{syncFuelSink(candidate);}catch{return;}Object.assign(n,candidate);recalculate();save();
});
document.querySelector('#nodes').addEventListener('wheel',e=>{
 const t=e.target;if(!(t instanceof HTMLInputElement)||!t.dataset.fuelSinkField||document.activeElement!==t||!e.deltaY)return;
 const n=state.nodes.find(n=>n.id===t.dataset.fuelSinkNode);if(!n?.fuelSink)return;
 e.preventDefault();e.stopPropagation();const step=e.ctrlKey&&e.shiftKey?100:e.ctrlKey?10:e.shiftKey?.1:1,value=Number(t.value),next=Math.max(Number(t.min||0),Math.min(Number(t.max||Infinity),roundedInputValue(value+(e.deltaY<0?step:-step))));
 if(!Number.isFinite(next))return;t.value=String(next);t.dispatchEvent(new Event('input',{bubbles:true}));
},{passive:false});
function measureText(value,dimension='W'){const p=FactoryConsumption.measure(value,dimension);return number(p.value)+' '+p.unit;}
function measureBaseText(value,dimension='W'){return Number(value).toLocaleString(globalThis.FactoryI18n?.locale||'ru-RU',{maximumFractionDigits:12})+' '+dimension;}
function measureHTML(value,dimension='W'){return '<span class="measure-value" data-base-value="'+value+'" data-base-unit="'+dimension+'" title="'+esc(measureBaseText(value,dimension))+'">'+esc(measureText(value,dimension))+'</span>';}
function resourceFormatHTML(value,unit){return unit==='J'?measureHTML(value,'W'):unit==='W'?measureHTML(value,'W'):fmt(value);}
function resourceFormat(value,unit){if(unit==='J'||unit==='W')return measureText(value,'W');return fmt(value);}
function consumerOwner(){return consumerEditor?.subtypeId?machineTypeDraft?.subtypes.find(s=>s.id===consumerEditor.subtypeId):machineTypeDraft;}
function openConsumers(subtypeId=null){
 const owner=subtypeId?machineTypeDraft?.subtypes.find(s=>s.id===subtypeId):machineTypeDraft;if(!owner)return;
 consumerEditor={subtypeId,rows:structuredClone(owner.consumers??machineTypeDraft.consumers??[])};
 document.querySelector('#consumer-inherit-label').hidden=!subtypeId;document.querySelector('#consumer-inherit').checked=!!subtypeId&&owner.consumers===undefined;
 renderConsumers();document.querySelector('#consumers-dialog').showModal();
}
function renderConsumers(){
 const inherited=!!consumerEditor.subtypeId&&document.querySelector('#consumer-inherit').checked;
 document.querySelector('#consumer-rows').hidden=inherited;document.querySelector('#consumer-add').hidden=inherited;
 document.querySelector('#consumer-rows').innerHTML=consumerEditor.rows.map((c,i)=>{
  const power=c.kind==='fuel'||c.unit==='J',unit=power?FactoryConsumption.power(c.rate):{value:c.rate,unit:'s'};
  return '<section class="consumer-edit-row"><div class="consumer-row-heading"><select data-consumer-index="'+i+'" data-consumer-field="kind">'+[['resource','Глобальный ресурс'],['item','Предмет'],['fuel','Топливо']].map(([v,t])=>'<option value="'+v+'" '+(c.kind===v?'selected':'')+'>'+uiText(t)+'</option>').join('')+'</select><button type="button" data-consumer-remove="'+i+'" aria-label="'+uiText('Удалить')+'">×</button></div><label class="metadata-field">'+uiText('Название')+'<input data-consumer-index="'+i+'" data-consumer-field="name" value="'+esc(c.name)+'" maxlength="80" list="'+(c.kind==='item'?'item-suggestions':'resource-suggestions')+'" required></label><div class="consumer-rate-fields"><input type="number" min="0" step="any" required data-consumer-index="'+i+'" data-consumer-field="rate" data-unit="'+unit.unit+'" value="'+unit.value+'" aria-label="'+uiText('Расход на машину')+'"><select data-consumer-index="'+i+'" data-consumer-field="unit">'+(c.kind==='fuel'?consumptionUnitOptions(false,unit.unit):'<option value="s" '+(!power?'selected':'')+'>'+uiText('ед./с')+'</option><option value="m">'+uiText('ед./мин')+'</option>'+(c.kind==='resource'?consumptionUnitOptions(false,unit.unit):''))+'</select></div>'+(c.kind==='fuel'?'<label class="metadata-field">'+uiText('Допустимые категории топлива')+'<input data-consumer-index="'+i+'" data-consumer-field="fuelCategories" value="'+esc((c.fuelCategories||[]).join(', '))+'" list="fuel-category-suggestions" data-multiple-tokens placeholder="'+uiText('Пусто — любое топливо')+'"></label>':'')+'</section>';
 }).join('');
}
document.querySelector('#machine-type-consumers').onclick=()=>openConsumers();
document.querySelector('#consumer-inherit').onchange=renderConsumers;
document.querySelector('#consumers-close').onclick=()=>document.querySelector('#consumers-dialog').close();
document.querySelector('#consumer-add').onclick=()=>{if(consumerEditor.rows.length>=30)return;consumerEditor.rows.push({id:uid(),kind:'resource',name:'',rate:1});renderConsumers();};
document.querySelector('#consumer-rows').addEventListener('click',e=>{const b=e.target.closest('[data-consumer-remove]');if(b){consumerEditor.rows.splice(Number(b.dataset.consumerRemove),1);renderConsumers();}});
document.querySelector('#consumer-rows').addEventListener('input',e=>{
 const t=e.target,i=t.dataset.consumerIndex;if(i===undefined)return;const c=consumerEditor.rows[Number(i)],field=t.dataset.consumerField;
 if(field==='rate'){c.rate=Number(t.value)*(FactoryConsumption.units[t.dataset.unit]|| (t.dataset.unit==='m'?1/60:1));}
 else if(field==='fuelCategories')c.fuelCategories=t.value.split(/[,;\n]/).map(s=>s.trim()).filter(Boolean);
 else if(field==='kind'){c.kind=t.value;if(c.kind==='fuel'){c.name='Fuel';c.fuelCategories=[];}delete c.unit;renderConsumers();}
 else if(field==='unit'){c.unit=FactoryConsumption.units[t.value]?'J':undefined;const input=document.querySelector('#consumer-rows').querySelector('[data-consumer-index="'+i+'"][data-consumer-field="rate"]');c.rate=Number(input.value)*(FactoryConsumption.units[t.value]||(t.value==='m'?1/60:1));input.dataset.unit=t.value;}
 else c[field]=t.value;
});
document.querySelector('#consumers-form').onsubmit=e=>{e.preventDefault();try{const owner=consumerOwner();if(!owner)return;if(consumerEditor.subtypeId&&document.querySelector('#consumer-inherit').checked)delete owner.consumers;else owner.consumers=FactoryConsumption.normalize(consumerEditor.rows);document.querySelector('#consumers-dialog').close();}catch(err){notifyError(err.message);}};
function fuelFields(item){
 const value=item.fuel?.energy||1,unit=FactoryConsumption.measure(value,'J').unit;
 return '<fieldset class="fuel-fields"><legend>'+uiText('Топливо')+'</legend><label class="machine-any"><input id="meta-fuel-enabled" type="checkbox" '+(item.fuel?'checked':'')+'>'+uiText('Можно использовать как топливо')+'</label><div id="meta-fuel-settings" '+(item.fuel?'':'hidden')+'><label class="metadata-field">'+uiText('Энергия за штуку')+'<span class="consumer-rate-fields"><input id="meta-fuel-energy" type="number" min="0" step="any" value="'+value/FactoryConsumption.units[unit]+'"><select id="meta-fuel-unit">'+consumptionUnitOptions(true,unit)+'</select></span></label><label class="metadata-field">'+uiText('Категории топлива')+'<input id="meta-fuel-categories" value="'+esc((item.fuel?.categories||['General']).join(', '))+'" list="fuel-category-suggestions" data-multiple-tokens maxlength="8198"></label></div></fieldset>';
}
function readItemFuel(){if(!document.querySelector('#meta-fuel-enabled')?.checked)return undefined;return FactoryConsumption.fuel({energy:Number(document.querySelector('#meta-fuel-energy').value)*FactoryConsumption.units[document.querySelector('#meta-fuel-unit').value],categories:document.querySelector('#meta-fuel-categories').value.split(/[,;\n]/).map(s=>s.trim()).filter(Boolean)});}
document.querySelector('#metadata-fields').addEventListener('change',e=>{if(e.target.id==='meta-fuel-enabled')document.querySelector('#meta-fuel-settings').hidden=!e.target.checked;});
function operationIngredientHTML(r){
 const title=r.fuelConsumer?uiText('Топливо'):uiText('Рабочее потребление'),power=r.fuelConsumer?resourceFormatHTML(r.fuelConsumer.power,'J'):fmt(r.operationRate)+' /'+unit();
 return '<div class="ingredient operation-ingredient '+(r.fuelConsumer?'fuel-ingredient':'')+'" data-row-wrap="'+esc(r.id)+'"><button class="port input" data-port="'+esc(r.id)+'" data-type="input" title="'+uiText('Перетяните связь')+'"></button><div class="ingredient-fields"><span class="operation-caption">'+title+'</span><div class="ingredient-title">'+itemStatusDot(r)+itemIconSlot(r)+'<span data-operation-name="'+esc(r.id)+'">'+esc(r.item)+'</span></div><div class="operation-norm">'+power+' · '+uiText('на машину')+'</div><output data-rate="'+esc(r.id)+'"></output><div class="ingredient-balance" data-row-balance="'+esc(r.id)+'"></div>'+(r.fuelConsumer?'<small>'+esc(r.fuelConsumer.categories.join(', ')||uiText('Любое топливо'))+'</small>':'')+'</div></div>';
}
function createPassive(){const n={id:uid(),kind:'passive',name:'Passive income',seconds:1,machines:1,efficiency:100,x:0,y:0,inputs:[],outputs:[],passiveResources:[{name:'Resource',rate:1}]};takeCopy(n);}
function passiveNodeHTML(n,ghost=false){const layout=FactoryModel.nodeLayout(n);return '<article class="node passive-node '+(!ghost&&selected.has(n.id)?'selected':'')+'" '+(ghost?'':'data-node="'+esc(n.id)+'"')+' style="left:'+n.x+'px;top:'+n.y+'px;width:'+layout.width+'px;height:'+layout.height+'px"><div class="node-head"><span class="node-tools">'+nodeIconDisplay(n)+'</span><span class="node-title-area" data-name-area><input class="node-name" data-field="name" readonly tabindex="-1" value="'+esc(n.name)+'" maxlength="100"></span><span class="node-controls"><button type="button" data-edit-passive="'+esc(n.id)+'" title="'+uiText('Настроить доход')+'">'+FactoryUIIcons.html('settings')+'</button><button data-delete-node="'+esc(n.id)+'" aria-label="'+uiText('Удалить')+'">×</button></span></div><div class="passive-resources">'+(n.passiveResources?.length?'':'<span class="passive-empty">'+uiText('Добавьте ресурсы в настройках')+'</span>')+(n.passiveResources||[]).map(r=>'<div class="passive-resource-value"><span>'+esc(r.name)+'</span><strong>'+(r.rate>0?'+':'')+resourceFormatHTML(n.disabled?0:r.rate,r.unit)+'</strong></div>').join('')+'</div></article>';}

function openPassive(id){const n=state.nodes.find(n=>n.id===id&&n.kind==='passive');if(!n)return;passiveEditId=id;document.querySelector('#passive-name').value=n.name;renderPassiveRows(n.passiveResources);document.querySelector('#passive-dialog').showModal();}
let passiveRows=[];
function renderPassiveRows(rows=passiveRows){passiveRows=structuredClone(rows);document.querySelector('#passive-rows').innerHTML=passiveRows.map((r,i)=>{const p=r.unit==='J'?FactoryConsumption.power(r.rate):{value:r.rate,unit:'s'};return '<div class="passive-resource-row"><input data-passive-index="'+i+'" data-passive-field="name" value="'+esc(r.name)+'" list="resource-suggestions" maxlength="80" required placeholder="'+uiText('Ресурс')+'"><input data-passive-index="'+i+'" data-passive-field="rate" data-unit="'+p.unit+'" type="number" step="any" value="'+p.value+'" required aria-label="'+uiText('Изменение ресурса')+'"><select data-passive-index="'+i+'" data-passive-field="unit"><option value="s" '+(p.unit==='s'?'selected':'')+'>'+uiText('ед./с')+'</option><option value="m">'+uiText('ед./мин')+'</option>'+consumptionUnitOptions(false,p.unit)+'</select><button type="button" data-passive-remove="'+i+'" aria-label="'+uiText('Удалить')+'">×</button></div>';}).join('');}
document.querySelector('#add-passive').onclick=createPassive;
document.querySelector('#passive-close').onclick=()=>document.querySelector('#passive-dialog').close();
document.querySelector('#passive-add').onclick=()=>{if(passiveRows.length<100)renderPassiveRows([...passiveRows,{name:'',rate:1}]);};
document.querySelector('#passive-rows').addEventListener('click',e=>{const b=e.target.closest('[data-passive-remove]');if(b){passiveRows.splice(Number(b.dataset.passiveRemove),1);renderPassiveRows();}});
document.querySelector('#passive-rows').addEventListener('input',e=>{const t=e.target,i=t.dataset.passiveIndex;if(i===undefined)return;const r=passiveRows[Number(i)],field=t.dataset.passiveField;if(field==='rate')r.rate=Number(t.value)*(FactoryConsumption.units[t.dataset.unit]||(t.dataset.unit==='m'?1/60:1));else if(field==='unit'){r.unit=FactoryConsumption.units[t.value]?'J':undefined;const input=document.querySelector('#passive-rows').querySelector('[data-passive-index="'+i+'"][data-passive-field="rate"]');r.rate=Number(input.value)*(FactoryConsumption.units[t.value]||(t.value==='m'?1/60:1));input.dataset.unit=t.value;}else r.name=t.value;});
document.querySelector('#passive-form').onsubmit=e=>{e.preventDefault();try{const n=state.nodes.find(n=>n.id===passiveEditId);if(!n)return;const name=document.querySelector('#passive-name').value.trim();if(!name)throw Error(uiText('Укажите название'));const candidate={...n,name,passiveResources:passiveRows.map(r=>({...r,name:r.name.trim()}))};FactorySemantics.validateNode(candidate);Object.assign(n,candidate);document.querySelector('#passive-dialog').close();render();save();}catch(err){notifyError(err.message);}};
