// Launcher icon source: the store icon's scene with extra bleed for adaptive-icon masks.
const L=require('./lib.js'), fs=require('fs');
module.exports = async ({ ev, data }) => {
  await ev(fs.readFileSync(__dirname+'/jobH.js','utf8').match(/window\.__hero[\s\S]*?return u\};1/)[0]);
  await ev(fs.readFileSync(__dirname+'/jobK.js','utf8').match(/window\.__cat=[\s\S]*?return __cat\(\)\};1/)[0]);
  for(let b=0;b<7;b++){ await ev(L.level(6,'classic',0));
    const c=await ev(`__till(.1)`), hw=1.45, lx=c+.1, ly=6.43, k=2.5;
    await data('wide'+b,`__hero(1536,1536,[${lx},${ly},3],[${lx},${ly},0],${2*Math.atan(hw/3)*180/Math.PI},[${lx-.29/k},${ly+.2/k},1.8],[.45,.7,.35])`);
  }
};
