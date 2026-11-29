(function(){
 const editing=new WeakMap(),sending=new WeakSet();
 const numeric=field=>field instanceof HTMLInputElement&&(field.type==='number'||editing.has(field));
 function begin(field){if(!numeric(field)||field.disabled||field.readOnly||editing.has(field))return;const formula=window.FactoryFormulaFields?.read(field);editing.set(field,{original:formula??field.value});field.type='text';field.inputMode='text';if(formula!==null&&formula!==undefined)field.value=formula;field.dataset.numericExpression='';}
 function commit(field,notify=true){
  if(!editing.has(field))return true;const raw=field.value,previous=editing.get(field);
  try{
   const value=raw.trim()===''?'':String(FactoryArithmetic.evaluate(raw,window.FactoryFormulaFields?.resolve));field.setCustomValidity('');field.type='number';field.value=value;
   if(!field.checkValidity())throw Error(uiText('Значение не соответствует ограничениям поля'));
   window.FactoryFormulaFields?.write(field,raw);
   editing.delete(field);delete field.dataset.numericExpression;sending.add(field);field.dispatchEvent(new Event('input',{bubbles:true}));sending.delete(field);return true;
  }catch(err){field.type='text';field.value=raw;editing.set(field,previous);field.dataset.numericExpression='';field.setCustomValidity(err.message);if(notify)notifyError(err.message);return false;}
 }
 document.addEventListener('focusin',e=>begin(e.target),true);
 document.addEventListener('input',e=>{if(editing.has(e.target)&&!sending.has(e.target)){e.target.setCustomValidity('');e.stopImmediatePropagation();}},true);
 document.addEventListener('change',e=>{if(editing.has(e.target)&&!commit(e.target))e.stopImmediatePropagation();},true);
 document.addEventListener('focusout',e=>{if(!editing.has(e.target))return;const ok=commit(e.target);if(ok)e.target.dispatchEvent(new Event('change',{bubbles:true}));},true);
 document.addEventListener('keydown',e=>{
  if(!editing.has(e.target))return;
  if(e.key==='Enter'){e.preventDefault();e.stopImmediatePropagation();if(commit(e.target)){e.target.dispatchEvent(new Event('change',{bubbles:true}));e.target.blur();}}
  else if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();e.target.value=editing.get(e.target).original;if(commit(e.target)){e.target.dispatchEvent(new Event('change',{bubbles:true}));e.target.blur();}}
 },true);
 document.addEventListener('submit',e=>{for(const field of e.target.querySelectorAll('input[data-numeric-expression]'))if(!commit(field)){e.preventDefault();e.stopImmediatePropagation();field.focus();return;}},true);
 window.FactoryNumericInputs={commit};
})();
