import AppKit
import Foundation

let root=FileManager.default.temporaryDirectory.appendingPathComponent("ShallowsTest-"+UUID().uuidString,isDirectory:true)
let suite="local.shallows.tests."+UUID().uuidString
let d=UserDefaults(suiteName:suite)!
defer {
    d.removePersistentDomain(forName:suite)
    try? FileManager.default.removeItem(at:root)
}
let manifest=URL(fileURLWithPath:".build/scenes.json")
func readLibrary() throws -> SceneLibrary {try SceneLibrary(manifest:manifest,defaults:d,folder:root)}
d.set(1,forKey:"density");d.set(0,forKey:"intensity")
let initial=try readLibrary()
precondition(initial.id=="shallows" && initial.profile.intensity==39 && initial.profile.density==1)
precondition(initial.all.count>=9 && initial.profile.interactive)
precondition(!initial.select("../../bogus"))
for key in ["tide","dunes","orbit","quack","toast","moo"] {
    precondition(initial.select(key) && initial.spec.id==key && initial.spec.template != true)
}
precondition(initial.select("shallows"))
initial.change("speed",7)
initial.change("interactive",false)
precondition(initial.select("aurora"))
initial.change("density",0);initial.change("speed",12)
let reloaded=try readLibrary()
precondition(reloaded.id=="aurora" && reloaded.profile.speed==12 && reloaded.profile.density==0)
precondition(reloaded.select("shallows"))
precondition(!reloaded.profile.interactive && reloaded.profile.speed==7)
reloaded.reset()
precondition(reloaded.profile==SceneProfile())
let source=URL(fileURLWithPath:"assets/shallows.png")
let original=try Data(contentsOf:source)
let payload=try SceneLibrary.prepare(source)
try reloaded.add(name:"海面 \"A\" <&>",data:payload)
let selected=reloaded.id
precondition(reloaded.photoData.hasPrefix("data:image/jpeg;base64,"))
precondition(reloaded.miniatures.count==1 && reloaded.spec.id=="photo")
let photoLib=try readLibrary()
precondition(photoLib.id==selected && photoLib.all.last?.name=="海面 \"A\" <&>")
try photoLib.remove("../../anything")
precondition(photoLib.id==selected)
try photoLib.remove(selected)
precondition(photoLib.id=="shallows" && photoLib.photos.isEmpty && photoLib.photoData.isEmpty)
let after=try Data(contentsOf:source)
precondition(original==after)
do {
  _=try SceneLibrary.prepare(manifest)
  fatalError("non-image import should fail")
} catch PhotoError.invalid {}
print("PASS: scene discovery, migration, profiles, image import, persistence, removal, invalid input")
