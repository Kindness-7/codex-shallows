// End the gesture on pointerup, never on pointerdown. Returning to the
// start of a selection does not turn a drag into a tap.
export class TapGesture {
  constructor() { this.reset(); }
  reset() { this.origin=null; }
  start(x,y,time,id=0) { this.origin={x,y,time,id}; }
  move(x,y,id=0) {
    const a=this.origin;
    if(a && a.id===id && Math.hypot(x-a.x,y-a.y)>6) this.reset();
  }
  end(x,y,time,id=0) {
    this.move(x,y,id);
    const a=this.origin;
    this.reset();
    return !!a && id===a.id && time-a.time>=0 && time-a.time<520;
  }
}
