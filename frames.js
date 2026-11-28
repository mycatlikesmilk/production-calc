(function(root){
 const M=typeof module!=='undefined'?require('./model.js'):root.FactoryModel;
 function contains(frame,node){const box=M.nodeLayout(node);return node.id!==frame.id&&node.x>=frame.x&&node.y>=frame.y&&node.x+box.width<=frame.x+frame.width&&node.y+box.height<=frame.y+frame.height;}
 function members(nodes,frames){const result=new Set(frames.map(n=>n.id));let changed=true;while(changed){changed=false;for(const f of nodes.filter(n=>n.kind==='frame'&&result.has(n.id)))for(const n of nodes)if(!result.has(n.id)&&contains(f,n)){result.add(n.id);changed=true;}}return result;}
 function validate(n){if(n.inputs.length||n.outputs.length||![n.width,n.height].every(v=>Number.isFinite(v)&&v>=1)||!/^#[0-9a-f]{6}$/i.test(n.fillColor||'')||!/^#[0-9a-f]{6}$/i.test(n.borderColor||'')||!['solid','dashed','dotted','double','none'].includes(n.borderStyle)||!Number.isFinite(n.borderWidth)||n.borderWidth<0||n.borderWidth>24||!Number.isFinite(n.fillOpacity)||n.fillOpacity<0||n.fillOpacity>1)throw Error('Invalid frame settings');return n;}
 const api={contains,members,validate};if(typeof module!=='undefined')module.exports=api;else root.FactoryFrames=api;
})(globalThis);
