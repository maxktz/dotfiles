// brightness-step up|down|get: the MacBook's own screen brightness, in 1/16 steps (like the keys).
// Used by Karabiner for the MacBook's brightness keys, so MonitorControl (which would change every screen)
// never sees them. Talks to DisplayServices directly; no permissions needed.
import CoreGraphics
import Foundation

let ds = dlopen("/System/Library/PrivateFrameworks/DisplayServices.framework/DisplayServices", RTLD_NOW)
typealias Get = @convention(c) (CGDirectDisplayID, UnsafeMutablePointer<Float>) -> Int32
typealias Set = @convention(c) (CGDirectDisplayID, Float) -> Int32
let get = unsafeBitCast(dlsym(ds, "DisplayServicesGetBrightness"), to: Get.self)
let set = unsafeBitCast(dlsym(ds, "DisplayServicesSetBrightness"), to: Set.self)

var ids = [CGDirectDisplayID](repeating: 0, count: 16)
var n: UInt32 = 0
CGGetOnlineDisplayList(16, &ids, &n)
guard let builtIn = ids[0..<Int(n)].first(where: { CGDisplayIsBuiltin($0) != 0 }) else { exit(1) }

var v: Float = 0
guard get(builtIn, &v) == 0 else { exit(1) }
let arg = CommandLine.arguments.dropFirst().first ?? "get"
if arg == "get" { print(v); exit(0) }
let step: Float = 1.0 / 16
let target = arg == "up" ? (v / step).rounded(.down) * step + step : (v / step).rounded(.up) * step - step
_ = set(builtIn, min(1, max(0, target)))
