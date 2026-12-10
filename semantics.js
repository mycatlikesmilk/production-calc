(function(root){
const uiText=(message,values=[])=>globalThis.FactoryI18n?globalThis.FactoryI18n.t(message,values):message.replace(/\{(\d+)\}/g,(_,i)=>String(values[i]));

 const model=typeof module!=='undefined'?require('./model.js'):root.FactoryModel;
 const consumption=typeof module!=='undefined'?require('./consumption.js'):root.FactoryConsumption;
 const scripts=typeof module!=='undefined'?require('./scripts.js'):root.FactoryScripts;
 const routing=n=>['splitter','collector','counter'].includes(n.kind);
 const key=v=>String(v).trim().toLowerCase(),copy=v=>JSON.parse(JSON.stringify(v));
 function tags(value){if(!Array.isArray(value)||value.length>100||value.some(v=>typeof v!=='string'||!v.trim()||v.length>80))throw Error(uiText("Теги должны быть списком строк"));return [...new Set(value.map(v=>key(v)))].sort();}
 function data(value={}){
  if(!value||Array.isArray(value)||typeof value!=='object'||JSON.stringify(value).length>20000)throw Error(uiText("Additional data должна быть JSON-объектом до 20 КБ"));
  function check(v,depth){if(depth>12)throw Error(uiText("Слишком глубокая структура данных"));if(v&&typeof v==='object')for(const [k,item] of Object.entries(v)){if(['__proto__','constructor','prototype'].includes(k))throw Error(uiText("Недопустимое имя поля"));check(item,depth+1);}else if(typeof v==='number'&&!Number.isFinite(v))throw Error(uiText("Некорректное число"));}
  check(value,0);return copy(value);
 }
 function stable(value){if(Array.isArray(value))return '['+value.map(stable).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+stable(value[k])).join(',')+'}';return JSON.stringify(value);}
 function mergeData(before,patch){const result={...before};for(const [k,v] of Object.entries(patch))result[k]=v&&typeof v==='object'&&!Array.isArray(v)?mergeData(result[k]&&typeof result[k]==='object'&&!Array.isArray(result[k])?result[k]:{},v):copy(v);return result;}
 function subset(filter,value){return Object.entries(filter||{}).every(([k,v])=>v&&typeof v==='object'&&!Array.isArray(v)?value?.[k]&&subset(v,value[k]):stable(value?.[k])===stable(v));}
 function change(value={}){const result={label:typeof value.label==='string'?value.label.slice(0,160):'',tagsAdd:tags(value.tagsAdd??[]),tagsRemove:tags(value.tagsRemove??[]),data:data(value.data??{})};if(value.script){scripts.compile(value.script);result.script=value.script;}return result;}
 function normalizeYieldParts(parts){
  if(!Array.isArray(parts)||!parts.length||parts.length>100)throw Error(uiText('Добавьте от 1 до 100 составляющих выпуска'));
  return parts.map(p=>{if(!p||![p.min,p.max,p.chance].every(Number.isFinite)||p.min<0||p.max<p.min||p.max>1e9||p.chance<0||p.chance>100)throw Error(uiText('Проверьте диапазоны выпуска и шансы: минимум не больше максимума, шанс от 0 до 100%'));return {min:p.min,max:p.max,chance:p.chance};});
 }
 const yieldMean=parts=>parts.reduce((sum,p)=>sum+(p.min/2+p.max/2)*p.chance/100,0);
 function normalizeRow(row,type,inputCount){
  const result={...row};
  if(row.transport!==undefined){const t=row.transport;if(!t||typeof t!=='object'||!Number.isFinite(t.capacity)||t.capacity<=0||t.capacity>1e12||t.profileId!==undefined&&typeof t.profileId!=='string'||t.profileName!==undefined&&(typeof t.profileName!=='string'||t.profileName.length>80)||t.overrideCapacity!==undefined&&(!Number.isFinite(t.overrideCapacity)||t.overrideCapacity<=0||t.overrideCapacity>1e12))throw Error(uiText('Некорректная скорость перемещения'));}
  if(type==='input'){delete result.chance;result.acceptTags=tags(row.acceptTags??[]);result.matchData=data(row.matchData??{});if(row.followSource!==undefined&&typeof row.followSource!=='boolean')throw Error(uiText("Некорректный режим входа"));}
  else {result.action=['modify','pass'].includes(row.action)?row.action:'create';if(result.action==='create'){result.chance=row.chance??100;if(!Number.isFinite(result.chance)||result.chance<0||result.chance>100)throw Error(uiText("Шанс выпуска должен быть от 0 до 100%"));}else delete result.chance;result.change=change(row.change);if(result.action!=='create'){if(!Number.isInteger(row.sourceInput)||row.sourceInput<0||row.sourceInput>=inputCount)throw Error(uiText("Выберите входной предмет для изменения"));result.sourceInput=row.sourceInput;}}
  if(type==='output'&&result.action==='create'&&row.yieldParts!==undefined){result.yieldParts=normalizeYieldParts(row.yieldParts);result.amount=yieldMean(result.yieldParts);result.chance=100;if(result.formulas){result.formulas={...result.formulas};delete result.formulas.amount;delete result.formulas.chance;}}
  else delete result.yieldParts;
  return result;
 }
 function backwardFactor(n){
  if(n.disabled||((n.efficiency??100)*(n.baseEfficiency??100))===0)return 0;const required=n.outputs.filter(r=>(r.requirement??0)>0);
  return required.length?Math.min(1,Math.max(...required.map(r=>model.rate(n,r)>0?r.requirement/model.rate(n,r):1))):1;
 }
 function validateNode(n){
  if(n.kind==='frame')return (typeof module!=='undefined'?require('./frames.js'):root.FactoryFrames).validate(n);
  if(!['note','source','sink','preview','portal','script','splitter','collector','counter','container','passive'].includes(n.kind)){
   if(n.efficiencyUnit!==undefined&&!['percent','factor'].includes(n.efficiencyUnit))throw Error(uiText('Некорректный формат эффективности'));if(n.quantityMode!==undefined&&!['cycle','time'].includes(n.quantityMode))throw Error(uiText('Некорректный режим количества'));n.calculationMode??='forward';if(!['forward','backward'].includes(n.calculationMode))throw Error(uiText("Некорректное направление подсчёта"));
  }
  if(n.kind==='passive'){if(n.inputs.length||n.outputs.length)throw Error(uiText('У пассивного дохода нет портов'));n.seconds=1;n.machines=1;n.efficiency=100;n.resources=[];if(!Array.isArray(n.passiveResources)||n.passiveResources.length>100||n.passiveResources.some(r=>!r.name?.trim()||r.name.length>80||!Number.isFinite(r.rate)||Math.abs(r.rate)>1e15||!['J',undefined].includes(r.unit)))throw Error(uiText('Некорректный пассивный доход'));}
  if(n.consumers)n.consumers=consumption.normalize(n.consumers);
  if(n.kind==='note'){
   if(n.inputs.length||n.outputs.length)throw Error(uiText("У надписи нет входов и выходов"));
   n.text??=uiText("Надпись");n.widthCells??=12;n.heightCells??=1;n.textColor??='#ededed';n.align??='left';
   if(typeof n.text!=='string'||n.text.length>10000||!Number.isInteger(n.widthCells)||n.widthCells<1||n.widthCells>20||!Number.isInteger(n.heightCells)||n.heightCells<1||n.heightCells>10000||!/^#[0-9a-f]{6}$/i.test(n.textColor)||!['left','center','right'].includes(n.align))throw Error(uiText("Некорректные настройки надписи"));
   n.seconds=1;n.machines=1;n.efficiency=100;n.resources=[];
  }
  if(routing(n)){
   if(!n.inputs.length||!n.outputs.length||n.kind==='splitter'&&n.inputs.length!==1||n.kind==='collector'&&n.outputs.length!==1||n.kind==='counter'&&(n.inputs.length!==1||n.outputs.length!==1))throw Error(uiText("Неверное число портов маршрутизатора"));
   n.seconds=1;n.machines=1;n.efficiency=100;n.resources=[];
   for(const r of [...n.inputs,...n.outputs]){r.priority??=1;if(!Number.isInteger(r.priority)||r.priority<1||r.priority>10000)throw Error(uiText("Приоритет должен быть целым числом от 1 до 10000"));r.amount=1;}
   if(n.kind==='counter')delete n.demand;
   n.inputs.forEach(r=>{r.followSource=true;r.acceptTags=[];r.matchData={};});n.outputs.forEach(r=>{r.action='pass';r.sourceInput=0;r.change={};r.requirement=0;});
  }
  if(n.disabled!==undefined&&typeof n.disabled!=='boolean')throw Error(uiText("Некорректное состояние узла"));
  if(n.kind==='script'){if(n.inputs.length!==1||n.outputs.length!==1)throw Error(uiText("У скрипта должен быть один вход и один выход"));n.seconds=1;n.machines=1;n.efficiency=100;n.resources=[];n.inputs[0]={...n.inputs[0],amount:1,followSource:true,acceptTags:[],matchData:{}};n.outputs[0]={...n.outputs[0],amount:1,action:'modify',sourceInput:0,requirement:0};}
  if(n.kind==='source'){
   if(n.sourceMode==='fuel'){n.fuelSource=true;n.fuelItem??=n.outputs[0]?.item;n.sourceMode='demand';}if(n.fuelSource){n.fuelSourceMode=n.fuelSourceMode==='power'?'power':'item';n.fuelEnergy??=1e6;n.fuelPower??=1e6;if(!Number.isFinite(n.fuelEnergy)||n.fuelEnergy<=0||n.fuelEnergy>1e18||!Number.isFinite(n.fuelPower)||n.fuelPower<=0||n.fuelPower>1e15)throw Error(uiText('Укажите положительную энергию и мощность топлива'));n.seconds=1;if(n.fuelSourceMode==='power'){n.outputs[0].item='Energy';n.outputs[0].amount=n.fuelPower;n.outputs[0].virtualFuel={energy:1,categories:[],universal:true,energyOnly:true};}else{n.sourceMode='demand';n.outputs[0].amount=n.fuelPower/n.fuelEnergy;n.outputs[0].virtualFuel=n.fuelItem?n.outputs[0].virtualFuel:{energy:n.fuelEnergy,categories:[],universal:true};}}
   n.sourceMode=['demand','fuel'].includes(n.sourceMode)?n.sourceMode:'fixed';
   if(n.inputs.length!==0||n.outputs.length!==1)throw Error(uiText("У источника должен быть строго один выход и ни одного входа"));n.machines=1;n.efficiency=100;n.resources=[];n.outputs[0]={...n.outputs[0],action:'create',change:{},requirement:0};
  }
  if(n.kind==='sink'){
   n.sinkMode=n.sinkMode==='limited'?'limited':'all';n.limit??=1;if(!Number.isFinite(n.limit)||n.limit<=0||n.limit>1e9)throw Error(uiText("Лимит должен быть больше нуля"));
   if(n.inputs.length!==1||n.outputs.length!==0)throw Error(uiText("У поглотителя должен быть строго один вход и ни одного выхода"));n.seconds=1;n.machines=1;n.efficiency=100;n.resources=[];n.inputs[0]={...n.inputs[0],amount:1,followSource:true,acceptTags:[],matchData:{}};
   if(n.fuelSink){
    n.fuelSinkMode=['power','item','fuel'].includes(n.fuelSinkMode)?n.fuelSinkMode:'power';n.fuelPower??=1e6;n.fuelRate??=1;n.fuelEnergy??=1e6;
    if(!Number.isFinite(n.fuelPower)||n.fuelPower<=0||n.fuelPower>1e15||!Number.isFinite(n.fuelRate)||n.fuelRate<=0||n.fuelRate>1e9||!Number.isFinite(n.fuelEnergy)||n.fuelEnergy<=0||n.fuelEnergy>1e18)throw Error(uiText('Некорректный расход поглотителя топлива'));
    const power=n.fuelSinkMode==='power'?n.fuelPower:n.fuelRate*n.fuelEnergy;
    if(!Number.isFinite(power)||power>1e15)throw Error(uiText('Некорректный расход поглотителя топлива'));
    n.fuelExpanded=true;n.inputs[0].item=n.fuelSinkMode==='item'&&n.fuelItem?n.fuelItem:'Fuel';
    n.inputs[0].operationRate=n.fuelSinkMode==='power'?power:power/n.fuelEnergy;
    n.inputs[0].fuelConsumer={power,categories:[],...(n.fuelSinkMode==='item'?{exactItem:n.fuelItem||'',requireItem:true}:{}),...(n.fuelSinkMode==='power'?{}:{rejectPower:true})};
   }
  }
  if(n.kind==='portal'){
   if(typeof n.channel!=='string'||!n.channel.trim()||n.channel.trim().length>80||!['in','out'].includes(n.direction))throw Error(uiText("У портала должны быть ID до 80 символов и направление"));n.channel=n.channel.trim();
  }
  if(n.kind==='preview')n.collapsed=false;
  if(n.kind==='preview'||n.kind==='portal'){
   if(n.inputs.length!==1||n.outputs.length!==1)throw Error(uiText("У предпросмотра должен быть строго один вход и один выход"));
   n.seconds=1;n.machines=1;n.efficiency=100;n.resources=[];n.inputs[0].acceptTags=[];n.inputs[0].matchData={};n.inputs[0].followSource=true;
   n.outputs[0]={...n.outputs[0],action:'pass',sourceInput:0,change:{},amount:n.inputs[0].amount,requirement:0};
  }
  if(typeof (n.subtitle??'')!=='string'||(n.subtitle??'').length>160)throw Error(uiText("Подназвание должно быть короче 160 символов"));
  n.inputs=n.inputs.map(r=>normalizeRow(r,'input',n.inputs.length));n.outputs=n.outputs.map(r=>normalizeRow(r,'output',n.inputs.length));
  for(let i=0;!routing(n)&&i<n.inputs.length;i++){const amount=n.outputs.filter(r=>['modify','pass'].includes(r.action)&&r.sourceInput===i).reduce((s,r)=>s+r.amount,0);if(amount>n.inputs[i].amount+1e-9)throw Error(uiText("Нельзя изменить больше предметов, чем поступает на выбранный вход"));}
  if(!Array.isArray(n.resources??[])||(n.resources??[]).length>100)throw Error(uiText("Некорректные глобальные ресурсы"));
  for(const r of n.resources??[]){
   if(typeof r.name!=='string'||!r.name.trim()||r.name.length>80||!Number.isFinite(r.amount)||Math.abs(r.amount)>1e12)throw Error(uiText("У ресурса должны быть название и сумма за штуку"));
   const basis=resourceBasis(n,r);if(!['inputs','outputs'].includes(basis.side)||!Number.isInteger(basis.index)||!n[basis.side][basis.index]||n[basis.side][basis.index].consumerId)throw Error(uiText("Выберите предмет для расчёта глобального ресурса"));
   r.side=basis.side;r.index=basis.index;
  }
  return n;
 }
 function baseVariant(row,library){
  const definition=row.virtualFuel?.universal?null:(library.items||[]).find(i=>key(i.name)===key(row.item));
  const variant={base:definition?.name||row.item,tags:tags(definition?.tags??[]),data:data(definition?.data??{}),history:[],...((row.virtualFuel||definition?.fuel)?{fuel:consumption.fuel(row.virtualFuel||definition.fuel)}:{})};
  const patch=change(row.change);variant.tags=[...new Set([...variant.tags,...patch.tagsAdd])].filter(t=>!patch.tagsRemove.includes(t)).sort();variant.data=mergeData(variant.data,patch.data);return identify(variant);
 }
 function identify(v){v.key=stable({base:key(v.base),tags:v.tags,data:v.data,history:v.history,...(v.fuel?{fuel:v.fuel}:{})});return v;}
 function transform(v,row,node){
  if(row.action==='pass')return v;
  const id=node.id+'/'+row.id;if(v.history.some(h=>h.id===id))return null;
  const patch=change(row.change),merged=mergeData(v.data,patch.data),initialTags=[...new Set([...v.tags,...patch.tagsAdd])].filter(t=>!patch.tagsRemove.includes(t)).sort(),processed=patch.script?scripts.run(scripts.compile(patch.script),merged,initialTags):{data:merged,tags:initialTags},next={...(v.fuel?{fuel:v.fuel}:{}),base:v.base,tags:tags(processed.tags),data:data(processed.data),history:[...v.history,{id,recipe:node.recipeName||node.name,label:patch.label||node.recipeName||node.name,before:copy(v.data),after:copy(processed.data),tagsAdd:processed.tags.filter(t=>!v.tags.includes(t)),tagsRemove:v.tags.filter(t=>!processed.tags.includes(t)),...(patch.script?{script:patch.script}:{})}]};return identify(next);
 }
 function accepts(variant,row){
  if(row.acceptVariantKey)return variant?.key===row.acceptVariantKey;
  if(!variant)return false;
  if(row.fuelConsumer){if(row.fuelConsumer.requireItem&&!row.fuelConsumer.exactItem)return false;if(row.fuelConsumer.exactItem&&key(variant.base)!==key(row.fuelConsumer.exactItem))return false;if(row.fuelConsumer.rejectPower&&variant.fuel?.energyOnly)return false;return consumption.accepts(variant,row.fuelConsumer);}
  return ((row.acceptTags?.length)?row.acceptTags.every(t=>variant.tags.includes(key(t))):row.followSource||key(variant.base)===key(row.item))&&subset(row.matchData,variant.data);
 }
 function label(variant){const history=variant.history.map(h=>h.label);return variant.base+(history.length?' · '+history.join(' → '):'');}
 function calculateCore(nodes,edges,library){
  const errors=Object.create(null),attempt=(v,row,n)=>{if(n.disabled)return null;try{return transform(v,row,n);}catch(err){errors[n.id]=err.message;return null;}};
  for(const n of nodes)if(n.kind==='preview'&&(n.inputs.length!==1||n.outputs.length!==1||edges.filter(e=>e.to===n.inputs[0].id).length>1))throw Error(uiText("Предпросмотр принимает строго один входной предмет"));
  const registry=new Map(),inputs=new Map(),outputs=new Map();
  for(const n of nodes){n.inputs.forEach(r=>inputs.set(r.id,{node:n,row:r}));n.outputs.forEach(r=>{outputs.set(r.id,{node:n,row:r});registry.set(r.id,new Map());if(!['modify','pass'].includes(r.action)){const v=baseVariant(r,library);registry.get(r.id).set(v.key,v);}});}
  const candidates=input=>{const variants=new Map();for(const e of edges)if(e.to===input.id)for(const v of registry.get(e.from)?.values()||[])if(accepts(v,input))variants.set(v.key,v);if(!variants.size&&inputs.get(input.id)?.node.calculationMode==='backward'){const reference=input.fuelConsumer?(library.items||[]).find(i=>consumption.accepts({fuel:i.fuel},input.fuelConsumer)):null;const v=baseVariant(reference?{item:reference.name}:input,library);if(!input.fuelConsumer||consumption.accepts(v,input.fuelConsumer))variants.set(v.key,v);}return [...variants.values()];};
  let grew=true;
  while(grew){grew=false;for(const n of nodes)for(const row of n.outputs)if(['modify','pass'].includes(row.action)){
   const source=n.inputs[row.sourceInput];if(!source)continue;
   for(const v of (routing(n)?[...new Map(n.inputs.flatMap(r=>candidates(r)).map(v=>[v.key,v])).values()]:candidates(source))){const next=attempt(v,row,n);if(next&&!registry.get(row.id).has(next.key)){if(registry.get(row.id).size>=64)throw Error(uiText("Более 64 вариантов в одном выходе: уточните теги входа или разорвите цикл изменений"));registry.get(row.id).set(next.key,next);grew=true;}}
  }}
  const expanded=[],portClones=new Map(),nodeClones=new Map();
  const previewCapacity=Math.max(1,nodes.reduce((s,n)=>s+(n.kind==='sink'&&n.sinkMode==='limited'?(n.limit??1):!routing(n)&&!['preview','portal','sink','script'].includes(n.kind)?n.inputs.reduce((v,r)=>v+model.rate(n,r),0):0),0)+nodes.filter(n=>!routing(n)&&!['preview','portal','sink','script'].includes(n.kind)).reduce((s,n)=>s+n.outputs.reduce((v,r)=>v+model.rate(n,r),0),0));
  function register(id,cloneId){if(!portClones.has(id))portClones.set(id,[]);portClones.get(id).push(cloneId);}
  for(const n of nodes){
   if(routing(n)){
    const variants=[...new Map(n.inputs.flatMap(r=>candidates(r)).map(v=>[v.key,v])).values()];
    for(const [j,v] of variants.entries()){
     const id='@'+n.id+':'+j,clone={...n,id,activityGroup:n.id,inputs:[],outputs:[]};
     for(const side of ['inputs','outputs'])n[side].forEach((r,i)=>{const row={...r,id:id+':'+side+i,routingPort:r.id,amount:previewCapacity};if(side==='inputs')row.acceptVariantKey=v.key;else{row.item=v.base;row.variant=v;}clone[side].push(row);register(r.id,row.id);});
     expanded.push(clone);if(!nodeClones.has(n.id))nodeClones.set(n.id,[]);nodeClones.get(n.id).push(id);
    }continue;
   }
   const selected=[...new Set([...n.outputs.filter(r=>['modify','pass'].includes(r.action)).map(r=>r.sourceInput),...n.inputs.flatMap((r,i)=>r.fuelConsumer?[i]:[])])];let combinations=[new Map()];
   for(const index of selected){const choices=candidates(n.inputs[index]);combinations=combinations.flatMap(c=>choices.map(v=>new Map([...c,[index,v]])));if(combinations.length>64)throw Error(uiText("Слишком много комбинаций вариантов: уточните теги или данные входов"));}
   if(!combinations.length)combinations=[null];
   combinations.forEach((combination,j)=>{
    const id=`@${n.id}:${j}`,clone={...n,id,operationEfficiency:n.efficiency??100,activityGroup:n.id,...(n.calculationMode==='backward'?{planningFactor:backwardFactor(n)}:{}),efficiency:combination&&!n.disabled?(n.efficiency??100):0,inputs:[],outputs:[]};
    n.inputs.forEach((r,i)=>{const row={...r,id:id+':i:'+i};if(combination?.has(i)){row.acceptVariantKey=combination.get(i).key;if(r.fuelConsumer){row.operationRate=r.fuelConsumer.power/combination.get(i).fuel.energy;row.item=combination.get(i).base;}}clone.inputs.push(row);register(r.id,row.id);});
    n.outputs.forEach((r,i)=>{const v=['modify','pass'].includes(r.action)?(combination?.has(r.sourceInput)?attempt(combination.get(r.sourceInput),r,n):null):baseVariant(r,library);if(!v){clone.efficiency=0;return;}const row={...r,id:id+':o:'+i,item:v.base,variant:v};clone.outputs.push(row);register(r.id,row.id);});
    if(['preview','portal','sink','script'].includes(n.kind)){clone.seconds=1;clone.machines=1;clone.efficiency=combination&&!n.disabled?100:0;for(const row of [...clone.inputs,...clone.outputs])row.amount=n.kind==='sink'&&n.sinkMode==='limited'?n.limit:previewCapacity;}
    if(n.kind==='source'&&n.sourceMode==='demand'){clone.seconds=1;for(const row of clone.outputs)row.amount=previewCapacity;}expanded.push(clone);if(!nodeClones.has(n.id))nodeClones.set(n.id,[]);nodeClones.get(n.id).push(id);
   });
  }
  const eInputs=new Map(expanded.flatMap(n=>n.inputs.map(r=>[r.id,r]))),eOutputs=new Map(expanded.flatMap(n=>n.outputs.map(r=>[r.id,r]))),links=[];
  for(const edge of edges)for(const from of portClones.get(edge.from)||[])for(const to of portClones.get(edge.to)||[])if(accepts(eOutputs.get(from)?.variant,eInputs.get(to)))links.push({id:edge.id+':'+links.length,from,to,original:edge.id});
  const result=model.calculateActual(expanded,links),actual={inputs:Object.create(null),outputs:Object.create(null),flows:Object.create(null),utilization:Object.create(null),goals:Object.create(null),resourcesByNode:Object.create(null)};
  // Availability is checked against one demand port per original input. Alternative
  // variant combinations must not reserve or count the same supply multiple times.
  const availabilityNodes=[...expanded.map((n,i)=>({...n,id:'supply:'+i,inputs:[],outputs:n.outputs.map(r=>({...r,amount:r.amount*(result.utilization[n.id]||0)}))})),...nodes.map((n,i)=>({...n,id:'demand:'+i,outputs:[]}))],availabilityLinks=[];
  for(const edge of edges)for(const from of portClones.get(edge.from)||[]){const target=inputs.get(edge.to)?.row;if(target&&accepts(eOutputs.get(from)?.variant,target))availabilityLinks.push({id:'availability:'+availabilityLinks.length,from,to:edge.to});}
  const priorityRouting=nodes.some(n=>routing(n)||n.calculationMode==='backward'||n.kind==='source'&&n.sourceMode==='demand');
  const availability=model.calculate(availabilityNodes,availabilityLinks);
  // Fuel alternatives share one energy demand. This avoids reserving the same
  // machine's full power once per candidate fuel and keeps unrelated ingredient
  // bottlenecks from appearing as a fuel shortage.
  const energySupplies=expanded.map((n,i)=>({id:'energy-supply:'+i,seconds:1,machines:1,efficiency:100,inputs:[],outputs:n.outputs.filter(r=>r.variant?.fuel).map(r=>({id:r.id,item:'@energy',amount:(result.outputs[r.id]?.actualRate||0)*r.variant.fuel.energy}))}));
  const energyDemands=nodes.map((n,i)=>({id:'energy-demand:'+i,seconds:1,machines:1,efficiency:100,inputs:n.inputs.flatMap(r=>{const energy=r.fuelConsumer?1:baseVariant(r,library).fuel?.energy;const amount=r.fuelConsumer?(n.disabled||!(n.efficiency??100)||!(n.baseEfficiency??100)?0:r.fuelConsumer.power*n.machines*(n.calculationMode==='backward'?backwardFactor(n):1)):model.rate(n,r)*(energy||0);return amount>0?[{id:r.id,item:'@energy',amount}]:[];}),outputs:[]}));
  const energyInputIds=new Set(energyDemands.flatMap(n=>n.inputs.map(r=>r.id))),energyLinks=availabilityLinks.filter(e=>energyInputIds.has(e.to)&&eOutputs.get(e.from)?.variant?.fuel);
  const energyAvailability=model.calculate([...energySupplies,...energyDemands],energyLinks);
  actual.errors=errors;actual.variantFlows=Object.create(null);for(const e of edges){actual.flows[e.id]=0;actual.variantFlows[e.id]=[];}
  for(const e of links){const rate=result.flows[e.id]||0;actual.flows[e.original]+=rate;if(rate>1e-9)actual.variantFlows[e.original].push({variant:eOutputs.get(e.from).variant,rate});}
  for(const n of nodes){
   actual.utilization[n.id]=(nodeClones.get(n.id)||[]).reduce((s,id)=>s+(result.utilization[id]||0),0);
   for(const type of ['inputs','outputs'])for(const row of n[type]){
    const clones=(portClones.get(row.id)||[]).map(id=>result[type][id]).filter(Boolean),variantMap=new Map();
    const entry={node:n.id,item:row.item,rate:model.rate(n,row),actualRate:clones.reduce((s,e)=>s+e.actualRate,0),variants:[]};if(n.calculationMode==='backward'&&type==='inputs')entry.rate*=backwardFactor(n);
    if(type==='outputs'){
     entry.sent=clones.reduce((s,e)=>s+e.sent,0);
     for(const id of portClones.get(row.id)||[]){const v=eOutputs.get(id)?.variant,e=result.outputs[id];if(!v||!e)continue;if(!variantMap.has(v.key))variantMap.set(v.key,{variant:v,rate:0,sent:0});variantMap.get(v.key).rate+=e.actualRate;variantMap.get(v.key).sent+=e.sent;}
    }else{
     entry.received=clones.reduce((s,e)=>s+e.received,0);entry.available=Math.min(entry.rate,Math.max(entry.received,priorityRouting?entry.received:(availability.inputs[row.id]?.received||0)));entry.shortage=Math.max(0,entry.rate-entry.available);
     for(const link of links)if((portClones.get(row.id)||[]).includes(link.to)){const amount=result.flows[link.id]||0,v=eOutputs.get(link.from).variant;if(!variantMap.has(v.key))variantMap.set(v.key,{variant:v,rate:0});variantMap.get(v.key).rate+=amount;}
    }
    if(row.fuelConsumer&&type==='inputs'){
     const utilization=actual.utilization[n.id],referenceRate=entry.rate;
     if(utilization>1e-9)entry.rate=entry.actualRate/utilization;
     entry.energyRequired=n.disabled?0:row.fuelConsumer.power*n.machines*(n.calculationMode==='backward'?backwardFactor(n):1);
     entry.energyReceived=[...variantMap.values()].reduce((sum,v)=>sum+v.rate*(v.variant.fuel?.energy||0),0);
     const energyAvailable=Math.max(entry.energyReceived,energyAvailability.inputs[row.id]?.received||0);
     const energyRatio=entry.energyRequired>0?Math.min(1,energyAvailable/entry.energyRequired):1;
     entry.available=entry.rate*energyRatio;entry.shortage=Math.max(0,entry.rate-entry.available);
     if(!entry.rate&&referenceRate)entry.rate=referenceRate;
    }
    entry.variants=[...variantMap.values()];if(type==='inputs'&&!row.fuelConsumer&&!entry.variants.length)entry.unmatchedVariant=baseVariant({item:row.item},library);if(n.kind==='source'&&n.sourceMode==='demand'&&type==='outputs'){entry.actualRate=entry.sent;entry.rate=entry.sent;for(const v of entry.variants)v.rate=v.sent;}if(routing(n)||n.kind==='preview'||n.kind==='portal'){entry.rate=entry.actualRate;entry.shortage=0;entry.passThrough=true;}actual[type][row.id]=entry;
    if(n.kind==='sink'||n.kind==='script'){entry.rate=entry.actualRate;entry.shortage=0;}
   }
   const required=n.disabled?[]:n.outputs.filter(r=>(r.requirement??0)>0),met=required.length>0&&required.every(r=>actual.outputs[r.id].actualRate+1e-7>=r.requirement);actual.goals[n.id]={specified:required.length>0,met};
   for(const r of n.inputs){const e=actual.inputs[r.id];e.physicalShortage=e.shortage;if(met&&n.calculationMode!=='backward')e.shortage=0;}
   for(const r of n.outputs)actual.outputs[r.id].shortage=n.disabled?0:Math.max(0,(r.requirement??0)-actual.outputs[r.id].actualRate);
   actual.resourcesByNode[n.id]=(n.resources||[]).map(r=>{const basis=resourceBasis(n,r),row=n[basis.side]?.[basis.index];return {name:r.name,rate:r.amount*(row?actual[basis.side][row.id]?.actualRate||0:0)};});
   const working=n.disabled||!(n.efficiency??100)||!(n.baseEfficiency??100)?0:(actual.utilization[n.id]||0)*n.machines;
   for(const c of n.consumers||[])if(c.kind==='resource')actual.resourcesByNode[n.id].push({name:c.name,rate:-c.rate*working,...(c.unit?{unit:c.unit}:{})});
   if(n.kind==='passive')for(const r of n.passiveResources||[])actual.resourcesByNode[n.id].push({...r,rate:n.disabled?0:r.rate});
  }
  actual.totals=model.totalsForNodes(actual,new Set(nodes.map(n=>n.id)));actual.globalTotals=resourceTotals(actual,new Set(nodes.map(n=>n.id)));return actual;
 }
 // Fuel is an optional accounting pass; it never limits production.
 function calculate(nodes,edges,library){
  const fuelPorts=new Set(nodes.flatMap(n=>n.inputs.filter(r=>r.fuelConsumer).map(r=>r.id)));
  const mainNodes=nodes.map(n=>({...n,...(n.kind==='source'&&n.fuelSource?{sourceMode:'fixed',outputs:n.outputs.map(r=>({...r,amount:0}))}:{}),inputs:n.inputs.filter(r=>!r.fuelConsumer)}));
  if(!fuelPorts.size)return classifyFuel(calculateCore(mainNodes,edges,library),nodes,edges,library);
  const result=calculateCore(mainNodes,edges.filter(e=>!fuelPorts.has(e.to)),library);
  const fuelNodes=[],relay=new Set();
  for(const n of nodes){
   if(['preview','portal','splitter','collector','counter'].includes(n.kind)){fuelNodes.push({...n,resources:[],consumers:[]});relay.add(n.id);continue;}
   const outputs=n.outputs.map(r=>{const entry=result.outputs[r.id],name=entry?.variants[0]?.variant.base||r.item;return {...r,item:name,amount:n.fuelSource?model.rate(n,r):Math.max(0,(entry?.actualRate||0)-(entry?.sent||0)),chance:100,action:'create',change:{},requirement:0};});
   if(!n.fuelSink)fuelNodes.push({...n,kind:n.kind==='source'?'source':undefined,sourceMode:n.sourceMode==='fuel'?'demand':n.sourceMode,calculationMode:'forward',seconds:1,machines:1,efficiency:n.disabled||!(n.efficiency??100)||!(n.baseEfficiency??100)?0:100,baseEfficiency:100,inputs:[],outputs,resources:[],consumers:[]});
   const fuel=n.inputs.filter(r=>r.fuelConsumer);
   if(n.fuelExpanded===true&&fuel.length){
    const work=n.disabled?0:n.fuelSink?1:(result.utilization[n.id]||0),id='@fuel:'+n.id;
    fuelNodes.push({id,name:n.name,kind:n.fuelSink?'sink':undefined,sinkMode:'limited',limit:1,seconds:1,machines:n.machines,efficiency:100,baseEfficiency:100,inputs:fuel.map(r=>({...r,fuelConsumer:{...r.fuelConsumer,power:r.fuelConsumer.power*work},operationRate:r.operationRate*work})),outputs:[]});
   }
  }
  const fixedFuelPower=fuelNodes.reduce((sum,n)=>sum+(!n.outputs.length||n.kind==='source'&&n.sourceMode==='demand'?0:n.outputs.reduce((power,row)=>power+model.rate(n,row)*(baseVariant(row,library).fuel?.energy||0),0)),0);
  for(const n of fuelNodes)if(n.kind==='sink'&&nodes.some(source=>source.fuelSink&&'@fuel:'+source.id===n.id&&source.sinkMode==='all'))for(const row of n.inputs){row.fuelConsumer.power=fixedFuelPower;row.operationRate=fixedFuelPower;}
  const visibleFuel=new Set(nodes.filter(n=>n.fuelExpanded===true).flatMap(n=>n.inputs.filter(r=>r.fuelConsumer).map(r=>r.id)));
  const fuelEdges=edges.filter(e=>!fuelPorts.has(e.to)||visibleFuel.has(e.to));
  // Ordinary recipe inputs are already reserved in the production pass.
  const fuelInputIds=new Set(fuelNodes.flatMap(n=>n.inputs.map(r=>r.id))),fuelOutputIds=new Set(fuelNodes.flatMap(n=>n.outputs.map(r=>r.id)));
  const fuelResult=visibleFuel.size?calculateCore(fuelNodes,fuelEdges.filter(e=>fuelInputIds.has(e.to)&&fuelOutputIds.has(e.from)),library):null;
  for(const e of edges){result.flows[e.id]=(result.flows[e.id]||0)+(fuelResult?.flows[e.id]||0);result.variantFlows[e.id]=[...(result.variantFlows[e.id]||[]),...(fuelResult?.variantFlows[e.id]||[])];}
  for(const n of nodes){
   for(const r of n.inputs.filter(r=>r.fuelConsumer)){
    const entry=fuelResult?.inputs[r.id];result.inputs[r.id]=entry?{...entry,node:n.id}:n.fuelSink&&!n.disabled?{node:n.id,item:r.item,rate:0,actualRate:0,received:0,available:0,shortage:0,energyRequired:r.fuelConsumer.power,energyReceived:0,variants:[]}:{node:n.id,item:r.item,rate:0,actualRate:0,received:0,available:0,shortage:0,energyRequired:0,energyReceived:0,variants:[]};
    if(n.fuelSink&&n.sinkMode==='all')result.inputs[r.id].energyRequired=result.inputs[r.id].energyReceived||0;
   }
   for(const r of n.outputs){const original=result.outputs[r.id],extra=fuelResult?.outputs[r.id];if(!original||!extra)continue;original.sent+=extra.sent||0;if(!relay.has(n.id)&&!n.fuelSource){original.fuelSent=(original.fuelSent||0)+(extra.sent||0);original.fuelSentByVariant??={};for(const v of extra.variants||[])original.fuelSentByVariant[v.variant.key]=(original.fuelSentByVariant[v.variant.key]||0)+(v.sent||0);}
    if(relay.has(n.id)||n.kind==='source'&&(n.fuelSource||['demand','fuel'].includes(n.sourceMode))){original.actualRate+=extra.actualRate||0;original.rate+=extra.rate||0;}
    for(const v of extra.variants||[]){const old=original.variants.find(x=>x.variant.key===v.variant.key);if(old){old.sent=(old.sent||0)+(v.sent||0);if(relay.has(n.id)||n.kind==='source'&&(n.fuelSource||['demand','fuel'].includes(n.sourceMode)))old.rate+=v.rate;}else if(v.sent>0)original.variants.push({...v});}
   }
   if(relay.has(n.id))for(const r of n.inputs){const original=result.inputs[r.id],extra=fuelResult?.inputs[r.id];if(!original||!extra)continue;for(const field of ['actualRate','received','available','rate'])original[field]=(original[field]||0)+(extra[field]||0);original.variants.push(...extra.variants);}
  }
  return classifyFuel(result,nodes,edges,library);
 }
 function classifyFuel(result,nodes,edges,library){
  const fuelInputs=new Set(nodes.flatMap(n=>n.inputs.filter(r=>r.fuelConsumer).map(r=>r.id)));
  for(const n of nodes){for(const row of n.inputs)if(fuelInputs.has(row.id)&&result.inputs[row.id])result.inputs[row.id].category='fuel';for(const row of n.outputs)if(n.fuelSource&&result.outputs[row.id])result.outputs[row.id].category='fuel';}
  for(const n of nodes)for(const row of n.inputs.filter(r=>r.fuelConsumer)){
   const entry=result.inputs[row.id];if(!entry||!entry.energyRequired)continue;
   // A missing fuel supply still has a real demand. With no concrete item/energy
   // density selected, its only meaningful unit is power rather than item count.
   const variants=entry.variants||[],energy=variants.reduce((sum,v)=>sum+v.rate*(v.variant.fuel?.energy||0),0),missing=Math.max(0,model.balancedDifference(entry.energyRequired,entry.energyReceived));
   if(variants.length&&energy>0)entry.fuelDemand=variants.map(v=>{const share=v.rate*(v.variant.fuel?.energy||0)/energy,perItem=v.variant.fuel?.energy||1;return {variant:v.variant,required:entry.energyRequired*share/perItem,shortage:missing*share/perItem};});
   else {const concrete=library?.items?.find(i=>key(i.name)===key(row.item)&&i.fuel),perItem=concrete?.fuel.energy||1;entry.fuelDemand=[{item:row.item,baseItem:row.item,unit:concrete?undefined:'W',required:entry.energyRequired/perItem,shortage:missing/perItem}];}
  }
  result.totals=model.totalsForNodes(result,new Set(nodes.map(n=>n.id)));return result;
 }
 function resourceTotals(calculation,ids){const totals=new Map();for(const id of ids)for(const r of calculation.resourcesByNode?.[id]||[]){const k=key(r.name);if(!totals.has(k))totals.set(k,{name:r.name,income:0,expense:0,net:0});const t=totals.get(k);if(r.unit)t.unit=r.unit;t.net+=r.rate;if(r.rate>=0)t.income+=r.rate;else t.expense-=r.rate;}return [...totals.values()];}
 function resourceBasis(n,r={}){return {side:r.side??(n.outputs.length?'outputs':'inputs'),index:r.index??0};}
 const api={normalizeYieldParts,yieldMean,backwardFactor,tags,data,change,normalizeRow,validateNode,baseVariant,transform,accepts,label,calculate,resourceTotals,resourceBasis};
 if(typeof module!=='undefined')module.exports=api;else root.FactorySemantics=api;
})(globalThis);
