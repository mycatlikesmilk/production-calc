(function(root){
const uiText=(message,values=[])=>globalThis.FactoryI18n?globalThis.FactoryI18n.t(message,values):message.replace(/\{(\d+)\}/g,(_,i)=>String(values[i]));

 function create(limit=30){
  let past=[],future=[],current=null,lastGroup=null;
  return {
   reset(value,key){past=[];future=[];current={value,key};lastGroup=null;},
   record(value,key,group=null){
    if(!current){this.reset(value,key);return;}
    if(key===current.key){current={value,key};return;}
    if(group===null||group!==lastGroup){past.push(current);if(past.length>limit)past.shift();}
    current={value,key};future=[];lastGroup=group;
   },
   breakGroup(){lastGroup=null;},
   undo(){if(!past.length)return null;future.push(current);current=past.pop();lastGroup=null;return current.value;},
   redo(){if(!future.length)return null;past.push(current);current=future.pop();lastGroup=null;return current.value;},
   get undoCount(){return past.length;},get redoCount(){return future.length;}
  };
 }
 const api={create};if(typeof module!=='undefined')module.exports=api;else root.FactoryHistory=api;
})(globalThis);
