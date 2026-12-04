(function(){
 const editing=new WeakMap(),sending=new WeakSet();
 const numeric=field=>field instanceof HTMLInputElement&&(field.type==='number'||editing.has(field));
 const precision=()=>typeof numericPrecision==='number'?numericPrecision:3;
 function begin(field){if(!numeric(field)||field.disabled||field.readOnly||editing.has(field))return;const formula=window.FactoryFormulaFields?.read(field);editing.set(field,{original:formula??field.value,dirty:false});field.type='text';field.inputMode='text';if(formula!==null&&formula!==undefined)field.value=formula;field.dataset.numericExpression='';}
 function commit(field,notify=true){
  if(!editing.has(field))return true;const raw=field.value,previous=editing.get(field);
  try{
   let evaluated=raw.trim()===''?'':FactoryArithmetic.evaluate(raw,window.FactoryFormulaFields?.resolve);
   if(previous.dirty&&/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(raw.trim()))evaluated=Number(evaluated.toFixed(precision()));
   const value=String(evaluated);field.setCustomValidity('');field.type='number';field.value=value;
   if(!field.checkValidity())throw Error(uiText('Значение не соответствует ограничениям поля'));
   window.FactoryFormulaFields?.write(field,raw);
   editing.delete(field);delete field.dataset.numericExpression;sending.add(field);field.dispatchEvent(new Event('input',{bubbles:true}));sending.delete(field);return true;
  }catch(err){field.type='text';field.value=raw;editing.set(field,previous);field.dataset.numericExpression='';field.setCustomValidity(err.message);if(notify)notifyError(err.message);return false;}
 }
 document.addEventListener('focusin',e=>begin(e.target),true);
 document.addEventListener('input',e=>{if(editing.has(e.target)&&!sending.has(e.target)){const field=e.target,limit=precision(),cursor=field.selectionStart,raw=field.value;editing.get(field).dirty=true;const next=raw.replace(/(\d*[.,])(\d+)/g,(_,prefix,fraction)=>limit?prefix+fraction.slice(0,limit):prefix.slice(0,-1)||'0');if(next!==raw){field.value=next;const position=Math.min(cursor??next.length,next.length);field.setSelectionRange?.(position,position);}field.setCustomValidity('');e.stopImmediatePropagation();}},true);
 document.addEventListener('change',e=>{if(editing.has(e.target)&&!commit(e.target))e.stopImmediatePropagation();},true);
 document.addEventListener('focusout',e=>{if(!editing.has(e.target))return;const ok=commit(e.target);if(ok)e.target.dispatchEvent(new Event('change',{bubbles:true}));},true);
 document.addEventListener('keydown',e=>{
  if(!editing.has(e.target))return;
  if(e.key==='Enter'){e.preventDefault();e.stopImmediatePropagation();if(commit(e.target)){e.target.dispatchEvent(new Event('change',{bubbles:true}));e.target.blur();}}
  else if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();e.target.value=editing.get(e.target).original;if(commit(e.target)){e.target.dispatchEvent(new Event('change',{bubbles:true}));e.target.blur();}}
 },true);
 document.addEventListener('wheel',e=>{
  const field=e.target;if(!numeric(field)||field.disabled||field.readOnly||document.activeElement!==field||!e.deltaY)return;
  e.preventDefault();e.stopImmediatePropagation();begin(field);
  const previous={...editing.get(field)},raw=field.value,cursor=field.selectionStart;
  let value;try{value=FactoryArithmetic.evaluate(raw,window.FactoryFormulaFields?.resolve);}catch{return;}
  const step=e.ctrlKey&&e.shiftKey?100:e.ctrlKey?10:e.shiftKey?0.1:1;
  const min=field.min===''||field.min===undefined?-Infinity:Number(field.min),max=field.max===''||field.max===undefined?Infinity:Number(field.max);
  const next=Math.max(min,Math.min(max,Number((value+(e.deltaY<0?step:-step)).toFixed(precision()))));
  if(!Number.isFinite(next))return;field.value=String(next);editing.get(field).dirty=true;
  if(!commit(field,false)){field.value=raw;field.setCustomValidity('');editing.set(field,previous);return;}
  if(field.isConnected!==false&&document.activeElement===field){begin(field);const position=Math.min(cursor??field.value.length,field.value.length);field.setSelectionRange?.(position,position);}
 },{capture:true,passive:false});
 document.addEventListener('submit',e=>{for(const field of e.target.querySelectorAll('input[data-numeric-expression]'))if(!commit(field)){e.preventDefault();e.stopImmediatePropagation();field.focus();return;}},true);
 window.FactoryNumericInputs={commit};
})();
