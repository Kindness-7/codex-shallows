export async function create({canvas, width, height, image}) {
  const sea = new Sea(width, height);
  const lagoon = new Lagoon(canvas, image);
  return {
    resize: (w,h) => sea.resize(w,h),
    configure: prefs => sea.setDensity(prefs.density),
    step: (dt,speed) => sea.step(dt,speed),
    tap: (x,y) => sea.point(x,y,true),
    clear: () => sea.clearInteraction(),
    draw: prefs => lagoon.draw(sea,prefs),
    destroy: () => lagoon.destroy(),
    stats: () => ({fish:sea.actors.filter(a=>a.group && !a.hidden).length,waves:sea.waves.length})
  };
}
