const L=require('./lib.js');
module.exports = async ({ ev, data, step }) => { await ev(L.aim);
  await ev(`window.__hero=(w,h,pos,look,fov,bp,rot,sc)=>{Game.camera=()=>{};renderer.setPixelRatio(1);renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=fov;camera.updateProjectionMatrix();camera.position.set(...pos);camera.lookAt(...look);Ball.group.visible=true;Ball.group.position.set(...bp);Ball.group.scale.setScalar(sc||1);Ball.mesh.rotation.set(...rot);Ball.wallSh.visible=Ball.groundSh.visible=false;Guide.hide();renderer.render(scene,camera);const u=renderer.domElement.toDataURL('image/png');return u};1`);
  await ev(L.level(3,'classic',0)); await step(100);
  await ev(`Game.throwBall(__aim(.35).A);1`);
  for (let i=0;i<200;i++){ await step(2); if (await ev(`World.colliders.some(c=>c.kind==='pot'&&!c.alive)`)) break; }
  await step(9); await ev(`scene.traverse(o=>{if(o.isSprite&&o.visible)o.visible=false});1`);
  console.log(await ev(`JSON.stringify([World.targets[0].x,World.targets[0].y,World.targets[0].w,World.targets[0].h,World.E,BALL_R])`));
  await data('f1', `__hero(2048,1000,[-1.6,1.9,4.6],[-1.55,3.05,0],50,[-.15,2.85,2.0],[.5,.6,.35])`);
  await data('f2', `__hero(2048,1000,[-3.4,2.2,4.4],[-1.3,3.1,0],46,[-.7,2.75,1.7],[.4,.9,.35])`);
  await data('i1', `__hero(1024,1024,[-.3,2.6,4.2],[-.42,3.15,0],38,[-.55,3.0,2.2],[.45,.7,.35])`);
  await data('i2', `__hero(1024,1024,[-1.5,2.3,3.6],[-.4,3.1,0],44,[-.95,2.85,1.6],[.45,.7,.35])`);
};
