export function createDoctorAnimation(canvas, mode) {
  const ctx = canvas.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let start = performance.now();
  let speaking = false;

  function draw(now) {
    cancelAnimationFrame(frame);
    const {width, height} = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(width * ratio);
    const h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,width,height);
    const scale = Math.min(width / 430, height / 280);
    ctx.translate(width / 2, height / 2);
    ctx.scale(scale,scale);
    const t = reducedMotion.matches ? 0 : (now - start) / 1000;
    const sway = Math.sin(t * 2);
    const nod = Math.sin(t * 2.35) * (mode === 'thinking' ? 2.1 : 0.8);
    const blink = t % 4.2 > 4.02;
    function oval(x,y,rx,ry,color,light) {
      if (light) {
        const gradient = ctx.createRadialGradient(x-rx*.28,y-ry*.36,0,x,y,Math.max(rx,ry));
        gradient.addColorStop(0,light);
        gradient.addColorStop(1,color);
        ctx.fillStyle=gradient;
      } else ctx.fillStyle=color;
      ctx.beginPath();
      ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
      ctx.fill();
    }
    function panel(x,y,w,h,r,color,light) {
      const g=ctx.createLinearGradient(x,y,x+w,y+h);
      g.addColorStop(0,light);
      g.addColorStop(1,color);
      ctx.fillStyle=g;
      ctx.beginPath();
      ctx.roundRect(x,y,w,h,r);
      ctx.fill();
    }
    function line(points,color,width) {
      ctx.strokeStyle=color;
      ctx.lineWidth=width;
      ctx.lineCap='round';
      ctx.lineJoin='round';
      ctx.beginPath();
      points.forEach(([x,y],index)=>index ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
      ctx.stroke();
    }

    oval(0,102,116,21,'rgba(64,91,70,.18)','rgba(85,103,72,.23)');
    panel(-107,67,214,37,17,'#a8b898','#d8e0c8');
    ctx.save();
    ctx.translate(sway*2,-5);
    panel(-70,-13,140,100,35,'#c9cabc','#fffdf1');
    panel(-33,-12,66,96,13,'#566e51','#a2b68c');
    line([[-36,-10],[-52,13],[-34,39],[-22,33]],'#e1dfce',7);
    line([[36,-10],[52,13],[34,39],[22,33]],'#c8cbbd',7);
    line([[-23,0],[-32,24],[-27,43],[-15,51],[-3,47],[4,34]],'#3e5643',4);
    oval(5,34,7,7,'#4e6250','#bccbb6');
    panel(34,30,18,10,2,'#afbd9f','#e5e9d9');

    ctx.save();
    ctx.translate(sway, nod);
    ctx.rotate(sway*.04);
    oval(29,-94,15,17,'#382b29','#664539');
    oval(-2,-68,43,45,'#382b29','#755246');
    panel(-13,-30,26,30,10,'#b6785c','#e6ab88');
    oval(-37,-59,8,11,'#b87960','#eeb898');
    oval(37,-59,8,11,'#b87960','#eeb898');
    oval(0,-64,39,42,'#bd8266','#f7c6a2');
    const hair = ctx.createLinearGradient(-33,-108,33,-59);
    hair.addColorStop(0,'#805b49');
    hair.addColorStop(1,'#3d2d2a');
    ctx.fillStyle=hair;
    ctx.beginPath();
    ctx.moveTo(-40,-65);
    ctx.bezierCurveTo(-45,-98,-23,-113,3,-110);
    ctx.bezierCurveTo(26,-111,44,-94,38,-65);
    ctx.bezierCurveTo(26,-72,16,-84,12,-96);
    ctx.bezierCurveTo(1,-82,-21,-75,-40,-65);
    ctx.fill();
    oval(-34,-52,2.2,2.2,'#bb9c5c','#f3dd9a');
    oval(34,-52,2.2,2.2,'#bb9c5c','#f3dd9a');
    oval(-15,-61,3.6,blink ? 1 : 4,'#344539');
    oval(15,-61,3.6,blink ? 1 : 4,'#344539');
    line([[-26,-67],[-22,-55],[-10,-55],[-6,-62],[6,-62],[10,-55],[22,-55],[26,-67]],'#526b54',2.2);
    if (speaking && !reducedMotion.matches) {
      const opening = 1.5 + 4 * Math.abs(Math.sin(t * 13) * Math.cos(t * 5));
      oval(0,-40,6.5,opening,'#744b43');
    } else {
      line([[-7,-41],[0,-38],[7,-41]],'#8f5a49',2.1);
    }
    ctx.restore();

    ctx.save();
    ctx.translate(7,55+Math.sin(t*2.6)*3);
    ctx.rotate(-.11+sway*.045);
    panel(-32,-19,64,48,8,'#537954','#9bb289');
    panel(-25,-14,51,36,4,'#e7d7b6','#fff5d9');
    panel(-11,-18,22,8,3,'#7a905f','#c1ccac');
    line([[-15,-3],[13,-3]],'#9ea98c',2);
    line([[-15,5],[8,5]],'#b2b99d',2);
    line([[-15,13],[15,13]],'#b2b99d',2);
    oval(-31,13,10,8,'#c28b6a','#efba94');
    oval(31,14,10,8,'#c28b6a','#efba94');
    ctx.restore();
    ctx.restore();
    for(let i=0;mode === 'thinking' && i<3;i++) {
      const y=-54+(reducedMotion.matches ? 0 : 4*Math.sin(t*4-i*.7));
      oval(83+i*13,y,3.5,3.5,'#6d855e','#bfccaa');
    }
    if(!reducedMotion.matches && (speaking || mode === 'thinking')) frame=requestAnimationFrame(draw);
  }


  const refresh = () => draw(performance.now());
  const observer = new ResizeObserver(refresh);
  observer.observe(canvas);
  reducedMotion.addEventListener('change', refresh);
  refresh();

  return {
    setSpeaking(value) {
      if (speaking === value) return;
      speaking = value;
      start = performance.now();
      refresh();
    },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      reducedMotion.removeEventListener('change', refresh);
    },
  };
}
