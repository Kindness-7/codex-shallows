import AppKit
import Foundation
import Darwin

final class ShallowsApp:NSObject, NSApplicationDelegate, NSMenuDelegate {
    private let defaults=UserDefaults.standard
    private var item:NSStatusItem!
    private var menu=NSMenu(title:"浅海")
    private var overlay:WindowOverlay?
    private var connection:DesktopConnection?
    private var visible=true
    private var paused=false
    private var library:SceneLibrary!
    private var studio:StudioWindow?
    private var applyingTask:DispatchWorkItem?
    private var initialLaunch=true
    private var economy=false
    private var failure:String?
    private var terminating=false
    private var launchDate=Date.distantPast
    private var diagnostic=ProcessInfo.processInfo.arguments.contains("--diagnostics")
    private var integrated:Bool {connection?.phase == .installed}
    private var hostApps:[NSRunningApplication] {
        NSRunningApplication.runningApplications(withBundleIdentifier:WindowOverlay.hostBundleID).filter{!$0.isTerminated}
    }
    private var previewURL:URL {Bundle.main.url(forResource:"Shallows",withExtension:"html")!}
    private var dark:Bool {NSApp.effectiveAppearance.bestMatch(from:[.darkAqua,.aqua]) == .darkAqua}
    private var settings:[String:Any] {
        let p=library.profile
        var data:[String:Any]=["visible":visible,"interactive":p.interactive,"paused":paused,
         "density":[0.38,0.68,1.0][p.density],"dark":dark,"strength":Double(p.intensity)/100,
         "speed":Double(p.speed)/10,"scene":library.spec.id,"photoID":library.spec.template==true ? library.id:"",
         "fps":(economy || ProcessInfo.processInfo.isLowPowerModeEnabled) ? 15:30]
        data["photo"]=library.photoData
        return data
    }
    private var mode:String {
        if integrated {return "integrated"}
        if connection?.phase == .launching {return "launching"}
        if hostApps.isEmpty {return "waiting"}
        return "overlay"
    }
    private func studioSync(list:Bool=false) {
        guard let studio else{return}
        let snapshot:[String:Any]=["id":library.id,"profile":library.profile.data,"mode":mode,
            "visible":visible,"paused":paused,"economy":economy,"failure":failure ?? "",
            "lowPower":ProcessInfo.processInfo.isLowPowerModeEnabled]
        studio.send(snapshot,library:library,includeList:list)
    }
    @objc private func openStudio() {
        if studio==nil {
            guard let page=Bundle.main.url(forResource:"Studio",withExtension:"html") else{return}
            let controller=StudioWindow(resource:page)
            studio=controller
            controller.onOpen={ [weak self] in self?.studioSync(list:true) }
            controller.onFocus={ [weak self] focused in if focused {self?.studioSync()} }
            controller.onAction={ [weak self] action,params in self?.respond(action,params) }
            controller.onPrepared={ [weak self] name,data in
                guard let self else{return}
                do {
                    try self.library.add(name:name,data:data)
                    self.refresh(list:true)
                    self.studio?.toast("已加入场景库")
                } catch {self.studio?.toast(error.localizedDescription)}
            }
            controller.onClose={ [weak self] in
                DispatchQueue.main.async { [weak self] in
                    guard let self,self.studio?.window.isVisible==false else{return}
                    self.studio?.dispose();self.studio=nil
                }
            }
        }
        studio?.show()
    }
    private func respond(_ action:String,_ params:[String:Any]) {
        let id=params["id"] as? String ?? ""
        switch action {
        case "change":
            guard id==library.id,let key=params["key"] as? String,let val=params["value"] else {studioSync();return}
            switch key {
            case "visible": if let enabled=val as? Bool {visible=enabled;defaults.set(visible,forKey:"visible.v2")}
            case "paused": if let stop=val as? Bool {paused=stop}
            case "economy": if let low=val as? Bool {economy=low;defaults.set(economy,forKey:"economy")}
            case "intensity","speed","interactive","density":library.change(key,val)
            default:return
            }
            if key=="intensity" || key=="speed" {
                // Local slider movement is already visible in the preview.
                // Coalesce host updates and avoid echoing stale values.
                applyingTask?.cancel()
                let task=DispatchWorkItem{[weak self] in self?.refresh(sync:false)}
                applyingTask=task;DispatchQueue.main.asyncAfter(deadline:.now()+0.06,execute:task)
                return
            }
        case "select":guard library.select(id) else{return}
        case "reset":if id==library.id {library.reset()}
        case "view":
            visible=true;defaults.set(true,forKey:"visible.v2")
            if let app=hostApps.first {
                if app.isHidden {_=app.unhide()}
                _=NSWorkspace.shared.open(app.bundleURL ?? URL(fileURLWithPath:"/Applications/ChatGPT.app"))
                app.activate(options:[])
                studio?.hide()
            } else {launchCodex();if connection != nil {studio?.hide()}}
        case "remove":
            do {try library.remove(id);refresh(list:true)}
            catch {studio?.toast(error.localizedDescription)}
            return
        default: return
        }
        refresh()
    }
    private func setupCommands(){
        let bar=NSMenu()
        let menuBar=NSMenuItem()
        bar.addItem(menuBar)
        let appMenu=NSMenu()
        menuBar.submenu=appMenu
        let studioItem=appMenu.addItem(withTitle:"打开场景库",action:#selector(openStudio),keyEquivalent:",")
        studioItem.target=self
        appMenu.addItem(.separator())
        let quit=appMenu.addItem(withTitle:"退出浅海",action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        quit.target=NSApp
        let windowItem=NSMenuItem()
        bar.addItem(windowItem)
        let wm=NSMenu(title:"窗口");windowItem.submenu=wm
        wm.addItem(withTitle:"最小化",action:#selector(NSWindow.performMiniaturize(_:)),keyEquivalent:"m")
        wm.addItem(withTitle:"关闭",action:#selector(NSWindow.performClose(_:)),keyEquivalent:"w")
        NSApp.mainMenu=bar
    }
    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.accessory)
        signal(SIGPIPE,SIG_IGN)
        guard let manifest=Bundle.main.url(forResource:"scenes",withExtension:"json"),
              let scenes=try? SceneLibrary(manifest:manifest) else {
            let help=NSAlert();help.messageText="场景清单无法读取，请重新安装浅海。";help.runModal()
            NSApp.terminate(nil);return
        }
        library=scenes
        defaults.register(defaults:["visible.v2":true,"economy":false])
        visible=defaults.bool(forKey:"visible.v2")
        setupCommands()
        paused=NSWorkspace.shared.accessibilityDisplayShouldReduceMotion
        economy=defaults.bool(forKey:"economy")
        item=NSStatusBar.system.statusItem(withLength:NSStatusItem.variableLength)
        menu.delegate=self;menu.autoenablesItems=false
        item.menu=menu
        item.button?.imagePosition = .imageOnly
        menuNeedsUpdate(menu)
        let center=NSWorkspace.shared.notificationCenter
        center.addObserver(self,selector:#selector(accessibilityChanged),
            name:NSWorkspace.accessibilityDisplayOptionsDidChangeNotification,object:nil)
        NotificationCenter.default.addObserver(self,selector:#selector(environmentChanged),
            name:.NSProcessInfoPowerStateDidChange,object:nil)
        DistributedNotificationCenter.default().addObserver(self,selector:#selector(environmentChanged),
            name:NSNotification.Name("AppleInterfaceThemeChangedNotification"),object:nil)
        for note in [NSWorkspace.didLaunchApplicationNotification,NSWorkspace.didTerminateApplicationNotification] {
            center.addObserver(self,selector:#selector(hostChanged(_:)),name:note,object:nil)
        }
        if hostApps.isEmpty && !ProcessInfo.processInfo.arguments.contains("--overlay-only") {
            launchCodex()
        } else {showOverlay()}
        refresh()
        if !ProcessInfo.processInfo.arguments.contains("--background") {openStudio()}
        initialLaunch=false
    }
    @objc private func hostChanged(_ note:Notification) {
        guard let app=note.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication,
              app.bundleIdentifier==WindowOverlay.hostBundleID else{return}
        DispatchQueue.main.async { [weak self] in self?.studioSync() }
    }
    private func log(_ text:String) {if diagnostic {print("[浅海]",text);fflush(stdout)}}
    private func showOverlay() {
        if overlay != nil {return}
        failure=nil
        let view=WindowOverlay(url:previewURL)
        if diagnostic {view.diagnostics={ [weak self] message in self?.log(message)}}
        view.onFailure={ [weak self] reason in
            self?.failure=reason; self?.log("WebKit: "+reason);self?.setIcon();self?.studioSync()
        }
        overlay=view
        refresh()
    }
    private func launchCodex() {
        guard hostApps.isEmpty,connection==nil else {return}
        let workspace=NSWorkspace.shared
        let standard=URL(fileURLWithPath:"/Applications/ChatGPT.app")
        let appURL:URL?
        if Bundle(url:standard)?.bundleIdentifier==WindowOverlay.hostBundleID {appURL=standard}
        else {appURL=workspace.urlForApplication(withBundleIdentifier:WindowOverlay.hostBundleID)}
        guard let appURL,let bundle=Bundle(url:appURL),bundle.bundleIdentifier==WindowOverlay.hostBundleID,
              let executable=bundle.executableURL,
              let scriptURL=Bundle.main.url(forResource:"background",withExtension:"js"),
              let js=try? String(contentsOf:scriptURL,encoding:.utf8) else {
            failure="未找到 Codex 客户端或背景文件";setIcon();return
        }
        failure=nil
        overlay?.dispose();overlay=nil
        let host=DesktopConnection(script:js,options:settings)
        connection=host
        launchDate=Date()
        host.onChange={ [weak self, weak host] phase in
            guard let self,self.connection === host,!self.terminating else {return}
            self.log("host: "+phase.rawValue)
            switch phase {
            case .launching: break
            case .installed:
                self.overlay?.dispose();self.overlay=nil;self.failure=nil
            case .unavailable:
                self.showOverlay()
            case .ended:
                self.connection=nil
                if Date().timeIntervalSince(self.launchDate)<4 {
                    self.showOverlay()
                    if self.hostApps.isEmpty {self.failure="请从原图标打开 Codex，即可使用窗口模式"}
                } else {
                    self.showOverlay()
                }
            }
            self.refresh()
        }
        do {
            let helper=Bundle.main.bundleURL.appendingPathComponent("Contents/Helpers/OceanSession")
            try host.launch(executable:executable,helper:helper)
        } catch {
            connection=nil;showOverlay()
            failure="无法启动原色模式，可从原图标打开 Codex"
            log("无法启动原色模式")
        }
        refresh()
    }
    private func setIcon() {
        guard let button=item?.button else {return}
        let title=failure ?? (integrated ? "浅海 · 应用内背景" : "浅海 · 窗口模式")
        button.toolTip=title
        let icon=NSImage(systemSymbolName:visible && !paused ? "fish.fill":"fish",accessibilityDescription:"浅海")
        icon?.isTemplate=true
        button.image=icon
        if icon==nil {button.imagePosition = .noImage;button.title="浅海"}
        button.setAccessibilityLabel("浅海")
    }
    private func refresh(list:Bool=false,sync:Bool=true) {
        applyingTask?.cancel();applyingTask=nil
        let preferences=settings
        connection?.update(preferences)
        if let overlay {
            var state=preferences
            state["visible"]=visible && !integrated
            state["strength"]=0.22+Double(library.profile.intensity)*0.0142
            overlay.update(state)
        }
        setIcon()
        if sync {studioSync(list:list)}
    }
    @objc private func accessibilityChanged(){
        if NSWorkspace.shared.accessibilityDisplayShouldReduceMotion {paused=true}
        refresh()
    }
    @objc private func environmentChanged(){refresh()}
    func applicationShouldHandleReopen(_ sender:NSApplication,hasVisibleWindows flag:Bool)->Bool {
        if !initialLaunch {openStudio()}
        return false
    }
    private func row(_ title:String,_ action:Selector?=nil,checked:Bool=false,tag:Int=0,
                     key:String="",in target:NSMenu?=nil)->NSMenuItem {
        let r=NSMenuItem(title:title,action:action,keyEquivalent:key)
        r.target=self;r.tag=tag;r.isEnabled=action != nil
        r.state=checked ? .on:.off
        (target ?? menu).addItem(r)
        return r
    }
    func menuNeedsUpdate(_ candidate:NSMenu) {
        guard candidate===menu else{return}
        menu.removeAllItems()
        let state=["integrated":"应用内背景","launching":"正在连接","waiting":"等待 Codex","overlay":"窗口模式"][mode] ?? ""
        _=row("打开场景库…",#selector(openStudio))
        _=row(failure ?? library.name+"  ·  "+state)
        menu.addItem(.separator())
        let parent=row("切换场景");parent.isEnabled=true
        let list=NSMenu(title:"切换场景");list.autoenablesItems=false
        for (index,entry) in library.all.enumerated() {
            let entryItem=row(entry.name,#selector(chooseScene(_:)),checked:entry.id==library.id,tag:index,in:list)
            entryItem.representedObject=entry.id
        }
        parent.submenu=list
        _=row("启用背景",#selector(toggleVisible),checked:visible)
        _=row(paused ? "继续播放":"暂停动画",#selector(togglePause))
        _=row(library.spec.action,#selector(toggleInteraction),checked:library.profile.interactive)
        _=row("节能模式",#selector(togglePower),checked:economy)
        menu.addItem(.separator())
        if library.spec.template != true { _=row("打开全景预览",#selector(openPreview)) }
        if !integrated {
            if hostApps.isEmpty && connection==nil {
                _=row("以原色背景启动 Codex",#selector(startWithTheme))
            } else { _=row("如何启用原色背景…",#selector(showDetails)) }
        }
        menu.addItem(.separator())
        _=row("退出浅海",#selector(quit),key:"q")
    }
    @objc private func chooseScene(_ item:NSMenuItem) {
        guard let id=item.representedObject as? String,library.select(id) else{return}
        refresh()
    }
    @objc private func toggleVisible(){visible.toggle();defaults.set(visible,forKey:"visible.v2");refresh()}
    @objc private func togglePause(){paused.toggle();refresh()}
    @objc private func toggleInteraction(){library.change("interactive",!library.profile.interactive);refresh()}
    @objc private func togglePower(){economy.toggle();defaults.set(economy,forKey:"economy");refresh()}
    @objc private func openPreview(){
        var location=URLComponents(url:previewURL,resolvingAgainstBaseURL:false)
        location?.fragment=library.id;NSWorkspace.shared.open(location?.url ?? previewURL)
    }
    @objc private func startWithTheme(){visible=true;defaults.set(true,forKey:"visible.v2");launchCodex()}
    @objc private func showDetails() {
        let dialog=NSAlert()
        dialog.messageText="把浅海放在 Codex 文字下方"
        dialog.informativeText="当前的窗口模式可以随时使用。想看更浓的海水颜色，请等正在运行的任务结束，用 ⌘Q 完全退出 ChatGPT / Codex。再点菜单栏的小鱼，选择「以原色背景启动 Codex」。\n\n原色模式通过本机私有管道加载海景，不修改官方应用。退出浅海后，连接辅助进程会等 Codex 退出时一起结束。"
        dialog.addButton(withTitle:"知道了")
        dialog.runModal()
    }
    @objc private func quit(){NSApp.terminate(nil)}
    func applicationShouldTerminate(_ sender:NSApplication)->NSApplication.TerminateReply {
        if terminating {return .terminateLater}
        terminating=true;visible=false
        applyingTask?.cancel();studio?.dispose();studio=nil
        overlay?.dispose();overlay=nil
        guard let conn=connection else {return .terminateNow}
        var replied=false
        let finish={
            if !replied {replied=true;sender.reply(toApplicationShouldTerminate:true)}
        }
        DispatchQueue.main.async {conn.removeTheme(completion:finish)}
        DispatchQueue.main.asyncAfter(deadline:.now()+2.5,execute:finish)
        return .terminateLater
    }
    func applicationWillTerminate(_ n:Notification) {
        NSWorkspace.shared.notificationCenter.removeObserver(self)
        NotificationCenter.default.removeObserver(self)
        DistributedNotificationCenter.default().removeObserver(self)
    }
}

let application=NSApplication.shared
let delegate=ShallowsApp()
application.delegate=delegate
application.run()
