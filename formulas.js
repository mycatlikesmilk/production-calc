(function(root){
 const arithmetic=typeof module!=='undefined'?require('./arithmetic.js'):root.FactoryArithmetic;
 const text=s=>root.FactoryI18n?root.FactoryI18n.t(s):s,copy=v=>JSON.parse(JSON.stringify(v));
 const validName=name=>typeof name==='string'&&/^[\p{L}_][\p{L}\p{N}_]{0,79}$/u.test(name);
 const traversable=(key,value)=>!['formulas','matchData','change'].includes(key)&&(key!=='data'||Array.isArray(value?.items)&&Array.isArray(value?.recipes));
 function variables(rows=[]){
  if(!Array.isArray(rows)||rows.length>1000)throw Error(text('Максимум 1000 переменных'));const names=new Set(),ids=new Set();
  return rows.map(v=>{const name=String(v.name??'').trim().replace(/^\$/,''),expression=String(v.expression??v.value??'').trim();if(!validName(name)||names.has(name)||typeof v.id!=='string'||!v.id||v.id.length>500||ids.has(v.id)||!expression||expression.length>512)throw Error(text('Укажите уникальное имя переменной и формулу'));names.add(name);ids.add(v.id);return {id:v.id,name,expression};});
 }
 function resolver(rows){const definitions=new Map(rows.map(v=>[v.name,v.expression])),cache=new Map(),stack=[];return function resolve(name){
  if(cache.has(name))return cache.get(name);if(!definitions.has(name))throw Error(text('Неизвестная переменная')+': $'+name);
  if(stack.includes(name))throw Error(text('Циклическая зависимость')+': '+[...stack.slice(stack.indexOf(name)),name].map(n=>'$'+n).join(' → '));if(stack.length>=64)throw Error(text('Слишком длинная цепочка переменных'));
  stack.push(name);try{const value=arithmetic.evaluate(definitions.get(name),resolve);cache.set(name,value);return value;}finally{stack.pop();}
 };}
 function normalizeMap(map){if(!map||typeof map!=='object'||Array.isArray(map)||Object.keys(map).length>100)throw Error(text('Некорректные формулы'));const clean={};for(const [key,raw] of Object.entries(map)){
  const f=typeof raw==='string'?{expression:raw}:raw;if(['__proto__','constructor','prototype'].includes(key)||!f||typeof f.expression!=='string'||!f.expression.trim()||f.expression.length>512||!Number.isFinite(f.factor??1)||(f.factor??1)<=0||['min','max','step','base'].some(k=>f[k]!==undefined&&!Number.isFinite(f[k])))throw Error(text('Некорректные формулы'));
  clean[key]={expression:f.expression.trim(),factor:f.factor??1,...Object.fromEntries(['min','max','step','base'].filter(k=>f[k]!==undefined).map(k=>[k,f[k]]))};
 }return clean;}
 function preserve(source,target){if(!source||!target||typeof source!=='object'||typeof target!=='object')return target;
  if(source.formulas){const clean=normalizeMap(source.formulas),selected={};for(const [key,f] of Object.entries(clean))if(typeof target[key]==='number')selected[key]=f;if(Object.keys(selected).length)target.formulas=selected;}
  for(const key of Object.keys(target))if(traversable(key,target[key])&&source[key]&&target[key]&&typeof target[key]==='object')preserve(source[key],target[key]);return target;
 }
 function value(formula,resolve){const f=normalizeMap({value:formula}).value,result=arithmetic.evaluate(f.expression,resolve)*f.factor;if(!Number.isFinite(result)||f.min!==undefined&&result<f.min||f.max!==undefined&&result>f.max||f.step>0&&Math.abs((result-(f.base??0))/f.step-Math.round((result-(f.base??0))/f.step))>1e-7)throw Error(text('Формула не соответствует ограничениям поля'));return result;}
 function apply(tree,resolve){const errors=[],seen=new WeakSet();function visit(v){if(!v||typeof v!=='object'||seen.has(v))return;seen.add(v);if(v.formulas){try{v.formulas=normalizeMap(v.formulas);for(const [key,f] of Object.entries(v.formulas))try{if(typeof v[key]!=='number')continue;v[key]=value(f,resolve);}catch(err){errors.push({owner:v,key,message:err.message});}}catch(err){errors.push({owner:v,key:'formulas',message:err.message});}}for(const [key,item] of Object.entries(v))if(traversable(key,item))visit(item);}visit(tree);return errors;}
 const api={variables,validName,resolver,normalizeMap,preserve,value,apply,copy};if(typeof module!=='undefined')module.exports=api;else root.FactoryFormulas=api;
})(globalThis);
