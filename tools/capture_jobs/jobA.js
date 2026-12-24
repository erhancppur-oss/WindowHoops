const L=require('./lib.js');
module.exports = async ({ ev, shot, step }) => { await ev(L.aim);
  for (const [lv, lane, skin, pre] of JSON.parse(process.env.LV)) {
    await ev(L.level(lv, skin, 100*lv+350)); await step(pre);
    await ev(`Game.throwBall(__aim(${lane}).A);1`); await step(30); let log='';
    for (let i = 0; i < 24; i++) { await step(i<12?6:5); log+=await ev(`Ball.state[0]+Ball.pos.z.toFixed(1)+' '`); await shot(`l${lv}-${String(i).padStart(2,'0')}`); }
    console.log(lv, log);
  }
};
