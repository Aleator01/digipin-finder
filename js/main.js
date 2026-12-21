/* Starts the overlay frame loop once every file has loaded */
/* the overlay draws itself every frame; the map only redraws when the camera moves */
let lastT=performance.now();
(function loop(){
  const now=performance.now();camTick(now);if(swSrc&&swSrc.id!==RUN)swStop(true);const decay=.88**((now-lastT)/16.7);lastT=now;
  for(const r of light)for(let c=0;c<4;c++)r[c]*=decay;
  const f=fx.gray||fx.blur>.05||fx.bright>1.01?`sepia(${fx.gray}) saturate(${1+fx.gray*.6}) hue-rotate(${fx.gray*20}deg) brightness(${(fx.bright+fx.gray*.08).toFixed(3)}) blur(${fx.blur.toFixed(2)}px)`:'';
  const cv=map.getCanvas();if(cv.style.filter!==f)cv.style.filter=f;
  const of=fx.blur>.05?`blur(${(fx.blur*.6).toFixed(2)}px)`:'';if(ov.style.filter!==of)ov.style.filter=of;
  draw();updScale();requestAnimationFrame(loop);
})();
