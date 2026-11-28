(function(root){
 const formulas=typeof module!=='undefined'?require('./formulas.js'):root.FactoryFormulas;
 const key=v=>String(v).trim().toLowerCase(),copy=v=>JSON.parse(JSON.stringify(v));
 const units={J:1,kJ:1e3,MJ:1e6,GJ:1e9,TJ:1e12,PJ:1e15,EJ:1e18,W:1,kW:1e3,MW:1e6,GW:1e9,TW:1e12,PW:1e15,EW:1e18};
 const text=s=>root.FactoryI18n?root.FactoryI18n.t(s):s;
 function categories(v=[]){if(!Array.isArray(v)||v.length>100||v.some(s=>typeof s!=='string'||!s.trim()||s.length>80))throw Error(text('Некорректные категории топлива'));return [...new Map(v.map(s=>[key(s),s.trim()])).values()];}
 function fuel(v){if(v===undefined||v===null)return undefined;if(!v||!Number.isFinite(v.energy)||v.energy<=0||v.energy>1e18)throw Error(text('Энергия топлива должна быть больше нуля'));return formulas.preserve(v,{energy:v.energy,categories:categories(v.categories??['General']),...(v.universal?{universal:true}:{}),...(v.energyOnly?{energyOnly:true}:{})});}
 function normalize(rows=[]){if(!Array.isArray(rows)||rows.length>30)throw Error(text('Максимум 30 потребителей'));const ids=new Set();return rows.map((r,i)=>{const id=r.id||'consumer:'+i;if(typeof id!=='string'||id.length>150||ids.has(id)||!['resource','item','fuel'].includes(r.kind)||!Number.isFinite(r.rate)||r.rate<=0||r.rate>1e15)throw Error(text('Некорректный потребитель'));ids.add(id);const name=String(r.name|| (r.kind==='fuel'?'Fuel':'')).trim();if(!name||name.length>80)throw Error(text('Укажите название потребителя'));return formulas.preserve(r,{id,kind:r.kind,name,rate:r.rate,...(r.unit==='J'?{unit:'J'}:{}),...(r.kind==='fuel'?{fuelCategories:categories(r.fuelCategories??[])}:{})});});}
 function accepts(v,c){return !!v?.fuel&&v.fuel.energy>0&&(v.fuel.universal||!c.categories?.length||c.categories.some(s=>v.fuel.categories.some(t=>key(t)===key(s))));}
 function sync(node,library={items:[]}){
  if(node.kind)return node;
  const previous=new Map(node.inputs.filter(r=>r.consumerId).map(r=>[r.consumerId,r]));
  node.inputs=node.inputs.filter(r=>!r.consumerId);
  for(const c of normalize(node.consumers||[]))if(c.kind!=='resource'){
   const descriptor={power:c.rate,categories:c.fuelCategories||[]},reference=c.kind==='fuel'?(library.items||[]).find(i=>accepts({fuel:i.fuel},descriptor)):null;
   const old=previous.get(c.id),row={id:old?.id||node.id+':consumer:'+c.id,item:c.kind==='fuel'?reference?.name||c.name:c.name,amount:1,consumerId:c.id,operationRate:c.kind==='fuel'?c.rate/(reference?.fuel.energy||1):c.rate};
   if(old?.transport)row.transport=copy(old.transport);
   if(c.kind==='fuel'){row.followSource=true;row.fuelConsumer=descriptor;}
   node.inputs.push(row);
  }
  return node;
 }
 function measure(v,dimension='W'){const abs=Math.abs(v),prefix=abs>=1e18?'E':abs>=1e15?'P':abs>=1e12?'T':abs>=1e9?'G':abs>=1e6?'M':abs>=1e3?'k':'',unit=prefix+dimension;return {value:v/units[unit],unit};}
 const power=v=>measure(v,'W');
 const api={units,categories,fuel,normalize,accepts,sync,power,measure,copy};
 if(typeof module!=='undefined')module.exports=api;else root.FactoryConsumption=api;
})(globalThis);
