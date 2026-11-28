(function(){
 const factor=unit=>unit==='m'?1/60:FactoryConsumption.units[unit]||1;
 function binding(t){
  const d=t.dataset,n=state.nodes.find(n=>n.id===t.closest('[data-node]')?.dataset.node),row=n&&[...n.inputs,...n.outputs].find(r=>r.id===(d.row||d.routingPriority));
  if(d.fuelSourceField&&(n||fuelSourceDraft))return {object:n||fuelSourceDraft,key:d.fuelSourceField,factor:FactoryConsumption.units[d.fuelUnit]||1,positive:true,max:d.fuelSourceField==='fuelEnergy'?1e18:1e15};
  if(n&&d.field)return {object:row||n,key:d.field,factor:d.field==='amount'?quantityInputFactor(n):d.field==='efficiency'?efficiencyInputFactor(n):d.field==='requirement'?factor(state.unit):1};
  if(n&&d.routingPriority)return {object:row,key:'priority',factor:1};
  if(d.sinkLimit)return {object:n,key:'limit',factor:factor(state.unit)};
  if(d.editRow)return {object:[...(recipeDraft?.inputs||[]),...(recipeDraft?.outputs||[])].find(r=>r.id===d.editRow),key:d.editField,factor:d.editField==='amount'?quantityInputFactor(recipeDraft):1};
  if(d.subtypeId)return {object:machineTypeDraft?.subtypes?.find(s=>s.id===d.subtypeId),key:d.subtypeField,factor:d.subtypeField==='baseEfficiency'?efficiencyInputFactor(machineTypeDraft?.subtypes?.find(s=>s.id===d.subtypeId)):1};
  if(d.consumerIndex!==undefined)return {object:consumerEditor?.rows[Number(d.consumerIndex)],key:'rate',factor:factor(d.unit),positive:true,max:1e15};
  if(d.passiveIndex!==undefined)return {object:passiveRows[Number(d.passiveIndex)],key:'rate',factor:factor(d.unit),max:1e15};
  if(d.resourceIndex!==undefined)return {object:resourceDraft?.rows[Number(d.resourceIndex)],key:'amount',factor:1};
  if(d.transportSubtype)return {object:transportProfileDraft?.subtypes?.find(s=>s.id===d.transportSubtype),key:d.transportSubtypeField,factor:factor($('#transport-profile-unit').value),positive:true,max:1e12};
  if(t.id==='recipe-editor-seconds')return {object:recipeDraft,key:'seconds',factor:1};
  if(t.id==='machine-type-efficiency')return {object:machineTypeDraft,key:'baseEfficiency',factor:efficiencyInputFactor(machineTypeDraft)};
  if(t.id==='transport-profile-speed')return {object:transportProfileDraft,key:'rate',factor:factor($('#transport-profile-unit').value),positive:true,max:1e12};
  if(t.id==='port-transport-speed'){const n=state.nodes.find(n=>n.id===portTransportTarget?.nodeId),r=[...(n?.inputs||[]),...(n?.outputs||[])].find(r=>r.id===portTransportTarget?.rowId),config=r?.transport;return {object:config,key:config?.profileId?'overrideCapacity':'capacity',factor:factor($('#port-transport-unit').value),staged:true,positive:true,max:1e12};}
  if(t.id==='wire-capacity-value'||t.id==='wire-corner-radius')return {object:state.edges.find(e=>e.id===wireCapacityId),key:t.id==='wire-capacity-value'?'lineCapacity':'cornerRadius',factor:t.id==='wire-capacity-value'?1/wireCapacityFactor:1,staged:true};
  if(t.id==='note-width')return {object:state.nodes.find(n=>n.id===noteEditId),key:'widthCells',factor:1,staged:true};
  if(t.id==='container-group-multiplier'){const id=$('#container-group-select').value,n=state.nodes.find(n=>containerGroupTargets.includes(n.id)),group=id?containerGroups().find(g=>g.id===id):$('#container-group-dialog').open?null:n?.multiplierGroup;return {object:group,key:'multiplier',factor:1,staged:true};}
  if(t.id.startsWith('meta-')){
   const item=metadataState?.kind==='item'?state.library.items.find(i=>FactoryLibrary.key(i.name)===FactoryLibrary.key(metadataState.name)):null;
   if(t.id==='meta-fuel-energy')return {object:item?.fuel,key:'energy',factor:factor($('#meta-fuel-unit').value),staged:true,positive:true,max:1e18};
   const key=({'meta-line-width':'lineWidth','meta-border-width':'borderWidth','meta-corner-radius':'cornerRadius'})[t.id];if(key)return {object:item?.appearance,key,factor:1,staged:true};
   if(t.id==='meta-chance'&&!t.disabled){const n=editingNode(metadataState?.nodeId);return {object:n?.outputs.find(r=>r.id===metadataState.rowId),key:'chance',factor:1,staged:true};}
  }
  return null;
 }
 function stored(t){const b=binding(t);if(b?.staged&&t.dataset.stagedFormula!==undefined)return JSON.parse(t.dataset.stagedFormula);return b?.object?.formulas?.[b.key]||null;}
 function display(t){const f=stored(t);if(!f)return null;const ratio=(f.factor??1)/(binding(t)?.factor??1);return Math.abs(ratio-1)<1e-12?f.expression:'('+f.expression+')*'+Number(ratio.toPrecision(14));}
 function write(t,expression){const b=binding(t);if(!b)return;const keep=expression.includes('$')||/[+*/()×÷−]/.test(expression)||/\d\s*-/.test(expression);let f=null;
  if(keep){f={expression,factor:b.factor??1};if(t.min!==undefined&&t.min!=='')f.min=Number(t.min)*f.factor;if(t.max!==undefined&&t.max!=='')f.max=Number(t.max)*f.factor;if(t.step&&t.step!=='any'){f.step=Number(t.step)*f.factor;f.base=f.min??0;}if(b.positive)f.min=Math.max(f.min??0,Number.MIN_VALUE);if(b.max!==undefined)f.max=Math.min(f.max??Infinity,b.max);FactoryFormulas.value(f,variableResolver());}
  if(b.staged)t.dataset.stagedFormula=JSON.stringify(f);else if(b.object){b.object.formulas??={};if(f)b.object.formulas[b.key]=f;else delete b.object.formulas[b.key];}
 }
 function decorate(){for(const t of document.querySelectorAll('input[type="number"],input[data-numeric-expression]'))try{const f=stored(t);if(f){if(t.dataset.formulaBaseTitle===undefined)t.dataset.formulaBaseTitle=t.title||'';t.dataset.hasFormula='true';t.title='ƒ '+display(t)+' = '+String(t.value);try{FactoryFormulas.value(f,variableResolver());delete t.dataset.formulaError;}catch(err){t.dataset.formulaError=err.message;t.title+=' · '+err.message;}}else{delete t.dataset.hasFormula;delete t.dataset.formulaError;if(t.dataset.formulaBaseTitle!==undefined){t.title=t.dataset.formulaBaseTitle;delete t.dataset.formulaBaseTitle;}}}catch{}}
 function resetStage(scope){for(const t of document.querySelectorAll(scope+' input'))delete t.dataset.stagedFormula;}
 function hookForm(id,dialogId){const form=$('#'+id),original=form.onsubmit;if(!original)return;form.onsubmit=function(e){const fields=[...form.querySelectorAll('input[type="number"],input[data-numeric-expression]')].map(t=>({t,b:binding(t),f:stored(t)})).filter(e=>e.b?.staged),wire=state.edges.find(edge=>edge.id===wireCapacityId);original.call(this,e);if($('#'+dialogId).open)return;let changed=false;
   for(const entry of fields){const b=binding(entry.t)||entry.b,object=b.object||(id==='wire-capacity-form'?wire:null);if(!object)continue;const key=b.key,record=entry.f;if(record){if(typeof object[key]!=='number'){if(id==='port-transport-form')object[key]=Number(entry.t.value)*b.factor;else continue;}object.formulas??={};object.formulas[key]=record;changed=true;}else if(object.formulas?.[key]){delete object.formulas[key];if(entry.t.value.trim()!==''&&typeof object[key]==='number')object[key]=Number(entry.t.value)*b.factor;changed=true;}}
   if(id==='container-group-form'&&changed){const n=state.nodes.find(n=>containerGroupTargets.includes(n.id)),g=n?.multiplierGroup;if(g?.formulas)for(const node of FactoryContainers.allNodes(projectNodes()))if(node.multiplierGroup?.id===g.id)node.multiplierGroup.formulas=structuredClone(g.formulas);}
   if(changed){render();renderLibrary();save();}
  };}
 for(const [form,dialog] of [['metadata-form','metadata-dialog'],['port-transport-form','port-transport-dialog'],['wire-capacity-form','wire-capacity-dialog'],['note-form','note-dialog'],['container-group-form','container-group-dialog']])hookForm(form,dialog);
 const wrap=(name,scope)=>{const original=window[name];if(original)window[name]=function(...args){resetStage(scope);const result=original.apply(this,args);decorate();return result;};};
 // Top-level function declarations are window properties in the browser.
 wrap('openWireCapacity','#wire-capacity-dialog');wrap('openPortTransport','#port-transport-dialog');wrap('openNoteSettings','#note-dialog');wrap('openContainerGroup','#container-group-dialog');
 window.FactoryFormulaFields={read:display,write,resolve:name=>variableResolver()(name),decorate,binding};decorate();
})();
