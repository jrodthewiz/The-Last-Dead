// Exact critically damped step with a constant goal over this time slice.
// A stopped simulation must not accumulate extra motion during a redraw.
export function shoulderSpring(frequency){
  let x=0,v=0;
  return {
    sample(goal,dt){
      if(dt>0){
        const d=x-goal,k=v+frequency*d,fade=Math.exp(-frequency*dt);
        x=goal+(d+k*dt)*fade;
        v=(v-frequency*k*dt)*fade;
      }
      return x;
    },
    reset(){x=v=0;}
  };
}

export function createShoulderCarry(){
  const lateral=shoulderSpring(14),drive=shoulderSpring(13),impact=shoulderSpring(24);
  const carry={x:0,y:0,z:0,yaw:0,pitch:0,roll:0};
  function reset(){lateral.reset();drive.reset();impact.reset();}
  return {reset,sample(stride,dt,sprint,landing,aim,free){
    const side=stride.lateral,forward=stride.forward;
    const load=lateral.sample(side,dt),surge=drive.sample(forward,dt);
    const dip=impact.sample(landing||0,dt);
    const stop=surge-forward,reverse=load-side;
    const step=stride.phase,swing=Math.sin(.5*step-.55);
    const press=Math.cos(step-.22),ease=Math.sin(step-.63);
    const running=sprint*free,weight=stride.weight*free;
    const lift=4*aim*(1-aim)*free;
    // Run with the receiver against the ribs. On a plant the shoulder
    // moves first, the muzzle follows. ADS is an arc into a stable cheek weld.
    carry.x=-.052*running+.016*lift+.022*reverse*free+weight*swing*(.008+.021*sprint);
    carry.y=-.035*running-.032*dip*free-.009*lift-weight*press*(.004+.013*sprint);
    carry.z=.018*running-.033*stop*free+.022*lift+weight*.011*ease;
    carry.yaw=.32*running+.032*lift+free*(.031*reverse-.015*load)+weight*swing*(.013+.044*sprint);
    carry.pitch=-.076*running-.051*dip*free+.046*stop*free+weight*(.008+.021*sprint)*ease;
    carry.roll=-.245*running-.106*lift+(.033*reverse-.036*load)*free+weight*swing*(.018+.05*sprint);
    return carry;
  }};
}
