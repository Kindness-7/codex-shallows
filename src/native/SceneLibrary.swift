import AppKit
import Foundation
import ImageIO
import UniformTypeIdentifiers

struct SceneSpec:Decodable {
    let id:String
    let name:String
    let action:String
    let densityLabel:String
    let template:Bool?
}

struct SceneProfile:Codable,Equatable {
    var intensity=65
    var speed=10
    var density=2
    var interactive=true
    var data:[String:Any] {
        ["intensity":intensity,"speed":speed,"density":density,"interactive":interactive]
    }
    mutating func set(_ key:String,_ value:Any) {
        switch key {
        case "intensity": if let v=value as? Int { intensity=min(100,max(10,v)) }
        case "speed": if let v=value as? Int {speed=min(16,max(4,v))}
        case "density": if let v=value as? Int {density=min(2,max(0,v))}
        case "interactive": if let v=value as? Bool {interactive=v}
        default:break
        }
    }
}

struct UserPhoto:Codable {
    let id:String
    let name:String
    var isSafe:Bool {
        guard id.hasPrefix("local-"), let uuid=UUID(uuidString:String(id.dropFirst(6))) else{return false}
        return id=="local-"+uuid.uuidString.lowercased()
    }
}

enum PhotoError:LocalizedError {
    case tooBig,invalid,storage
    var errorDescription:String? {
        switch self {
        case .tooBig:return "请选择 30 MB 以内的图片。"
        case .invalid:return "图片无法读取，请选择 JPEG、PNG、HEIC 或 WebP 文件。"
        case .storage:return "无法保存图片，请检查可用空间。"
        }
    }
}

// Settings are scoped to the scene ID, so adding or removing an item never
// changes another scene's choices. No filenames from the web UI become paths.
final class SceneLibrary {
    private let defaults:UserDefaults
    private let root:URL
    let builtins:[SceneSpec]
    private let photoType:SceneSpec
    private(set) var id:String
    private(set) var photos:[UserPhoto]
    private var profiles:[String:SceneProfile]
    private var currentPhoto:(id:String,url:String)?
    private let fm=FileManager.default

    init(manifest:URL,defaults:UserDefaults = .standard,folder:URL?=nil) throws {
        let entries=try JSONDecoder().decode([SceneSpec].self,from:Data(contentsOf:manifest))
        let available=entries.filter{$0.template != true}
        guard let first=available.first,let template=entries.first(where:{$0.id=="photo"}) else {
            throw CocoaError(.fileReadCorruptFile)
        }
        self.defaults=defaults
        builtins=available;photoType=template
        let support=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0]
        let directory=folder ?? support.appendingPathComponent("Shallows/Scenes",isDirectory:true)
        root=directory
        let stored=defaults.data(forKey:"sceneProfiles.v2") ?? Data()
        profiles=(try? JSONDecoder().decode([String:SceneProfile].self,from:stored)) ?? [:]
        // Keep the old density and transparency. Click-only gestures use a
        // new preference. There is no longer a hover / cursor interaction.
        if profiles[first.id]==nil {
            var preferred=SceneProfile()
            if let density=defaults.object(forKey:"density") as? Int {preferred.set("density",density)}
            if let level=defaults.object(forKey:"intensity") as? Int, (0...2).contains(level) {
                preferred.intensity=[39,72,100][level]
            }
            profiles[first.id]=preferred
        }
        let list=defaults.data(forKey:"localPhotos.v2") ?? Data()
        let known=(try? JSONDecoder().decode([UserPhoto].self,from:list)) ?? []
        let verified=known.filter{photo in
            photo.isSafe && FileManager.default.fileExists(atPath:directory.appendingPathComponent(photo.id+"/photo.jpg").path)
        }
        photos=verified
        let saved=defaults.string(forKey:"activeScene.v2") ?? first.id
        id=available.contains{$0.id==saved} || verified.contains{$0.id==saved} ? saved:first.id
    }
    var spec:SceneSpec {builtins.first{$0.id==id} ?? photoType}
    var name:String {photos.first{$0.id==id}?.name ?? spec.name}
    var all:[(id:String,name:String)] {
        builtins.map{($0.id,$0.name)}+photos.map{($0.id,$0.name)}
    }
    var profile:SceneProfile {profiles[id] ?? SceneProfile()}
    func change(_ key:String,_ value:Any) {
        var valueProfile=profile;valueProfile.set(key,value)
        profiles[id]=valueProfile
        saveProfiles()
    }
    func reset() {profiles[id]=SceneProfile();saveProfiles()}
    private func saveProfiles(){
        if let json=try? JSONEncoder().encode(profiles){defaults.set(json,forKey:"sceneProfiles.v2")}
    }
    @discardableResult func select(_ key:String) -> Bool {
        guard all.contains(where:{$0.id==key}) else {return false}
        if key != id {id=key;currentPhoto=nil;defaults.set(id,forKey:"activeScene.v2")}
        return true
    }
    private func url(_ id:String,_ file:String)->URL {
        root.appendingPathComponent(id,isDirectory:true).appendingPathComponent(file)
    }
    private func imageData(_ key:String,_ file:String) -> String? {
        guard let data=try? Data(contentsOf:url(key,file)),!data.isEmpty else {return nil}
        return "data:image/jpeg;base64,"+data.base64EncodedString()
    }
    var photoData:String {
        guard spec.template==true else {return ""}
        if let last=currentPhoto,last.id==id {return last.url}
        let value=imageData(id,"photo.jpg") ?? ""
        currentPhoto=(id,value)
        return value
    }
    var miniatures:[[String:String]] {
        photos.compactMap{photo in
            guard let thumb=imageData(photo.id,"cover.jpg") else{return nil}
            return ["id":photo.id,"name":photo.name,"thumb":thumb]
        }
    }

    // Decode only a bounded image thumbnail. Re-encoding strips EXIF, GPS
    // and any other source metadata from both local renditions.
    static func prepare(_ file:URL)throws->(image:Data,cover:Data) {
        guard file.isFileURL else {throw PhotoError.invalid}
        let info=try file.resourceValues(forKeys:[.fileSizeKey,.isRegularFileKey])
        guard info.isRegularFile==true,let size=info.fileSize,size>0 else {throw PhotoError.invalid}
        guard size<=30*1024*1024 else {throw PhotoError.tooBig}
        guard let src=CGImageSourceCreateWithURL(file as CFURL,nil),
            let kind=CGImageSourceGetType(src) as String?,
            [UTType.jpeg,UTType.png,UTType.heic,UTType.webP].map({$0.identifier}).contains(kind) else {throw PhotoError.invalid}
        func jpeg(_ maxSize:Int,_ quality:Double)throws->Data {
            let attributes:[CFString:Any]=[kCGImageSourceCreateThumbnailFromImageAlways:true,
                kCGImageSourceCreateThumbnailWithTransform:true,kCGImageSourceThumbnailMaxPixelSize:maxSize]
            guard let cg=CGImageSourceCreateThumbnailAtIndex(src,0,attributes as CFDictionary) else {throw PhotoError.invalid}
            let target=NSMutableData()
            guard let dest=CGImageDestinationCreateWithData(target,UTType.jpeg.identifier as CFString,1,nil) else {throw PhotoError.invalid}
            CGImageDestinationAddImage(dest,cg,[kCGImageDestinationLossyCompressionQuality:quality] as CFDictionary)
            guard CGImageDestinationFinalize(dest) else {throw PhotoError.invalid}
            return target as Data
        }
        return (try jpeg(2560,0.9),try jpeg(484,0.82))
    }

    func add(name:String,data:(image:Data,cover:Data))throws {
        let newID="local-"+UUID().uuidString.lowercased()
        let clean=String(name.trimmingCharacters(in:.whitespacesAndNewlines).prefix(48))
        let folder=root.appendingPathComponent(newID,isDirectory:true)
        try fm.createDirectory(at:folder,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
        do {
            try data.image.write(to:url(newID,"photo.jpg"),options:.atomic)
            try data.cover.write(to:url(newID,"cover.jpg"),options:.atomic)
        } catch {
            try? fm.removeItem(at:folder)
            throw PhotoError.storage
        }
        photos.append(UserPhoto(id:newID,name:clean.isEmpty ? "我的照片":clean))
        defaults.set(try JSONEncoder().encode(photos),forKey:"localPhotos.v2")
        select(newID)
    }
    func remove(_ key:String)throws {
        guard let i=photos.firstIndex(where:{$0.id==key && $0.isSafe}) else{return}
        let folder=root.appendingPathComponent(key,isDirectory:true)
        if fm.fileExists(atPath:folder.path) {
            // Only the two copies created by add() are ours. Leave foreign
            // files inside the private folder untouched.
            for file in ["cover.jpg","photo.jpg"] where fm.fileExists(atPath:url(key,file).path) {
                try fm.removeItem(at:url(key,file))
            }
            if (try? fm.contentsOfDirectory(atPath:folder.path).isEmpty) == true {try? fm.removeItem(at:folder)}
        }
        if id==key {select(builtins[0].id)}
        photos.remove(at:i);profiles[key]=nil;saveProfiles()
        defaults.set(try JSONEncoder().encode(photos),forKey:"localPhotos.v2")
    }
}
