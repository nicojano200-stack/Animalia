// Shared, original quest coin, matching Animalia's existing shop Paw Coin palette.
// Uses only Canvas primitives so the same artwork works in offline and standalone builds.
export function drawPawCoin(ctx,x,y,r,rotation=0){
  ctx.save();ctx.translate(x,y);ctx.rotate(rotation);ctx.scale(r/40,r/40);
  const gold=ctx.createLinearGradient(-25,-32,26,35);
  gold.addColorStop(0,'#fff3a5');gold.addColorStop(.45,'#ffc735');gold.addColorStop(1,'#c96c12');
  const circle=(a,b,radius,fill,stroke,width)=>{ctx.beginPath();ctx.arc(a,b,radius,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}};
  circle(0,0,36,gold,'#83431a',4);
  circle(0,0,29,'#f9a925','#ffe77a',3);
  ctx.fillStyle='#ffe8a3';ctx.strokeStyle='#c77c24';ctx.lineWidth=1.7;
  for(const [px,py,angle] of [[-18,-12,-.4],[-6,-19,0],[7,-18,0],[18,-10,.4]]){
    ctx.beginPath();ctx.ellipse(px,py,5.5,7.2,angle,0,Math.PI*2);ctx.fill();ctx.stroke();
  }
  ctx.beginPath();ctx.moveTo(-15,9);ctx.quadraticCurveTo(-17,1,-8,-5);ctx.quadraticCurveTo(0,-12,8,-5);ctx.quadraticCurveTo(18,2,15,10);ctx.quadraticCurveTo(12,17,0,13);ctx.quadraticCurveTo(-13,17,-15,9);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(-27,-11);ctx.quadraticCurveTo(-22,-28,-7,-31);ctx.strokeStyle='#fffbd0';ctx.lineWidth=3.5;ctx.lineCap='round';ctx.stroke();
  ctx.restore();
}
