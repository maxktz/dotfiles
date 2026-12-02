// zmk-ble: a byte pipe to a ZMK Studio keyboard over Bluetooth.
// stdin bytes are written to the Studio RPC characteristic; its notifications go to stdout.
// Finds the keyboard among devices already connected to the Mac (a paired keyboard doesn't advertise).
// Status and errors go to stderr; "ready" on stderr means the pipe is open.
import CoreBluetooth
import Foundation

let service = CBUUID(string: "00000000-0196-6107-c967-c5cfb1c2482a")
let rpc = CBUUID(string: "00000001-0196-6107-c967-c5cfb1c2482a")
let hid = CBUUID(string: "1812")

let debug = ProcessInfo.processInfo.environment["ZMK_BLE_DEBUG"] != nil
func log(_ s: String) { FileHandle.standardError.write((s + "\n").data(using: .utf8)!) }
func fail(_ s: String) -> Never { log("error: " + s); exit(1) }

final class Bridge: NSObject, CBCentralManagerDelegate, CBPeripheralDelegate {
    var central: CBCentralManager!
    var peripheral: CBPeripheral?
    var chr: CBCharacteristic?
    let name = CommandLine.arguments.dropFirst().first

    override init() {
        super.init()
        central = CBCentralManager(delegate: self, queue: nil)
    }

    func centralManagerDidUpdateState(_ c: CBCentralManager) {
        switch c.state {
        case .poweredOn:
            let found = c.retrieveConnectedPeripherals(withServices: [service]) + c.retrieveConnectedPeripherals(withServices: [hid])
            let match = found.first { p in name == nil || (p.name ?? "").localizedCaseInsensitiveContains(name!) }
            guard let p = match else {
                fail("no connected keyboard" + (name.map { " named \($0)" } ?? "") + " (connected: " + found.map { $0.name ?? "?" }.joined(separator: ", ") + ")")
            }
            peripheral = p
            p.delegate = self
            log("connecting to \(p.name ?? "?")")
            c.connect(p)
        case .unauthorized: fail("Bluetooth permission denied (System Settings > Privacy & Security > Bluetooth)")
        case .poweredOff: fail("Bluetooth is off")
        case .unsupported: fail("Bluetooth unsupported")
        default: break
        }
    }

    func centralManager(_ c: CBCentralManager, didConnect p: CBPeripheral) { p.discoverServices([service]) }
    func centralManager(_ c: CBCentralManager, didFailToConnect p: CBPeripheral, error: Error?) { fail("connect: \(error?.localizedDescription ?? "?")") }
    func centralManager(_ c: CBCentralManager, didDisconnectPeripheral p: CBPeripheral, error: Error?) { fail("disconnected") }

    func peripheral(_ p: CBPeripheral, didDiscoverServices error: Error?) {
        guard let s = p.services?.first(where: { $0.uuid == service }) else { fail("keyboard has no ZMK Studio service (firmware without Studio?)") }
        p.discoverCharacteristics([rpc], for: s)
    }

    func peripheral(_ p: CBPeripheral, didDiscoverCharacteristicsFor s: CBService, error: Error?) {
        guard let c = s.characteristics?.first(where: { $0.uuid == rpc }) else { fail("no Studio RPC characteristic") }
        chr = c
        if debug { log("props \(c.properties.rawValue) maxWrite \(p.maximumWriteValueLength(for: .withoutResponse))") }
        p.setNotifyValue(true, for: c)
    }

    func peripheral(_ p: CBPeripheral, didUpdateNotificationStateFor c: CBCharacteristic, error: Error?) {
        if let e = error { fail("notify: \(e.localizedDescription)") }
        log("ready")
        Thread { self.pump() }.start()
    }

    func peripheral(_ p: CBPeripheral, didUpdateValueFor c: CBCharacteristic, error: Error?) {
        if let e = error { log("notify error: \(e.localizedDescription)") }
        if let d = c.value { if debug { log("rx \(d.count)") }; FileHandle.standardOutput.write(d) }
    }

    func peripheral(_ p: CBPeripheral, didWriteValueFor c: CBCharacteristic, error: Error?) {
        if let e = error { log("write error: \(e.localizedDescription)") }
    }

    func pump() {
        let input = FileHandle.standardInput
        while true {
            let data = input.availableData
            if data.isEmpty { DispatchQueue.main.async { self.peripheral.map { self.central.cancelPeripheralConnection($0) }; exit(0) }; return }
            DispatchQueue.main.async {
                guard let p = self.peripheral, let c = self.chr else { return }
                // Studio's characteristic is write + indicate (no write-without-response).
                let type: CBCharacteristicWriteType = c.properties.contains(.writeWithoutResponse) ? .withoutResponse : .withResponse
                let max = p.maximumWriteValueLength(for: type)
                var i = 0
                while i < data.count {
                    let end = min(i + max, data.count)
                    if debug { log("tx \(end - i)") }
                    p.writeValue(data.subdata(in: i..<end), for: c, type: type)
                    i = end
                }
            }
        }
    }
}

// macOS asks the "responsible" process for Bluetooth permission: when run from a terminal or an agent
// that's the parent app, which may lack a Bluetooth usage description (TCC then kills us). Re-run ourselves
// with responsibility disclaimed, so the permission belongs to zmk-ble itself.
func disclaimAndRerun() -> Never? {
    if ProcessInfo.processInfo.environment["ZMK_BLE_CHILD"] != nil { return nil }
    typealias Disclaim = @convention(c) (UnsafeMutablePointer<posix_spawnattr_t?>, Int32) -> Int32
    guard let sym = dlsym(UnsafeMutableRawPointer(bitPattern: -2), "responsibility_spawnattrs_setdisclaim") else { return nil }
    var attr: posix_spawnattr_t?
    posix_spawnattr_init(&attr)
    _ = unsafeBitCast(sym, to: Disclaim.self)(&attr, 1)
    setenv("ZMK_BLE_CHILD", "1", 1)
    let path = Bundle.main.executablePath ?? CommandLine.arguments[0]
    var argv: [UnsafeMutablePointer<CChar>?] = CommandLine.arguments.map { strdup($0) } + [nil]
    var pid: pid_t = 0
    guard posix_spawn(&pid, path, nil, &attr, &argv, environ) == 0 else { return nil }
    signal(SIGTERM) { _ in exit(143) }
    var status: Int32 = 0
    waitpid(pid, &status, 0)
    exit((status & 0x7f) == 0 ? (status >> 8) & 0xff : 128 + (status & 0x7f))
}
_ = disclaimAndRerun()

setvbuf(stdout, nil, _IONBF, 0)
let bridge = Bridge()
RunLoop.main.run()
