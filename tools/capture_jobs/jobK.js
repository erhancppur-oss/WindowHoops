const L=require('./lib.js'), fs=require('fs');
module.exports = async ({ ev, data }) => {
  const src=fs.readFileSync(__dirname+'/jobH.js','utf8').match(/window\.__hero[\s\S]*?return u\};1/)[0];
  await ev(src);
  await ev(`window.__cat=()=>{const k=World.colliders.find(c=>c.kind==='cat');return (k.min.x+k.max.x)/2};window.__till=o=>{for(let i=0;i<1500;i++){const a=__cat();__step(1);const b=__cat();if(b>a&&Math.abs(b-(.35+o))<.03)break}FX.glow.clear();return __cat()};1`);
  for(let b=0;b<5;b++){ await ev(L.level(6,'classic',0));
    const c=await ev(`__till(.1)`), ty=6.7;
    const ic=(n,hw,lx,ly,bx,by)=>{const D=3,z=1.8,k=D/(D-z);return data(n,`__hero(1024,1024,[${lx},${ly},${D}],[${lx},${ly},0],${2*Math.atan(hw/D)*180/Math.PI},[${lx+bx/k},${ly+by/k},${z}],[.45,.7,.35])`)};
    await ic('e'+b,.8,c+.1,ty-.27,-.29,.2);
    await ev(`__till(.42)`);
    await data('hero'+b,`__hero(2048,1000,[-.5,6.25,3.8],[-.5,6.55,0],39,[.02,6.78,1.95],[.5,.6,.35])`);
  }
};
