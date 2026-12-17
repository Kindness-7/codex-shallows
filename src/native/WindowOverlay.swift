import AppKit
import WebKit
import CoreGraphics

// Only the window ID and bounds are used. We never request pixels or titles.
struct OceanTarget {
    let id: Int
    let rect: NSRect
    static func frontWindow(pid:pid_t, desktopTop:CGFloat) -> OceanTarget? {
        guard let rows=CGWindowListCopyWindowInfo([.optionOnScreenOnly,.excludeDesktopElements],
                                                  kCGNullWindowID) as? [[String:Any]] else {return nil}
        for row in rows {
            guard let id=row[kCGWindowNumber as String] as? Int else {continue}
            guard (row[kCGWindowOwnerPID as String] as? NSNumber)?.int32Value==pid,
                  row[kCGWindowLayer as String] as? Int==0,
                  (row[kCGWindowAlpha as String] as? Double ?? 1)>0.01,
                  let d=row[kCGWindowBounds as String] as? [String:CGFloat],
                  let x=d["X"],let y=d["Y"],let w=d["Width"],let h=d["Height"],
                  w>=400,h>=290 else {continue}
            return OceanTarget(id:id,rect:NSRect(x:x,y:desktopTop-y-h,width:w,height:h))
        }
        return nil
    }
}

final class OceanPanel:NSPanel {
    override var canBecomeMain:Bool {false}
    override var canBecomeKey:Bool {false}
    // A click raises the underlying window within its own level. Sharing
    // that level briefly exposes the bare host until the next geometry poll.
    static let decorationLevel = NSWindow.Level(rawValue:NSWindow.Level.normal.rawValue+1)
    func reveal() {
        guard !isVisible else {return}
        level = Self.decorationLevel
        orderFrontRegardless()
    }
}

// Counts catch a short trackpad tap that starts and ends between timer ticks.
// We never need an event tap, a global input monitor or the keyboard.
struct TapTracker {
    struct Sample {
        let position:NSPoint
        let time:TimeInterval
        let pressed:Bool
        let downs:UInt32
        let drags:UInt32
        let scrolls:UInt32
    }
    private var previous:Sample?
    private var start:Sample?
    mutating func reset() { previous=nil;start=nil }
    mutating func sample(_ now:Sample) -> Bool {
        defer {previous=now}
        guard let last=previous else {return false}
        if now.scrolls != last.scrolls || now.time-last.time>0.18 {
            start=nil;return false
        }
        if now.pressed && !last.pressed {start=now}
        if let first=start {
            if hypot(first.position.x-now.position.x,first.position.y-now.position.y)>6 ||
                now.time-first.time >= 0.52 {
                start=nil;return false
            }
            if !now.pressed {start=nil;return true}
        }
        return !last.pressed && !now.pressed && now.downs == last.downs &+ 1 && now.drags==last.drags
    }
}

final class WindowOverlay:NSObject, WKScriptMessageHandler, WKNavigationDelegate {
    static let hostBundleID="com.openai.codex"
    private let panel:OceanPanel
    private let web:WKWebView
    private var timer: Timer?
    private var ready=false
    private var nextCheck:TimeInterval=0
    private var taps=TapTracker()
    private var lastDragPoint=NSPoint.zero
    private var currentID:Int?
    private var trackingPID:pid_t?
    private var trackingRect=NSRect.zero
    private var preferences:[String:Any]=[:]
    private var enabled=false
    private var paused=false
    private var allowMouse=true
    private let sceneURL:URL
    private var recovery=0
    private var nextStats:TimeInterval=0
    private var existingStats=false
    private var deliveredPhotoID:String?
    var onFailure:((String)->Void)?
    var diagnostics:((String)->Void)?
    var active:Bool {currentID != nil && ready}

    init(url:URL) {
        sceneURL=url
        panel=OceanPanel(contentRect:NSRect(x:0,y:0,width:900,height:600),
                         styleMask:[.borderless,.nonactivatingPanel],backing:.buffered,defer:false)
        let config=WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.preferences.isElementFullscreenEnabled=false
        web=WKWebView(frame:panel.contentView!.bounds,configuration:config)
        super.init()
        panel.backgroundColor = .clear
        panel.isOpaque=false
        panel.hidesOnDeactivate=false
        panel.ignoresMouseEvents=true
        panel.isMovable=false
        panel.isFloatingPanel=false
        panel.becomesKeyOnlyIfNeeded=true
        panel.isReleasedWhenClosed=false
        panel.level = OceanPanel.decorationLevel
        panel.hasShadow=false
        panel.animationBehavior = .none
        panel.collectionBehavior=[.canJoinAllSpaces,.fullScreenAuxiliary,.ignoresCycle,.transient]
        panel.title="浅海 · 背景"
        let container=NSView(frame:web.frame)
        container.wantsLayer=true
        container.layer?.backgroundColor=NSColor.clear.cgColor
        container.layer?.masksToBounds=true
        container.layer?.cornerRadius=17
        container.layer?.cornerCurve = .continuous
        web.wantsLayer=true
        web.setValue(false,forKey:"drawsBackground")
        web.underPageBackgroundColor = .clear
        web.autoresizingMask=[.width,.height]
        web.navigationDelegate=self
        web.configuration.userContentController.add(self,name:"ocean")
        container.addSubview(web)
        container.setAccessibilityElement(false)
        web.setAccessibilityElement(false)
        panel.contentView=container
        let center=NSWorkspace.shared.notificationCenter
        for name in [NSWorkspace.didActivateApplicationNotification,NSWorkspace.didHideApplicationNotification,
                     NSWorkspace.didUnhideApplicationNotification,NSWorkspace.activeSpaceDidChangeNotification,
                     NSWorkspace.didWakeNotification,NSWorkspace.screensDidWakeNotification] {
            center.addObserver(self,selector:#selector(resync),name:name,object:nil)
        }
        center.addObserver(self,selector:#selector(suspend),name:NSWorkspace.screensDidSleepNotification,object:nil)
        center.addObserver(self,selector:#selector(deactivated(_:)),name:NSWorkspace.didDeactivateApplicationNotification,object:nil)
        NotificationCenter.default.addObserver(self,selector:#selector(resync),
            name:NSApplication.didChangeScreenParametersNotification,object:nil)
        web.loadFileURL(url,allowingReadAccessTo:url)
    }

    func update(_ settings:[String:Any]) {
        preferences=settings
        enabled=settings["visible"] as? Bool ?? false
        paused=settings["paused"] as? Bool ?? false
        allowMouse=settings["interactive"] as? Bool ?? true
        push()
        resync()
    }
    private func push() {
        guard ready else {return}
        var state=preferences
        let photoID=state["photoID"] as? String ?? ""
        if deliveredPhotoID==photoID {state["photo"]=nil}
        deliveredPhotoID=photoID
        state["visible"]=enabled && currentID != nil
        if let bytes=try? JSONSerialization.data(withJSONObject:state),let json=String(data:bytes,encoding:.utf8) {
            web.evaluateJavaScript("window.__shallowSea?.update(\(json));void 0",completionHandler:nil)
        }
    }
    func userContentController(_ userContentController:WKUserContentController,didReceive message:WKScriptMessage) {
        guard message.frameInfo.isMainFrame,message.name=="ocean",
              let info=message.body as? [String:Any],let state=info["state"] as? String else{return}
        if state=="ready" {
            deliveredPhotoID=nil
            ready=true
            diagnostics?("renderer ready")
            resync();push()
        } else if state=="error" {
            ready=false; suspend()
            onFailure?(info["message"] as? String ?? "图形初始化失败")
        }
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        ready=false;suspend();onFailure?("无法载入本地画面")
    }
    func webViewWebContentProcessDidTerminate(_ view:WKWebView) {
        ready=false;suspend()
        recovery+=1
        if recovery<=3 {view.loadFileURL(sceneURL,allowingReadAccessTo:sceneURL)}
        else {onFailure?("海景进程已停止")}
    }
    // WebKit receives only the bundled HTML. The document's CSP denies all
    // external requests. Restrict top-level navigation as well.
    func webView(_ webView:WKWebView, decidePolicyFor navigationAction:WKNavigationAction,
                 decisionHandler:@escaping (WKNavigationActionPolicy)->Void) {
        let url=navigationAction.request.url
        let allow=url?.isFileURL == true && url?.standardizedFileURL==sceneURL.standardizedFileURL
        decisionHandler(allow ? .allow : .cancel)
    }
    @objc func suspend() {
        timer?.invalidate();timer=nil
        trackingPID=nil;hide()
    }
    @objc private func deactivated(_ notice:Notification) {
        if let app=notice.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication,
           app.processIdentifier==trackingPID {suspend()}
    }
    private func hide() {
        if currentID != nil || panel.isVisible {
            currentID=nil;panel.orderOut(nil);push()
            diagnostics?("overlay hidden")
        }
        taps.reset()
    }
    @objc func resync() {
        guard enabled,ready,let top=NSWorkspace.shared.frontmostApplication,
              top.bundleIdentifier==Self.hostBundleID,!top.isHidden else {suspend();return}
        trackingPID=top.processIdentifier
        nextCheck=0
        taps.reset()
        timer?.invalidate()
        let rate=(paused || !allowMouse) ? 6.0 : 30.0
        let clock=Timer(timeInterval:1/rate,target:self,selector:#selector(tick),userInfo:nil,repeats:true)
        clock.tolerance=0.003
        timer=clock
        RunLoop.main.add(clock,forMode:.common)
        tick()
    }
    @objc private func tick() {
        guard enabled,ready,let pid=trackingPID else {return}
        let now=ProcessInfo.processInfo.systemUptime
        let pressed=NSEvent.pressedMouseButtons & 1 != 0
        let p=NSEvent.mouseLocation
        let dragging=pressed && p != lastDragPoint
        lastDragPoint=p
        if now>=nextCheck || dragging {
            nextCheck=now+0.19
            guard NSWorkspace.shared.frontmostApplication?.processIdentifier==pid else {suspend();return}
            guard let target=OceanTarget.frontWindow(pid:pid,
                                                      desktopTop:NSScreen.screens.first?.frame.maxY ?? 0) else {hide();return}
            let changed=currentID != target.id
            let moved=target.rect != trackingRect
            if moved || changed {
                panel.setFrame(target.rect,display:false,animate:false)
                panel.contentView?.layer?.cornerRadius=NSScreen.screens.contains{$0.frame.equalTo(target.rect)} ? 0:17
                trackingRect=target.rect
                taps.reset()
            }
            panel.reveal()
            if changed {
                currentID=target.id
                push()
                diagnostics?("following \(target.id) viewport \(Int(target.rect.width))x\(Int(target.rect.height)) panel \(panel.windowNumber) clickThrough=\(panel.ignoresMouseEvents)")
            }
        }
        if diagnostics != nil && now>=nextStats && !existingStats {
            nextStats=now+2;existingStats=true
            web.evaluateJavaScript("JSON.stringify(window.__shallowSea?.status())") { [weak self] result,_ in
                self?.existingStats=false
                self?.diagnostics?(result as? String ?? "no stats")
            }
        }
        guard currentID != nil, !paused,allowMouse,trackingRect.contains(p) else {taps.reset();return}
        let sample=TapTracker.Sample(position:p,time:now,pressed:pressed,
            downs:CGEventSource.counterForEventType(.combinedSessionState,eventType:.leftMouseDown),
            drags:CGEventSource.counterForEventType(.combinedSessionState,eventType:.leftMouseDragged),
            scrolls:CGEventSource.counterForEventType(.combinedSessionState,eventType:.scrollWheel))
        guard taps.sample(sample) else {return}
        let x=Double(p.x-trackingRect.minX),y=Double(trackingRect.maxY-p.y)
        web.evaluateJavaScript("window.__shallowSea?.point(\(x),\(y),true);void 0",completionHandler:nil)
    }
    func dispose() {
        enabled=false;suspend()
        NSWorkspace.shared.notificationCenter.removeObserver(self)
        NotificationCenter.default.removeObserver(self)
        web.configuration.userContentController.removeScriptMessageHandler(forName:"ocean")
        web.navigationDelegate=nil;web.stopLoading();panel.close()
    }
}
