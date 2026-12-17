import AppKit
import WebKit
import UniformTypeIdentifiers

// Keep the window's bridge separate from the wallpaper web view. Only the
// bundled Studio page receives this handler, and actions use typed fields.
final class StudioWindow:NSObject,NSWindowDelegate,WKScriptMessageHandler,WKNavigationDelegate {
    let window:NSWindow
    private let web:WKWebView
    private let resource:URL
    private var ready=false
    private var sentPhotoID:String?
    private var importInProgress=false
    private var recovered=false
    var onAction:((String,[String:Any])->Void)?
    var onPrepared:((String,(image:Data,cover:Data))->Void)?
    var onOpen:(()->Void)?
    var onFocus:((Bool)->Void)?
    var onClose:(()->Void)?
    var interactive:Bool {window.isVisible && !window.isMiniaturized && window.isKeyWindow}

    init(resource:URL) {
        self.resource=resource
        let screen=NSScreen.main?.visibleFrame.size ?? NSSize(width:1440,height:900)
        let bounds=NSRect(x:0,y:0,width:min(1080,screen.width-46),height:min(720,screen.height-48))
        window=NSWindow(contentRect:bounds,styleMask:[.titled,.closable,.miniaturizable,.resizable,.fullSizeContentView],
                        backing:.buffered,defer:false)
        let config=WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        web=WKWebView(frame:bounds,configuration:config)
        super.init()
        window.title="浅海 · 场景库"
        window.titleVisibility = .hidden
        window.titlebarAppearsTransparent=true
        window.titlebarSeparatorStyle = .none
        window.isReleasedWhenClosed=false
        window.contentMinSize=NSSize(width:880,height:620)
        window.collectionBehavior=[.fullScreenPrimary,.managed]
        window.delegate=self
        window.contentView=web
        window.center()
        window.setFrameAutosaveName("Shallows.Studio.v2")
        web.autoresizingMask=[.width,.height]
        web.underPageBackgroundColor = .windowBackgroundColor
        web.allowsBackForwardNavigationGestures=false
        web.configuration.userContentController.add(self,name:"studio")
        web.navigationDelegate=self
        web.loadFileURL(resource,allowingReadAccessTo:resource)
    }

    func show() {
        if window.isMiniaturized {window.deminiaturize(nil)}
        NSApp.activate(ignoringOtherApps:true)
        window.makeKeyAndOrderFront(nil)
        window.orderFrontRegardless()
        window.makeFirstResponder(web)
        focusChanged()
    }
    func hide() {window.orderOut(nil);focusChanged()}
    private func focusChanged() {
        guard ready else{return}
        onFocus?(interactive)
        web.evaluateJavaScript("window.shallowsStudio?.visible(\(interactive));void 0",completionHandler:nil)
    }
    func windowDidBecomeKey(_ notification: Notification){focusChanged()}
    func windowDidResignKey(_ notification: Notification){focusChanged()}
    func windowDidMiniaturize(_ notification: Notification){focusChanged()}
    func windowDidDeminiaturize(_ notification: Notification){focusChanged()}
    func windowWillClose(_ notification: Notification) {
        web.evaluateJavaScript("window.shallowsStudio?.visible(false);void 0",completionHandler:nil)
        onClose?()
    }
    func dispose(){
        ready=false
        web.configuration.userContentController.removeScriptMessageHandler(forName:"studio")
        window.delegate=nil;web.navigationDelegate=nil;web.stopLoading();window.close()
    }
    func send(_ snapshot:[String:Any], library:SceneLibrary,includeList:Bool=false) {
        guard ready else{return}
        var state=snapshot
        state["inFront"]=interactive
        if includeList { state["photos"]=library.miniatures }
        if sentPhotoID != library.id {
            sentPhotoID=library.id
            if library.spec.template==true {state["photo"]=library.photoData}
        }
        web.callAsyncJavaScript("window.shallowsStudio.receive(payload)",arguments:["payload":state],in:nil,in:.page,completionHandler:nil)
    }
    func toast(_ message:String){
        web.callAsyncJavaScript("window.shallowsStudio.toast(text)",arguments:["text":message],in:nil,in:.page,completionHandler:nil)
    }

    func importPhoto() {
        guard !importInProgress else{return}
        let picker=NSOpenPanel()
        picker.title="导入背景图片"
        picker.prompt="导入"
        picker.allowedContentTypes=[.jpeg,.png,.heic,.webP]
        picker.allowsMultipleSelection=false
        picker.canChooseDirectories=false;picker.canChooseFiles=true
        picker.message="选择一张本地图片。浅海会保存副本，原图保持不变。"
        importInProgress=true
        picker.beginSheetModal(for:window){ [weak self] response in
            guard let self else{return}
            guard response == .OK,let url=picker.url else {self.importInProgress=false;return}
            DispatchQueue.global(qos:.userInitiated).async { [weak self] in
                let result=Result{try SceneLibrary.prepare(url)}
                DispatchQueue.main.async { [weak self] in
                    guard let self else{return}
                    self.importInProgress=false
                    switch result {
                    case .success(let payload):self.onPrepared?(url.deletingPathExtension().lastPathComponent,payload)
                    case .failure(let error):self.toast(error.localizedDescription)
                    }
                }
            }
        }
    }
    func userContentController(_ userContentController:WKUserContentController,didReceive message:WKScriptMessage) {
        guard message.name=="studio",message.frameInfo.isMainFrame,
              message.webView===web,web.url?.standardizedFileURL==resource.standardizedFileURL,
              let body=message.body as? [String:Any],let action=body["action"] as? String else{return}
        switch action {
        case "ready":
            ready=true;sentPhotoID=nil;onOpen?()
        case "add":importPhoto()
        case "change","select","reset","view","remove":onAction?(action,body)
        default:break
        }
    }
    func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping (WKNavigationActionPolicy)->Void) {
        let dest=action.request.url
        decisionHandler(dest?.isFileURL==true && dest?.standardizedFileURL==resource.standardizedFileURL ? .allow:.cancel)
    }
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView){
        ready=false
        if !recovered {recovered=true;web.loadFileURL(resource,allowingReadAccessTo:resource)}
    }
}
