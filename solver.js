// Two-phase simplex for bounded production activity constraints A*x <= b, x >= 0.
(function(root){
 function solve(A,b,c){
  const m=b.length,n=c.length,eps=1e-9,B=new Int32Array(m),N=new Int32Array(n+1),D=Array.from({length:m+2},()=>new Float64Array(n+2));
  for(let i=0;i<m;i++){D[i].set(A[i]);B[i]=n+i;D[i][n]=-1;D[i][n+1]=b[i];}
  for(let j=0;j<n;j++){N[j]=j;D[m][j]=-c[j];}N[n]=-1;D[m+1][n]=1;
  function pivot(r,s){
   const inv=1/D[r][s];
   for(let i=0;i<m+2;i++)if(i!==r){const mul=D[i][s]*inv;if(mul!==0)for(let j=0;j<n+2;j++)if(j!==s)D[i][j]-=D[r][j]*mul;}
   for(let j=0;j<n+2;j++)if(j!==s)D[r][j]*=inv;
   for(let i=0;i<m+2;i++)if(i!==r)D[i][s]*=-inv;
   D[r][s]=inv;const old=B[r];B[r]=N[s];N[s]=old;
  }
  function simplex(phase){
   const objective=phase===1?m+1:m;
   while(true){
    let s=-1;for(let j=0;j<=n;j++){if(phase===2&&N[j]===-1)continue;if(s===-1||D[objective][j]<D[objective][s]-eps||(Math.abs(D[objective][j]-D[objective][s])<=eps&&N[j]<N[s]))s=j;}
    if(s===-1||D[objective][s]>=-eps)return true;
    let r=-1;for(let i=0;i<m;i++){if(D[i][s]<=eps)continue;const ratio=D[i][n+1]/D[i][s],best=r===-1?Infinity:D[r][n+1]/D[r][s];if(r===-1||ratio<best-eps||(Math.abs(ratio-best)<=eps&&B[i]<B[r]))r=i;}
    if(r===-1)return false;pivot(r,s);
   }
  }
  let r=-1;for(let i=0;i<m;i++)if(r===-1||D[i][n+1]<D[r][n+1])r=i;
  if(r!==-1&&D[r][n+1]<-eps){
   pivot(r,n);if(!simplex(1)||D[m+1][n+1]<-eps||Math.abs(D[m+1][n+1])>eps)return null;
   for(let i=0;i<m;i++)if(B[i]===-1){let s=-1;for(let j=0;j<=n;j++)if(Math.abs(D[i][j])>eps&&(s===-1||N[j]<N[s]))s=j;if(s!==-1)pivot(i,s);}
  }
  if(!simplex(2))return null;
  const solution=new Float64Array(n);for(let i=0;i<m;i++)if(B[i]>=0&&B[i]<n)solution[B[i]]=D[i][n+1];
  return {solution,value:D[m][n+1]};
 }
 if(typeof module!=='undefined')module.exports={solve};else root.FactorySolver={solve};
})(globalThis);
