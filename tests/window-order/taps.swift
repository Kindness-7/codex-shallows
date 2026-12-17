import Foundation

func checkClicks() {
    var tracker=TapTracker()
    var t=0.0
    var downs:UInt32=12
    var drags:UInt32=0
    var wheels:UInt32=0
    func sample(_ x:CGFloat,_ pressed:Bool=false,dt:Double=0.032)->Bool {
        t+=dt
        return tracker.sample(.init(position:NSPoint(x:x,y:40),time:t,pressed:pressed,downs:downs,drags:drags,scrolls:wheels))
    }
    for i in 0..<450 {precondition(!sample(CGFloat(i)))}
    downs+=1
    precondition(!sample(415,true))
    precondition(sample(416))
    precondition(!sample(416))
    downs+=1
    precondition(sample(416))
    precondition(!sample(416))
    downs+=1
    precondition(!sample(416,true))
    drags+=1
    precondition(!sample(430,true))
    precondition(!sample(416))
    downs+=1
    precondition(!sample(420,true))
    for _ in 1...22 {precondition(!sample(420,true))}
    precondition(!sample(420))
    downs+=1
    precondition(!sample(420,true))
    wheels+=1
    precondition(!sample(420))
    tracker.reset()
    downs+=1
    precondition(!sample(425))
    print("PASS: click, trackpad, hover, drag, long press, wheel and window changes")
}
