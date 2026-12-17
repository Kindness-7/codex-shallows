import AppKit
let dir=URL(fileURLWithPath:CommandLine.arguments[1])
let sea=NSColor(srgbRed:0.004,green:0.18,blue:0.35,alpha:1)
let aqua=NSColor(srgbRed:0.03,green:0.82,blue:0.78,alpha:1)
let glint=NSColor(srgbRed:0.83,green:1,blue:0.98,alpha:1)
func fish(_ x:CGFloat,_ y:CGFloat,_ a:CGFloat,_ length:CGFloat,_ tint:NSColor) {
    NSGraphicsContext.saveGraphicsState()
    let m=NSAffineTransform()
    m.translateX(by:x,yBy:y);m.rotate(byDegrees:a);m.scale(by:length/520);m.concat()
    let path=NSBezierPath()
    path.move(to:.init(x:253,y:0))
    path.curve(to:.init(x:-99,y:37),controlPoint1:.init(x:192,y:140),controlPoint2:.init(x:14,y:117))
    path.curve(to:.init(x:-273,y:101),controlPoint1:.init(x:-161,y:3),controlPoint2:.init(x:-178,y:105))
    path.curve(to:.init(x:-273,y:-100),controlPoint1:.init(x:-223,y:39),controlPoint2:.init(x:-223,y:-51))
    path.curve(to:.init(x:-99,y:-33),controlPoint1:.init(x:-197,y:-113),controlPoint2:.init(x:-155,y:-7))
    path.curve(to:.init(x:253,y:0),controlPoint1:.init(x:20,y:-103),controlPoint2:.init(x:189,y:-133))
    path.close()
    tint.setFill();path.fill()
    NSColor(srgbRed:0,green:0.37,blue:0.52,alpha:0.80).setFill()
    NSBezierPath(ovalIn:NSRect(x:145,y:3,width:32,height:32)).fill()
    NSGraphicsContext.restoreGraphicsState()
}
for base in [16,32,128,256,512] {
    for ratio in [1,2] {
        let n=base*ratio
        let bmp=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:n,pixelsHigh:n,bitsPerSample:8,samplesPerPixel:4,
                                  hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
        NSGraphicsContext.saveGraphicsState()
        let graphics=NSGraphicsContext(bitmapImageRep:bmp)!
        NSGraphicsContext.current=graphics
        let scale=CGFloat(n)/1024
        graphics.cgContext.scaleBy(x:scale,y:scale)
        let path=NSBezierPath(roundedRect:NSRect(x:84,y:84,width:856,height:856),xRadius:194,yRadius:194)
        NSGraphicsContext.saveGraphicsState()
        let shadow=NSShadow();shadow.shadowColor=NSColor.black.withAlphaComponent(0.28)
        shadow.shadowOffset=NSSize(width:0,height:-12*scale);shadow.shadowBlurRadius=25*scale;shadow.set()
        sea.setFill();path.fill()
        NSGraphicsContext.restoreGraphicsState()
        path.addClip()
        NSGradient(colors:[sea,NSColor(srgbRed:0,green:0.40,blue:0.65,alpha:1),aqua])!.draw(in:path,angle:112)
        for (offset,opacity) in [(0.0,0.12),(110.0,0.16),(239.0,0.20)] {
            let crest=NSBezierPath()
            crest.move(to:.init(x:50,y:490+offset))
            crest.curve(to:.init(x:980,y:690+offset),controlPoint1:.init(x:490,y:830+offset),controlPoint2:.init(x:580,y:295+offset))
            crest.line(to:.init(x:984,y:980));crest.line(to:.init(x:50,y:980));crest.close()
            glint.withAlphaComponent(opacity).setFill();crest.fill()
        }
        fish(510,535,30,618,.white)
        fish(648,325,30,308,glint.withAlphaComponent(0.85))
        for (x,y,r) in [(660.0,770.0,30.0),(764.0,832.0,15.0),(328.0,642.0,16.0)] {
            glint.withAlphaComponent(0.7).setFill()
            NSBezierPath(ovalIn:.init(x:x-r,y:y-r,width:2*r,height:2*r)).fill()
        }
        path.lineWidth=5;glint.withAlphaComponent(0.53).setStroke();path.stroke()
        NSGraphicsContext.restoreGraphicsState()
        let name="icon_\(base)x\(base)"+(ratio==2 ? "@2x":"")+".png"
        try bmp.representation(using:.png,properties:[:])!.write(to:dir.appendingPathComponent(name))
    }
}
