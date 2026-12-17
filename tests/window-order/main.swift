import AppKit
import CoreGraphics
import Foundation

// Reproduce the window raising performed on mouse-down without clicking
// anything on the user's desktop or inspecting any window content.
let app=NSApplication.shared
app.setActivationPolicy(.accessory)
let bounds=NSRect(x:20,y:50,width:140,height:105)
let host=NSPanel(contentRect:bounds,styleMask:[.borderless,.nonactivatingPanel],backing:.buffered,defer:false)
let layer=OceanPanel(contentRect:bounds,styleMask:[.borderless,.nonactivatingPanel],backing:.buffered,defer:false)
for window in [host,layer] {
    window.isReleasedWhenClosed=false
    window.isOpaque=false;window.backgroundColor=NSColor.white.withAlphaComponent(0.002)
    window.hasShadow=false;window.ignoresMouseEvents=true
    window.hidesOnDeactivate=false;window.animationBehavior = .none
    window.level = .normal
}
func stack() -> [Int] {
    let rows=CGWindowListCopyWindowInfo(.optionOnScreenOnly,kCGNullWindowID) as? [[String:Any]] ?? []
    return rows.compactMap { row -> Int? in
        guard let id=row[kCGWindowNumber as String] as? Int,
              id==host.windowNumber || id==layer.windowNumber else {return nil}
        return id
    }
}
func check(_ before:Bool)->Int {
    host.orderFrontRegardless()
    if before {layer.order(.above,relativeTo:host.windowNumber)} else {layer.reveal()}
    var misses=0
    for _ in 0..<100 {
        host.orderFrontRegardless()
        RunLoop.main.run(until: Date().addingTimeInterval(0.006))
        let ids=stack()
        if ids.count != 2 { print("Incomplete",ids,host.windowNumber,layer.windowNumber);exit(3) }
        if ids.first != layer.windowNumber {misses+=1}
        if before {layer.order(.above,relativeTo:host.windowNumber)}
        else {layer.reveal()}
    }
    layer.orderOut(nil);host.orderOut(nil)
    return misses
}
let old=check(true), new=check(false)
print("Window raises 100 per mode. Layer dropped behind host before fix: \(old). After fix: \(new).")
if new != 0 || old==0 {exit(4)}
precondition(layer.ignoresMouseEvents && !layer.canBecomeKey && !layer.canBecomeMain)

checkClicks()
