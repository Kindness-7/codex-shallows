import AppKit
import Foundation
import Darwin

// This transport belongs only to a NEW child process. File descriptors 3/4
// are anonymous, private pipes. No listening socket or persistent app patch.
final class DesktopConnection {
    enum Phase: String { case launching, installed, unavailable, ended }
    typealias Object = [String: Any]
    var onChange: ((Phase) -> Void)?
    private(set) var phase: Phase = .launching {
        didSet { if oldValue != phase { onChange?(phase) } }
    }
    private let sendQueue = DispatchQueue(label: "local.shallows.writer", qos: .utility)
    private let readQueue = DispatchQueue(label: "local.shallows.reader", qos: .utility)
    private let tx = Pipe()
    private let rx = Pipe()
    private var pid: pid_t = 0
    private var continuity:SessionContinuity?
    private var seq = 0
    private var replies: [Int: (Object) -> Void] = [:]
    private var waiting = Set<String>()
    private var sessions: [String: String] = [:]  // target -> session
    private var contexts: [String: Int] = [:]     // session -> isolated world
    private var sent = Set<String>()
    private var photoBySession:[String:String] = [:]
    private var options: Object
    private let script: String
    private var timeout: DispatchWorkItem?
    private var stopped = false
    private var closing = false
    private var pendingChecks: [String: DispatchWorkItem] = [:]
    var childPID: pid_t { pid }

    init(script: String, options: Object) {
        self.script = script
        self.options = options
    }

    enum LaunchError: Error { case executable, pipe, spawn(Int32) }

    static func canDecorate(_ raw: String) -> Bool {
        guard let u = URLComponents(string: raw), u.scheme == "app", u.host == "-",
              u.port == nil, u.user == nil, u.password == nil,
              ["","/","/index.html"].contains(u.path) else { return false }
        let route = u.queryItems?.first { $0.name == "initialRoute" }?.value ?? ""
        return !route.hasPrefix("/avatar-overlay")
    }

    func launch(executable: URL, helper: URL, environment: [String:String] = ProcessInfo.processInfo.environment) throws {
        guard FileManager.default.isExecutableFile(atPath: executable.path) else {throw LaunchError.executable}
        var actions: posix_spawn_file_actions_t?
        var attr: posix_spawnattr_t?
        posix_spawn_file_actions_init(&actions)
        posix_spawnattr_init(&attr)
        defer {
            posix_spawn_file_actions_destroy(&actions)
            posix_spawnattr_destroy(&attr)
        }
        let a = fcntl(tx.fileHandleForReading.fileDescriptor, F_DUPFD_CLOEXEC, 10)
        let b = fcntl(rx.fileHandleForWriting.fileDescriptor, F_DUPFD_CLOEXEC, 10)
        defer { if a >= 0 { close(a) }; if b >= 0 { close(b) } }
        guard a >= 0, b >= 0,
              posix_spawnattr_setflags(&attr, Int16(POSIX_SPAWN_CLOEXEC_DEFAULT)) == 0,
              posix_spawn_file_actions_addopen(&actions,0,"/dev/null",O_RDONLY,0) == 0,
              posix_spawn_file_actions_addopen(&actions,1,"/dev/null",O_WRONLY,0) == 0,
              posix_spawn_file_actions_addopen(&actions,2,"/dev/null",O_WRONLY,0) == 0,
              posix_spawn_file_actions_adddup2(&actions,a,3) == 0,
              posix_spawn_file_actions_adddup2(&actions,b,4) == 0 else {throw LaunchError.pipe}
        let args = [executable.path, "--remote-debugging-pipe"]
        let argv = args.map {strdup($0)} + [nil]
        let envp = environment.map {strdup($0.key + "=" + $0.value)} + [nil]
        defer { argv.forEach {free($0)}; envp.forEach {free($0)} }
        continuity = try SessionContinuity(reader:rx.fileHandleForReading,writer:tx.fileHandleForWriting,helper:helper)
        let result = posix_spawn(&pid, executable.path, &actions, &attr, argv, envp)
        guard result == 0 else {continuity = nil; throw LaunchError.spawn(result)}
        try? tx.fileHandleForReading.close()
        try? rx.fileHandleForWriting.close()
        let child = pid
        DispatchQueue.global(qos:.utility).async { [weak self] in
            var status: Int32 = 0
            while waitpid(child, &status, 0) == -1 && errno == EINTR {}
            DispatchQueue.main.async { [weak self] in self?.finish() }
        }
        readQueue.async { [weak self, stream = rx.fileHandleForReading] in
            var buffer = Data()
            var bytes = [UInt8](repeating: 0, count: 65536)
            while true {
                // read(upToCount:) may block until its entire buffer fills on
                // macOS. A single read must return even for a tiny response.
                let count = Darwin.read(stream.fileDescriptor, &bytes, bytes.count)
                if count < 0 && errno == EINTR { continue }
                if count <= 0 { break }
                buffer.append(contentsOf: bytes.prefix(count))
                while let end = buffer.firstIndex(of: 0) {
                    let line = Data(buffer[..<end])
                    buffer.removeSubrange(...end)
                    if let msg = try? JSONSerialization.jsonObject(with:line) as? Object {
                        DispatchQueue.main.async { [weak self] in self?.handle(msg) }
                    }
                }
                if buffer.count > 8_000_000 { break }
            }
            DispatchQueue.main.async { [weak self] in
                if let conn = self, !conn.stopped {conn.phase = .unavailable}
            }
        }
        call("Target.setDiscoverTargets", ["discover":true,"filter":[["type":"page"]]])
        let task = DispatchWorkItem { [weak self] in
            guard let self, !self.stopped, !self.closing, self.sent.isEmpty else {return}
            self.phase = .unavailable
        }
        timeout = task
        DispatchQueue.main.asyncAfter(deadline:.now()+20,execute:task)
    }

    private func call(_ method:String, _ params:Object = [:], in session:String? = nil,
                      then reply: ((Object)->Void)? = nil) {
        guard !stopped else {return}
        seq += 1
        var message:Object = ["id":seq,"method":method,"params":params]
        if let session {message["sessionId"] = session}
        if let reply { replies[seq] = reply }
        let packet = message
        sendQueue.async { [weak self, file = tx.fileHandleForWriting] in
            guard var data = try? JSONSerialization.data(withJSONObject:packet,options:.withoutEscapingSlashes) else {return}
            data.append(0)
            do { try file.write(contentsOf:data) }
            catch { DispatchQueue.main.async { [weak self] in
                if let self, !self.stopped {self.phase = .unavailable}
            }}
        }
    }

    private func handle(_ message: Object) {
        guard !stopped else { return }
        if let id = message["id"] as? Int {
            replies.removeValue(forKey:id)?(message["result"] as? Object ?? [:])
            return
        }
        guard !closing else {return}
        let params = message["params"] as? Object ?? [:]
        switch message["method"] as? String {
        case "Target.targetCreated","Target.targetInfoChanged":
            guard let info = params["targetInfo"] as? Object, info["type"] as? String == "page",
                  let id = info["targetId"] as? String, let url = info["url"] as? String,
                  Self.canDecorate(url), sessions[id] == nil, !waiting.contains(id) else { return }
            waiting.insert(id)
            call("Target.attachToTarget",["targetId":id,"flatten":true]) { [weak self] r in
                guard let self else {return}
                self.waiting.remove(id)
                guard let sid = r["sessionId"] as? String else {return}
                self.sessions[id] = sid
                self.call("Page.enable", in:sid)
                self.check(sid,after:0.25)
            }
        case "Target.targetDestroyed":
            if let id = params["targetId"] as? String,let sid = sessions.removeValue(forKey:id) {
                forget(sid)
            }
        case "Target.detachedFromTarget":
            if let sid = params["sessionId"] as? String {
                sessions = sessions.filter { $0.value != sid };forget(sid)
            }
        case "Page.frameNavigated":
            if let sid = message["sessionId"] as? String, let f = params["frame"] as? Object,
               f["parentId"] == nil, let url=f["url"] as? String {
                forget(sid)
                if Self.canDecorate(url) {check(sid,after:0.35)}
            }
        default: break
        }
    }
    private func forget(_ sid:String) {
        contexts[sid] = nil; sent.remove(sid);photoBySession[sid]=nil
        pendingChecks.removeValue(forKey:sid)?.cancel()
    }
    private func check(_ sid:String, after delay:Double) {
        pendingChecks.removeValue(forKey:sid)?.cancel()
        let task = DispatchWorkItem { [weak self] in
            guard let self, !self.stopped, !self.closing, self.sessions.values.contains(sid) else {return}
            self.pendingChecks[sid] = nil
            self.call("Page.getFrameTree", in:sid) { [weak self] r in
                guard let self, let tree=r["frameTree"] as? Object,let frame=tree["frame"] as? Object,
                      let url=frame["url"] as? String,Self.canDecorate(url),let fid=frame["id"] as? String else {return}
                self.call("Page.createIsolatedWorld",["frameId":fid,"worldName":"local.shallows.wallpaper"],in:sid) { [weak self] r in
                    guard let self,!self.closing,let ctx=r["executionContextId"] as? Int else {return}
                    self.contexts[sid]=ctx
                    self.installIfReady(sid)
                }
            }
        }
        pendingChecks[sid]=task
        DispatchQueue.main.asyncAfter(deadline:.now()+delay,execute:task)
    }
    private func evaluate(_ js:String, _ sid:String, then:((Any?)->Void)? = nil) {
        guard let ctx=contexts[sid] else {return}
        call("Runtime.evaluate",["contextId":ctx,"expression":js,"returnByValue":true,"awaitPromise":true,
                                 "userGesture":false,"silent":true],in:sid) { [weak self] r in
            guard let self, self.contexts[sid]==ctx else {return}
            then?((r["result"] as? Object)?["value"])
        }
    }
    private func installIfReady(_ sid:String) {
        let probe = """
          (()=>{if(location.protocol!=='app:'||location.hostname!=='-')return 0;
          if(window.__shallowSeaDesktop)return 2;
          return document.querySelector('main:is([data-app-shell-main-surface],.main-surface,[class*="MainContentSurface"])')?1:0})()
          """
        evaluate(probe,sid) { [weak self] value in
            guard let self, !self.stopped, !self.closing else {return}
            switch value as? Int {
            case 2: self.ready(sid)
            case 1:
                self.evaluate(self.script,sid) { [weak self] value in
                    guard let self,!self.closing else {return}
                    if value as? String == "installed" {self.ready(sid)}
                    else if value as? String == "waiting" {self.check(sid,after:1)}
                    else if self.sent.isEmpty {self.phase = .unavailable}
                }
            default: self.check(sid,after:self.phase == .launching ? 0.85 : 4)
            }
        }
    }
    private func ready(_ sid:String) {
        timeout?.cancel()
        sent.insert(sid)
        phase = .installed
        push(sid)
    }
    private func push(_ sid:String) {
        var payload=options
        let photoID=payload["photoID"] as? String ?? ""
        if photoBySession[sid]==photoID {payload["photo"]=nil}
        photoBySession[sid]=photoID
        guard let data=try? JSONSerialization.data(withJSONObject:payload),
              let string=String(data:data,encoding:.utf8) else {return}
        evaluate("window.__shallowSeaDesktop?.set(\(string))",sid)
    }
    func update(_ settings:Object) {
        options=settings
        for id in sent {push(id)}
    }
    func removeTheme(completion: @escaping ()->Void) {
        closing=true
        timeout?.cancel()
        for item in pendingChecks.values {item.cancel()}
        pendingChecks.removeAll()
        call("Target.setDiscoverTargets",["discover":false])
        let active=Array(contexts.keys)
        guard !active.isEmpty else { completion();return }
        var left=active.count
        for sid in active {
            evaluate("window.__shallowSeaDisabled=true;window.__shallowSeaDesktop?.destroy();true",sid) { _ in
                left-=1
                if left==0 {completion()}
            }
        }
    }
    private func finish() {
        stopped=true
        timeout?.cancel()
        for item in pendingChecks.values {item.cancel()}
        pendingChecks.removeAll(); replies.removeAll();sessions.removeAll()
        sent.removeAll(); contexts.removeAll(); photoBySession.removeAll()
        try? tx.fileHandleForWriting.close()
        continuity = nil
        phase = .ended
    }
}
