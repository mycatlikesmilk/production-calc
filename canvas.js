(function(root){
const uiText=(message,values=[])=>globalThis.FactoryI18n?globalThis.FactoryI18n.t(message,values):message.replace(/\{(\d+)\}/g,(_,i)=>String(values[i]));

 const types=['solid','dashed','dots','cross','none'];
 function normalize(value={}){
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error(uiText("Некорректные настройки канваса"));
  const color=(v)=>{if(v===undefined||v===null)return null;if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))throw Error(uiText("Некорректный цвет канваса"));return v;};
  if(value.gridType!==undefined&&!types.includes(value.gridType))throw Error(uiText("Некорректный тип сетки"));
  return {gridType:value.gridType||'solid',gridColor:color(value.gridColor),backgroundColor:color(value.backgroundColor)};
 }
 function resolve(value,theme){const c=normalize(value);return {...c,gridColor:c.gridColor||(theme==='light'?'#dedede':'#292929'),backgroundColor:c.backgroundColor||(theme==='light'?'#f4f4f4':'#121212')};}
 function image(value,theme){
  const c=resolve(value,theme);if(c.gridType==='none')return 'none';
  let shape;
  if(c.gridType==='dots')shape=[0,24].flatMap(x=>[0,24].map(y=>`<circle cx="${x}" cy="${y}" r="1.2" fill="${c.gridColor}"/>`)).join('');
  else if(c.gridType==='cross')shape=`<path d="M0 4V0H4 M20 0H24V4 M24 20V24H20 M4 24H0V20" fill="none" stroke="${c.gridColor}" stroke-width="1"/>`;
  else shape=`<path d="M0 24V0H24" fill="none" stroke="${c.gridColor}" stroke-width="1"${c.gridType==='dashed'?' stroke-dasharray="3 3"':''}/><path d="M24 0V24H0" fill="none" stroke="${c.gridColor}" stroke-width="1"${c.gridType==='dashed'?' stroke-dasharray="3 3"':''}/>`;
  return `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">'+shape+'</svg>')}")`;
 }
 const api={normalize,resolve,image,types};if(typeof module!=='undefined')module.exports=api;else root.FactoryCanvas=api;
})(globalThis);
