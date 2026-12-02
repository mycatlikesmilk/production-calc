(function(root){
 function progress(project,index,balanceTouched=false,ui={}){
  const source=project.nodes.find(n=>n.kind==='source'&&n.outputs.some(r=>r.item.trim().toLowerCase()==='ore'))||project.nodes.find(n=>n.kind==='source');
  const machine=project.nodes.find(n=>!n.kind&&n.recipeId==='tutorial-ingot'&&n.machines===2&&n.calculationMode!=='backward'&&!n.disabled);
  const sink=project.nodes.find(n=>n.kind==='sink');
  const raw=!!(source&&machine&&project.edges.some(e=>e.from===source.outputs[0]?.id&&e.to===machine.inputs[0]?.id));
  const plates=!!(machine&&sink&&project.edges.some(e=>e.from===machine.outputs[0]?.id&&e.to===sink.inputs[0]?.id));
  const rate=source&&!source.disabled&&source.sourceMode!=='demand'?source.outputs[0].amount/source.seconds:0;
  const near=v=>source?.outputs[0]?.item.trim().toLowerCase()==='ore'&&Math.abs(rate-v)<1e-8;
  const candidate=project.nodes.find(n=>!n.kind&&n.typeId==='tutorial-furnace')||machine;
  const goals={welcome:true,'place-source':!!source,'configure-source':near(4),'create-machine':!!candidate,recipe:candidate?.recipeId==='tutorial-ingot',machines:!!machine,'connect-source':raw,'place-sink':!!sink,'connect-sink':plates,shortage:raw&&plates&&near(2),restore:raw&&plates&&near(4),selection:!!machine&&ui.selected?.includes(machine.id),balance:raw&&plates&&near(4)&&balanceTouched&&!ui.selected?.length,library:!!ui.libraryOpen,finish:true};
  const legacy=['welcome','configure-source','machines','connect-source','connect-sink','shortage','balance','finish'];
  const complete=goals[typeof index==='number'?legacy[index]:index];
  return {source,machine,candidate,sink,raw,plates,rate,complete:!!complete};
 }
 function lessonLibrary(){return {items:[{name:'Ore',color:'#d9a66d'},{name:'Ingot',color:'#8baed4'}],nodeTypes:[{id:'tutorial-furnace',name:'Furnace',baseEfficiency:100,acceptAllRecipes:true,processTypes:[]}],recipes:[{id:'tutorial-ingot',name:'Ingot',processTypes:['Smelting'],seconds:1,inputs:[{item:'Ore',amount:2}],outputs:[{item:'Ingot',amount:1}]}]};}
 function begin(){
  projectRoot();
  const saved={state,navigation,selected,selectedEdge,selectedWirePoints,hoveredId,nodeInspector,recentTypeNames,selectionClipboard,libraryCatalogCache};
  navigation=[];selected=new Set();selectedEdge=null;selectedWirePoints=new Map();hoveredId=null;nodeInspector=null;selectionClipboard=null;
  const zoom=Math.max(.3,Math.min(.8,(window.innerWidth-440)/1080));
  state={...example(),theme:saved.state.theme,canvas:structuredClone(saved.state.canvas),name:'Tutorial',library:FactoryLibrary.normalize(lessonLibrary()),view:{x:24,y:Math.max(150,window.innerHeight*.28),zoom}};
  try{calculationSignature=null;render();renderLibrary();return saved;}catch(error){restore(saved);throw error;}
 }
 function restore(saved){({state,navigation,selected,selectedEdge,selectedWirePoints,hoveredId,nodeInspector,recentTypeNames,selectionClipboard,libraryCatalogCache}=saved);}
 function end(saved){
  stopViewMovement(false);drag=null;connection=null;clearBrush();resetProjectEditors();hideContextMenu();
  restore(saved);
  calculationSignature=null;render();renderLibrary();
 }
 const api={progress,lessonLibrary,begin,end};if(typeof module!=='undefined')module.exports=api;else root.FactoryTutorialCanvas=api;
})(globalThis);
