// Build the embedded web files with system frameworks on a clean Mac.
// The Node developer command feeds the same inputs to the same assembler.
import Foundation
import JavaScriptCore

struct BuildError: LocalizedError {
    let message: String
    var errorDescription: String? { message }
}

func build() throws {
    let fm=FileManager.default
    let root=URL(fileURLWithPath:fm.currentDirectoryPath,isDirectory:true)
    let textTypes:Set<String>=["mjs","js","json","css","html"]
    let imageTypes:Set<String>=["png","jpg","webp"]
    var input=[String:String]()
    func collect(_ relative:String) throws {
        let dir=root.appendingPathComponent(relative,isDirectory:true)
        let props:Set<URLResourceKey>=[.isSymbolicLinkKey,.isDirectoryKey,.isRegularFileKey]
        for url in try fm.contentsOfDirectory(at:dir,includingPropertiesForKeys:Array(props),options:.skipsHiddenFiles) {
            let info=try url.resourceValues(forKeys:props)
            if info.isSymbolicLink==true {continue}
            let key=relative+"/"+url.lastPathComponent
            if info.isDirectory==true {try collect(key);continue}
            guard info.isRegularFile==true else {continue}
            if textTypes.contains(url.pathExtension) {input[key]=try String(contentsOf:url,encoding:.utf8)}
            if imageTypes.contains(url.pathExtension) {input[key]=try Data(contentsOf:url).base64EncodedString()}
        }
    }
    for folder in ["src/web","src/scenes","assets"] {try collect(folder)}
    let js=try String(contentsOfFile:"scripts/assemble.js",encoding:.utf8)
    guard let context=JSContext() else {throw BuildError(message:"无法初始化 JavaScriptCore。")}
    var error:String?
    context.exceptionHandler={_,exception in error=exception?.toString() ?? "JavaScriptCore error"}
    context.evaluateScript(js)
    let result=context.objectForKeyedSubscript("assemble")?.call(withArguments:[input])
    if let error {throw BuildError(message:error)}
    guard let files=result?.toDictionary() as? [String:String] else {throw BuildError(message:"未能生成场景库。")}
    try fm.createDirectory(atPath:".build",withIntermediateDirectories:true)
    for name in ["浅海.html","场景库.html",".build/background.js",".build/scenes.json"] {
        guard let text=files[name],!text.isEmpty else {throw BuildError(message:"缺少 "+name)}
        try text.write(toFile:name,atomically:true,encoding:.utf8)
    }
}
do {try build()} catch {
    FileHandle.standardError.write(Data(("场景打包失败，"+error.localizedDescription+"\n").utf8))
    exit(1)
}
