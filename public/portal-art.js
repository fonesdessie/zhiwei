// A projected torus knot. Each small face is shaded from the active theme.
export function drawRibbon(canvas){
  const ctx=canvas.getContext('2d');
  if(!ctx || !canvas.clientWidth)return;
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio,2);
  canvas.width=w*dpr;canvas.height=h*dpr;ctx.scale(dpr,dpr);
  const primary=getComputedStyle(document.documentElement).getPropertyValue('--theme-primary').trim();
  const rgb=primary.match(/[0-9a-f]{2}/gi).map(n=>parseInt(n,16));
  const ring=(t)=>{const r=1+.43*Math.cos(3*t);return [r*Math.cos(2*t),r*Math.sin(2*t),.47*Math.sin(3*t)]};
  const unit=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const scale=Math.min(w*.28,h*.42);
  const rows=[];
  for(let i=0;i<=180;i++){
    const t=i*Math.PI/90, p=ring(t),next=ring(t+.001),tangent=unit(next.map((v,k)=>v-p[k]));
    const across=unit(cross(tangent,[0,0,1])),up=cross(tangent,across);
    rows.push(Array.from({length:19},(_,j)=>{
      const angle=j*Math.PI/9+t, normal=across.map((x,k)=>x*Math.cos(angle)+up[k]*Math.sin(angle));
      const [x,y,z]=p.map((v,k)=>v+normal[k]*.20);
      return [w*.54+scale*(x+.24*y),h*.54+scale*(y*.68-z*.72),y*.72+z*.68,normal[2]*.6-normal[1]*.4-normal[0]*.25];
    }));
  }
  const faces=[];
  for(let i=0;i<180;i++)for(let j=0;j<18;j++)faces.push([rows[i][j],rows[i+1][j],rows[i+1][j+1],rows[i][j+1]]);
  faces.sort((a,b)=>a[0][2]-b[0][2]);
  for(const face of faces){
    const light=Math.min(.95,Math.max(.06,.44+face[0][3]*.58));
    ctx.fillStyle='rgb('+rgb.map(c=>Math.round(c*.65+(255-c*.65)*light)).join(',')+')';
    ctx.beginPath();face.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.65;ctx.stroke();
  }
}
