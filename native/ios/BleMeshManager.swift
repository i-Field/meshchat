import Foundation
import CoreBluetooth

struct MeshPeerInfo: Codable {
    let id: String
    let name: String
    let rssi: Int
    let connected: Bool
    let lastSeen: Int64
}

final class BleMeshManager: NSObject {
    static let serviceUUID = CBUUID(string: "7D2E0001-8F4B-4C9A-B1E2-000000000001")
    static let charUUID = CBUUID(string: "7D2E0002-8F4B-4C9A-B1E2-000000000002")

    var onPacketReceived: ((String) -> Void)?
    var onPeersUpdated: (([MeshPeerInfo]) -> Void)?
    var onStatusChanged: ((Bool, Bool, Bool) -> Void)?

    private var centralManager: CBCentralManager!
    private var peripheralManager: CBPeripheralManager!
    private var gattCharacteristic: CBMutableCharacteristic?

    private var discoveredPeripherals: [UUID: CBPeripheral] = [:]
    private var peerInfos: [UUID: MeshPeerInfo] = [:]
    private var peripheralWriteChars: [UUID: CBCharacteristic] = [:]
    private var subscribedCentrals: [CBCentral] = []

    // Reassembly buffer: senderTagKey -> [chunkIdx: Data]
    private var chunkBuffers: [String: (total: Int, chunks: [Int: Data], createdAt: Date)] = [:]
    private var seenPacketIds: [String] = []
    private var isAdvertising = false
    private var isScanning = false
    private var desiredActive = false

    override init() {
        super.init()
        centralManager = CBCentralManager(
            delegate: self,
            queue: .main,
            options: [CBCentralManagerOptionRestoreIdentifierKey: "com.meshchat.central"]
        )
        peripheralManager = CBPeripheralManager(
            delegate: self,
            queue: .main,
            options: [CBPeripheralManagerOptionRestoreIdentifierKey: "com.meshchat.peripheral"]
        )
    }

    func startMesh() {
        desiredActive = true
        beginScanningIfReady()
        beginAdvertisingIfReady()
        emitStatus()
    }

    func stopMesh() {
        desiredActive = false
        if centralManager.isScanning {
            centralManager.stopScan()
        }
        if peripheralManager.isAdvertising {
            peripheralManager.stopAdvertising()
        }
        isScanning = false
        isAdvertising = false
        emitStatus()
    }

    func broadcastPacket(_ packetJson: String) {
        guard let data = packetJson.data(using: .utf8) else { return }
        rememberSeenPacket(json: packetJson)
        let frames = buildChunkFrames(payload: data)

        for frame in frames {
            // 1. Notify all subscribed Central phones connected to our Peripheral service
            if let char = gattCharacteristic, !subscribedCentrals.isEmpty {
                peripheralManager.updateValue(frame, for: char, onSubscribedCentrals: nil)
            }
            // 2. Write to all connected Peripheral phones we scanned as Central
            for (uuid, peripheral) in discoveredPeripherals {
                guard peripheral.state == .connected, let writeChar = peripheralWriteChars[uuid] else { continue }
                let writeType: CBCharacteristicWriteType = writeChar.properties.contains(.writeWithoutResponse)
                    ? .withoutResponse
                    : .withResponse
                peripheral.writeValue(frame, for: writeChar, type: writeType)
            }
        }
    }

    private func beginScanningIfReady() {
        guard desiredActive, centralManager.state == .poweredOn else { return }
        centralManager.scanForPeripherals(
            withServices: [Self.serviceUUID],
            options: [CBCentralManagerScanOptionAllowDuplicatesKey: true]
        )
        isScanning = true
    }

    private func beginAdvertisingIfReady() {
        guard desiredActive, peripheralManager.state == .poweredOn else { return }
        if gattCharacteristic == nil {
            let char = CBMutableCharacteristic(
                type: Self.charUUID,
                properties: [.read, .write, .writeWithoutResponse, .notify],
                value: nil,
                permissions: [.readable, .writeable]
            )
            let service = CBMutableService(type: Self.serviceUUID, primary: true)
            service.characteristics = [char]
            gattCharacteristic = char
            peripheralManager.add(service)
        }
        if !peripheralManager.isAdvertising {
            peripheralManager.startAdvertising([
                CBAdvertisementDataServiceUUIDsKey: [Self.serviceUUID],
                CBAdvertisementDataLocalNameKey: "meshchat"
            ])
            isAdvertising = true
        }
    }

    private func buildChunkFrames(payload: Data) -> [Data] {
        let chunkSize = 150
        let total = max(1, Int(ceil(Double(payload.count) / Double(chunkSize))))
        let tag = UInt16.random(in: 1...UInt16.max)
        let tagHi = UInt8((tag >> 8) & 0xFF)
        let tagLo = UInt8(tag & 0xFF)

        var frames: [Data] = []
        for idx in 0..<total {
            let start = idx * chunkSize
            let end = min(payload.count, start + chunkSize)
            var frame = Data([0x4D, 0x43, tagHi, tagLo, UInt8(idx), UInt8(total)])
            frame.append(payload.subdata(in: start..<end))
            frames.append(frame)
        }
        return frames
    }

    private func pruneChunkBuffers() {
        let now = Date()
        chunkBuffers = chunkBuffers.filter { now.timeIntervalSince($0.value.createdAt) <= 15.0 }
        while chunkBuffers.count >= 32, let oldestKey = chunkBuffers.min(by: { $0.value.createdAt < $1.value.createdAt })?.key {
            chunkBuffers.removeValue(forKey: oldestKey)
        }
    }

    private func ingestFrame(_ data: Data, fromPeerKey: String) {
        guard data.count >= 6, data.count <= 512, data[0] == 0x4D, data[1] == 0x43 else { return }
        let tag = (UInt16(data[2]) << 8) | UInt16(data[3])
        let idx = Int(data[4])
        let total = Int(data[5])
        guard total > 0, total <= 80, idx < total else { return }

        pruneChunkBuffers()

        let key = "\(fromPeerKey):\(tag)"
        let slice = data.subdata(in: 6..<data.count)

        var entry = chunkBuffers[key] ?? (total: total, chunks: [:], createdAt: Date())
        entry.chunks[idx] = slice
        chunkBuffers[key] = entry

        if entry.chunks.count == total {
            chunkBuffers.removeValue(forKey: key)
            var full = Data()
            for i in 0..<total {
                if let part = entry.chunks[i] {
                    full.append(part)
                    if full.count > 16384 { return }
                } else {
                    return
                }
            }
            guard let json = String(data: full, encoding: .utf8) else { return }
            if rememberSeenPacket(json: json) {
                onPacketReceived?(json)
            }
        }
    }

    @discardableResult
    private func rememberSeenPacket(json: String) -> Bool {
        guard let data = json.data(using: .utf8),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let id = obj["id"] as? String else {
            return true
        }
        if seenPacketIds.contains(id) {
            return false
        }
        seenPacketIds.append(id)
        if seenPacketIds.count > 256 {
            seenPacketIds.removeFirst()
        }
        return true
    }

    private func emitPeers() {
        onPeersUpdated?(Array(peerInfos.values))
    }

    private func emitStatus() {
        onStatusChanged?(desiredActive, isAdvertising, isScanning)
    }
}

extension BleMeshManager: CBCentralManagerDelegate {
    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        if central.state == .poweredOn {
            beginScanningIfReady()
        } else {
            isScanning = false
        }
        emitStatus()
    }

    func centralManager(_ central: CBCentralManager, willRestoreState dict: [String: Any]) {
        if let peripherals = dict[CBCentralManagerRestoredStatePeripheralsKey] as? [CBPeripheral] {
            for p in peripherals {
                discoveredPeripherals[p.identifier] = p
                p.delegate = self
            }
        }
    }

    func centralManager(
        _ central: CBCentralManager,
        didDiscover peripheral: CBPeripheral,
        advertisementData: [String: Any],
        rssi RSSI: NSNumber
    ) {
        let nowMs = Int64(Date().timeIntervalSince1970 * 1000)
        discoveredPeripherals[peripheral.identifier] = peripheral
        peerInfos[peripheral.identifier] = MeshPeerInfo(
            id: peripheral.identifier.uuidString,
            name: peripheral.name ?? (advertisementData[CBAdvertisementDataLocalNameKey] as? String) ?? "meshchat iOS/Android",
            rssi: RSSI.intValue,
            connected: peripheral.state == .connected,
            lastSeen: nowMs
        )
        emitPeers()

        if peripheral.state == .disconnected {
            peripheral.delegate = self
            central.connect(peripheral, options: nil)
        }
    }

    func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
        if let existing = peerInfos[peripheral.identifier] {
            peerInfos[peripheral.identifier] = MeshPeerInfo(
                id: existing.id,
                name: existing.name,
                rssi: existing.rssi,
                connected: true,
                lastSeen: Int64(Date().timeIntervalSince1970 * 1000)
            )
            emitPeers()
        }
        peripheral.discoverServices([Self.serviceUUID])
    }

    func centralManager(_ central: CBCentralManager, didDisconnectPeripheral peripheral: CBPeripheral, error: Error?) {
        peripheralWriteChars.removeValue(forKey: peripheral.identifier)
        if let existing = peerInfos[peripheral.identifier] {
            peerInfos[peripheral.identifier] = MeshPeerInfo(
                id: existing.id,
                name: existing.name,
                rssi: existing.rssi,
                connected: false,
                lastSeen: Int64(Date().timeIntervalSince1970 * 1000)
            )
            emitPeers()
        }
        if desiredActive {
            central.connect(peripheral, options: nil)
        }
    }
}

extension BleMeshManager: CBPeripheralDelegate {
    func peripheral(_ peripheral: CBPeripheral, didDiscoverServices error: Error?) {
        guard let services = peripheral.services else { return }
        for service in services where service.uuid == Self.serviceUUID {
            peripheral.discoverCharacteristics([Self.charUUID], for: service)
        }
    }

    func peripheral(_ peripheral: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
        guard let chars = service.characteristics else { return }
        for char in chars where char.uuid == Self.charUUID {
            peripheralWriteChars[peripheral.identifier] = char
            if char.properties.contains(.notify) {
                peripheral.setNotifyValue(true, for: char)
            }
        }
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateValueFor characteristic: CBCharacteristic, error: Error?) {
        guard let data = characteristic.value else { return }
        ingestFrame(data, fromPeerKey: peripheral.identifier.uuidString)
    }
}

extension BleMeshManager: CBPeripheralManagerDelegate {
    func peripheralManagerDidUpdateState(_ peripheral: CBPeripheralManager) {
        if peripheral.state == .poweredOn {
            beginAdvertisingIfReady()
        } else {
            isAdvertising = false
        }
        emitStatus()
    }

    func peripheralManager(_ peripheral: CBPeripheralManager, willRestoreState dict: [String: Any]) {
        // Restore background peripheral state
    }

    func peripheralManager(_ peripheral: CBPeripheralManager, central: CBCentral, didSubscribeTo characteristic: CBCharacteristic) {
        if !subscribedCentrals.contains(where: { $0.identifier == central.identifier }) {
            subscribedCentrals.append(central)
        }
    }

    func peripheralManager(_ peripheral: CBPeripheralManager, central: CBCentral, didUnsubscribeFrom characteristic: CBCharacteristic) {
        subscribedCentrals.removeAll { $0.identifier == central.identifier }
    }

    func peripheralManager(_ peripheral: CBPeripheralManager, didReceiveWrite requests: [CBATTRequest]) {
        for req in requests {
            if let data = req.value {
                ingestFrame(data, fromPeerKey: req.central.identifier.uuidString)
            }
            peripheral.respond(to: req, withResult: .success)
        }
    }
}
