(function(root){
const uiText=(message,values=[])=>globalThis.FactoryI18n?globalThis.FactoryI18n.t(message,values):message.replace(/\{(\d+)\}/g,(_,i)=>String(values[i]));

 const forbidden=new Set(['__proto__','prototype','constructor']),clone=v=>JSON.parse(JSON.stringify(v));
 function path(text){const parts=text.replace(/^data\./,'').split('.');if(parts.length>12||parts.some(p=>p.length>80||forbidden.has(p)||!/^([\p{L}_$][\p{L}\p{N}_$-]*|0|[1-9]\d{0,2})$/u.test(p)))throw Error(uiText("Недопустимый путь поля: ")+text);return parts;}
 function value(text){text=text.trim();if(text.startsWith('@'))return {ref:path(text.slice(1))};try{const literal=JSON.parse(text);if(typeof literal==='number'&&!Number.isFinite(literal))throw Error();return {literal};}catch{throw Error(uiText("Значение должно быть JSON или ссылкой @поле"));}}
 function operation(line){let m=line.match(/^tags\.(add|remove)\((.*)\)$/);if(m)return {tag:m[1],value:value(m[2])};m=line.match(/^delete\s+(\S+)$/);if(m)return {op:'delete',path:path(m[1])};m=line.match(/^(\S+?)\s*(\+=|-=|\*=|\/=|=)\s*(.+)$/);if(!m)throw Error(uiText("Ожидается поле = значение, арифметика, delete или tags.add/remove"));return {op:m[2],path:path(m[1]),value:value(m[3])};}
 function compile(source=''){
  if(typeof source!=='string'||source.length>8000)throw Error(uiText("Скрипт должен быть текстом до 8000 символов"));const result=[];
  source.split(/\r?\n/).forEach((text,index)=>{const line=text.trim();if(!line||line.startsWith('#'))return;try{let command=line,condition;
   if(line.startsWith('if ')){let quote=false,escape=false,depth=0,colon=-1;for(let i=3;i<line.length;i++){const c=line[i];if(escape){escape=false;continue;}if(c==='\\'&&quote){escape=true;continue;}if(c==='"'){quote=!quote;continue;}if(!quote){if(c==='{'||c==='[')depth++;if(c==='}'||c===']')depth--;if(c===':'&&depth===0){colon=i;break;}}}if(colon<0)throw Error(uiText("После условия нужен знак :"));const m=line.slice(3,colon).match(/^(\S+?)\s*(==|!=|<=|>=|<|>)\s*(.+)$/);if(!m)throw Error(uiText("Условие: if поле == значение: операция"));condition={path:path(m[1]),op:m[2],value:value(m[3])};command=line.slice(colon+1).trim();}
   result.push({...operation(command),condition,line:index+1});if(result.length>50)throw Error(uiText("Максимум 50 операций"));
  }catch(err){throw Error(uiText("Строка {0}: {1}", [index+1, err.message]));}});return result;
 }
 function get(data,parts,required=true){let v=data;for(const key of parts){if(!v||typeof v!=='object'||!Object.hasOwn(v,key)){if(required)throw Error(uiText("Поле ")+parts.join('.')+uiText(" отсутствует"));return undefined;}v=v[key];}return v;}
 function assign(data,parts,v,remove=false){let target=data;for(let i=0;i<parts.length-1;i++){const key=parts[i];if(!Object.hasOwn(target,key)){if(remove)return;target[key]=/^\d+$/.test(parts[i+1])?[]:{};}target=target[key];if(!target||typeof target!=='object')throw Error(uiText("Поле ")+parts.slice(0,i+1).join('.')+uiText(" не является объектом"));}const key=parts.at(-1);if(Array.isArray(target)&&!/^\d+$/.test(key))throw Error(uiText("Для массива нужен числовой индекс"));if(remove)delete target[key];else target[key]=clone(v);}
 function run(program,before,initialTags=[]){const data=clone(before),tags=new Set(initialTags);const read=v=>v.ref?clone(get(data,v.ref)):clone(v.literal);
  for(const step of program)try{
   if(step.condition){const c=step.condition,a=get(data,c.path,false),b=read(c.value),equal=JSON.stringify(a)===JSON.stringify(b),pass=c.op==='=='?equal:c.op==='!='?!equal:typeof a==='number'&&typeof b==='number'&&(c.op==='<'?a<b:c.op==='>'?a>b:c.op==='<='?a<=b:a>=b);if(!pass)continue;}
   if(step.tag){const tag=read(step.value);if(typeof tag!=='string'||!tag.trim()||tag.length>80)throw Error(uiText("Тег должен быть непустой строкой до 80 символов"));const normalized=tag.trim().toLowerCase();if(step.tag==='add')tags.add(normalized);else tags.delete(normalized);continue;}
   if(step.op==='delete'){assign(data,step.path,null,true);continue;}let v=read(step.value);if(step.op!=='='){const a=get(data,step.path);if(typeof a!=='number'||typeof v!=='number')throw Error(uiText("Для арифметики нужны числовые поля"));if(step.op==='/='&&v===0)throw Error(uiText("Деление на ноль"));v=step.op==='+='?a+v:step.op==='-='?a-v:step.op==='*='?a*v:a/v;if(!Number.isFinite(v))throw Error(uiText("Результат не является конечным числом"));}assign(data,step.path,v);
  }catch(err){throw Error(uiText("Строка {0}: {1}", [step.line, err.message]));}
  function check(v,depth=0){if(depth>12)throw Error(uiText("Слишком глубокая структура данных"));if(v&&typeof v==='object')for(const [key,child] of Object.entries(v)){if(forbidden.has(key))throw Error(uiText("Недопустимое имя поля"));check(child,depth+1);}if(typeof v==='number'&&!Number.isFinite(v))throw Error(uiText("Некорректное число"));}check(data);if(tags.size>100)throw Error(uiText("Максимум 100 тегов"));if(JSON.stringify(data).length>20000)throw Error(uiText("Результат превышает 20 КБ"));return {data,tags:[...tags].sort()};
 }
 const api={compile,run};if(typeof module!=='undefined')module.exports=api;else root.FactoryScripts=api;
})(globalThis);
