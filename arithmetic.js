(function(root){
 const text=s=>root.FactoryI18n?root.FactoryI18n.t(s):s;
 function evaluate(value,resolve){
  const source=String(value).replaceAll(',','.').replace(/[×]/g,'*').replace(/[÷]/g,'/').replace(/[−–]/g,'-');
  if(source.length>512)throw Error(text('Слишком длинное выражение'));
  let i=0,depth=0;const space=()=>{while(/\s/.test(source[i]||'')&&i<source.length)i++;};
  function atom(){space();if(++depth>64)throw Error(text('Слишком много скобок'));let value;
   if(source[i]==='+'||source[i]==='-'){const sign=source[i++];value=atom()*(sign==='-'?-1:1);}
   else if(source[i]==='('){i++;value=sum();space();if(source[i++]!==')')throw Error(text('Не закрыта скобка'));}
   else if(source[i]==='$'){i++;const match=source.slice(i).match(/^[\p{L}_][\p{L}\p{N}_]*/u);if(!match)throw Error(text('Укажите имя переменной после $'));i+=match[0].length;if(typeof resolve!=='function')throw Error(text('Неизвестная переменная')+': $'+match[0]);value=resolve(match[0]);if(!Number.isFinite(value))throw Error(text('Некорректное значение переменной')+': $'+match[0]);}
   else{const match=source.slice(i).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/);if(!match)throw Error(text('Некорректное выражение'));i+=match[0].length;value=Number(match[0]);}
   depth--;return value;
  }
  function product(){let v=atom();space();while(source[i]==='*'||source[i]==='/'){const op=source[i++],right=atom();if(op==='/'&&right===0)throw Error(text('Деление на ноль'));v=op==='*'?v*right:v/right;space();}return v;}
  function sum(){let v=product();space();while(source[i]==='+'||source[i]==='-'){const op=source[i++],right=product();v=op==='+'?v+right:v-right;space();}return v;}
  const result=sum();space();if(i!==source.length)throw Error(text('Используйте числа, скобки и знаки + − × /'));if(!Number.isFinite(result))throw Error(text('Результат должен быть конечным числом'));return Number(result.toPrecision(14));
 }
 const api={evaluate};if(typeof module!=='undefined')module.exports=api;else root.FactoryArithmetic=api;
})(globalThis);
