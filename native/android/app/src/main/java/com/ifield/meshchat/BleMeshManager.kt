package com.ifield.meshchat

import android.annotation.SuppressLint
import android.bluetooth.*
import android.bluetooth.le.*
import android.content.Context
import android.os.Build
import android.os.ParcelUuid
import org.json.JSONArray
import org.json.JSONObject
import java.nio.charset.StandardCharsets
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import kotlin.math.ceil
import kotlin.random.Random

data class AndroidMeshPeer(
    val id: String,
    val name: String,
    val rssi: Int,
    val connected: Boolean,
    val lastSeen: Long
)

@SuppressLint("MissingPermission")
class BleMeshManager(private val context: Context) {
    companion object {
        val SERVICE_UUID: UUID = UUID.fromString("7D2E0001-8F4B-4C9A-B1E2-000000000001")
        val CHAR_UUID: UUID = UUID.fromString("7D2E0002-8F4B-4C9A-B1E2-000000000002")
        val CCCD_UUID: UUID = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb")
    }

    var onPacketReceived: ((String) -> Unit)? = null
    var onPeersUpdated: ((String) -> Unit)? = null
    var onStatusChanged: ((Boolean, Boolean, Boolean) -> Unit)? = null

    private val bluetoothManager =
        context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
    private val adapter: BluetoothAdapter? = bluetoothManager?.adapter

    private var scanner: BluetoothLeScanner? = null
    private var advertiser: BluetoothLeAdvertiser? = null
    private var gattServer: BluetoothGattServer? = null
    private var gattCharacteristic: BluetoothGattCharacteristic? = null

    private val connectedGatts = ConcurrentHashMap<String, BluetoothGatt>()
    private val writeChars = ConcurrentHashMap<String, BluetoothGattCharacteristic>()
    private val subscribedDevices = ConcurrentHashMap<String, BluetoothDevice>()
    private val peers = ConcurrentHashMap<String, AndroidMeshPeer>()

    private data class ChunkBucket(val total: Int, val createdAt: Long, val chunks: MutableMap<Int, ByteArray>)
    private val chunkBuffers = ConcurrentHashMap<String, ChunkBucket>()
    private val seenIds = ArrayDeque<String>()
    private val txExecutor = Executors.newSingleThreadExecutor()

    private var active = false
    private var scanning = false
    private var advertising = false

    fun startMesh() {
        if (adapter == null || !adapter.isEnabled) return
        active = true
        startGattServer()
        startAdvertising()
        startScanning()
        emitStatus()
    }

    fun stopMesh() {
        active = false
        try {
            scanner?.stopScan(scanCallback)
            advertiser?.stopAdvertising(advertiseCallback)
            gattServer?.close()
            connectedGatts.values.forEach { it.close() }
        } catch (_: Throwable) {
        }
        connectedGatts.clear()
        writeChars.clear()
        subscribedDevices.clear()
        scanning = false
        advertising = false
        emitStatus()
    }

    fun broadcastPacket(packetJson: String) {
        val payload = packetJson.toByteArray(StandardCharsets.UTF_8)
        rememberSeen(packetJson)
        val frames = buildFrames(payload)

        txExecutor.execute {
            for (frame in frames) {
                val char = gattCharacteristic
                if (char != null && gattServer != null) {
                    for (dev in subscribedDevices.values) {
                        try {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                                gattServer?.notifyCharacteristicChanged(dev, char, false, frame)
                            } else {
                                @Suppress("DEPRECATION")
                                char.value = frame
                                @Suppress("DEPRECATION")
                                gattServer?.notifyCharacteristicChanged(dev, char, false)
                            }
                        } catch (_: Throwable) {
                        }
                    }
                }

                for ((addr, gatt) in connectedGatts) {
                    val wc = writeChars[addr] ?: continue
                    try {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            gatt.writeCharacteristic(
                                wc,
                                frame,
                                BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE
                            )
                        } else {
                            @Suppress("DEPRECATION")
                            wc.writeType = BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE
                            @Suppress("DEPRECATION")
                            wc.value = frame
                            @Suppress("DEPRECATION")
                            gatt.writeCharacteristic(wc)
                        }
                    } catch (_: Throwable) {
                    }
                }

                try {
                    Thread.sleep(22)
                } catch (_: InterruptedException) {
                    break
                }
            }
        }
    }

    private fun startGattServer() {
        if (gattServer != null) return
        gattServer = bluetoothManager?.openGattServer(context, gattServerCallback)
        val service = BluetoothGattService(SERVICE_UUID, BluetoothGattService.SERVICE_TYPE_PRIMARY)
        val char = BluetoothGattCharacteristic(
            CHAR_UUID,
            BluetoothGattCharacteristic.PROPERTY_READ or
                BluetoothGattCharacteristic.PROPERTY_WRITE or
                BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE or
                BluetoothGattCharacteristic.PROPERTY_NOTIFY,
            BluetoothGattCharacteristic.PERMISSION_READ or BluetoothGattCharacteristic.PERMISSION_WRITE
        )
        val cccd = BluetoothGattDescriptor(
            CCCD_UUID,
            BluetoothGattDescriptor.PERMISSION_READ or BluetoothGattDescriptor.PERMISSION_WRITE
        )
        char.addDescriptor(cccd)
        service.addCharacteristic(char)
        gattCharacteristic = char
        gattServer?.addService(service)
    }

    private fun startAdvertising() {
        advertiser = adapter?.bluetoothLeAdvertiser ?: return
        val settings = AdvertiseSettings.Builder()
            .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_BALANCED)
            .setConnectable(true)
            .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_MEDIUM)
            .build()
        val data = AdvertiseData.Builder()
            .setIncludeDeviceName(false)
            .addServiceUuid(ParcelUuid(SERVICE_UUID))
            .build()
        advertiser?.startAdvertising(settings, data, advertiseCallback)
    }

    private fun startScanning() {
        scanner = adapter?.bluetoothLeScanner ?: return
        val filter = ScanFilter.Builder().setServiceUuid(ParcelUuid(SERVICE_UUID)).build()
        val settings = ScanSettings.Builder()
            .setScanMode(ScanSettings.SCAN_MODE_BALANCED)
            .build()
        scanner?.startScan(listOf(filter), settings, scanCallback)
        scanning = true
    }

    private val advertiseCallback = object : AdvertiseCallback() {
        override fun onStartSuccess(settingsInEffect: AdvertiseSettings?) {
            advertising = true
            emitStatus()
        }

        override fun onStartFailure(errorCode: Int) {
            advertising = false
            emitStatus()
        }
    }

    private val scanCallback = object : ScanCallback() {
        override fun onScanResult(callbackType: Int, result: ScanResult) {
            val device = result.device ?: return
            val addr = device.address
            peers[addr] = AndroidMeshPeer(
                id = addr,
                name = device.name ?: "meshchat node",
                rssi = result.rssi,
                connected = connectedGatts.containsKey(addr),
                lastSeen = System.currentTimeMillis()
            )
            emitPeers()
            if (!connectedGatts.containsKey(addr)) {
                device.connectGatt(context, false, gattClientCallback, BluetoothDevice.TRANSPORT_LE)
            }
        }
    }

    private val gattClientCallback = object : BluetoothGattCallback() {
        override fun onConnectionStateChange(gatt: BluetoothGatt, status: Int, newState: Int) {
            val addr = gatt.device.address
            if (newState == BluetoothProfile.STATE_CONNECTED) {
                connectedGatts[addr] = gatt
                peers[addr]?.let {
                    peers[addr] = it.copy(connected = true, lastSeen = System.currentTimeMillis())
                    emitPeers()
                }
                gatt.requestMtu(247)
                gatt.discoverServices()
            } else if (newState == BluetoothProfile.STATE_DISCONNECTED) {
                connectedGatts.remove(addr)
                writeChars.remove(addr)
                peers[addr]?.let {
                    peers[addr] = it.copy(connected = false, lastSeen = System.currentTimeMillis())
                    emitPeers()
                }
                gatt.close()
            }
        }

        override fun onServicesDiscovered(gatt: BluetoothGatt, status: Int) {
            val service = gatt.getService(SERVICE_UUID) ?: return
            val char = service.getCharacteristic(CHAR_UUID) ?: return
            writeChars[gatt.device.address] = char
            gatt.setCharacteristicNotification(char, true)
            val cccd = char.getDescriptor(CCCD_UUID)
            if (cccd != null) {
                cccd.value = BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE
                gatt.writeDescriptor(cccd)
            }
        }

        override fun onCharacteristicChanged(
            gatt: BluetoothGatt,
            characteristic: BluetoothGattCharacteristic,
            value: ByteArray
        ) {
            ingestFrame(value, gatt.device.address)
        }

        @Deprecated("Deprecated in API 33")
        override fun onCharacteristicChanged(
            gatt: BluetoothGatt,
            characteristic: BluetoothGattCharacteristic
        ) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
                @Suppress("DEPRECATION")
                ingestFrame(characteristic.value ?: return, gatt.device.address)
            }
        }
    }

    private val gattServerCallback = object : BluetoothGattServerCallback() {
        override fun onCharacteristicWriteRequest(
            device: BluetoothDevice,
            requestId: Int,
            characteristic: BluetoothGattCharacteristic,
            preparedWrite: Boolean,
            responseNeeded: Boolean,
            offset: Int,
            value: ByteArray
        ) {
            ingestFrame(value, device.address)
            if (responseNeeded) {
                gattServer?.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, 0, null)
            }
        }

        override fun onDescriptorWriteRequest(
            device: BluetoothDevice,
            requestId: Int,
            descriptor: BluetoothGattDescriptor,
            preparedWrite: Boolean,
            responseNeeded: Boolean,
            offset: Int,
            value: ByteArray
        ) {
            if (descriptor.uuid == CCCD_UUID) {
                if (value.contentEquals(BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE)) {
                    subscribedDevices[device.address] = device
                } else {
                    subscribedDevices.remove(device.address)
                }
            }
            if (responseNeeded) {
                gattServer?.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, 0, null)
            }
        }
    }

    private fun buildFrames(payload: ByteArray): List<ByteArray> {
        val chunkSize = 150
        val total = maxOf(1, ceil(payload.size.toDouble() / chunkSize).toInt())
        val tag = Random.nextInt(1, 65535)
        val tagHi = ((tag shr 8) and 0xFF).toByte()
        val tagLo = (tag and 0xFF).toByte()

        val frames = ArrayList<ByteArray>(total)
        for (idx in 0 until total) {
            val start = idx * chunkSize
            val end = minOf(payload.size, start + chunkSize)
            val slice = payload.copyOfRange(start, end)
            val header = byteArrayOf(0x4D, 0x43, tagHi, tagLo, idx.toByte(), total.toByte())
            frames.add(header + slice)
        }
        return frames
    }

    private fun pruneChunkBuffers(now: Long) {
        val it = chunkBuffers.entries.iterator()
        while (it.hasNext()) {
            val e = it.next()
            if (now - e.value.createdAt > 15_000L) {
                it.remove()
            }
        }
        while (chunkBuffers.size >= 32) {
            val oldest = chunkBuffers.entries.minByOrNull { it.value.createdAt }?.key ?: break
            chunkBuffers.remove(oldest)
        }
    }

    private fun ingestFrame(data: ByteArray, peerKey: String) {
        if (data.size < 6 || data.size > 512 || data[0] != 0x4D.toByte() || data[1] != 0x43.toByte()) return
        val tag = ((data[2].toInt() and 0xFF) shl 8) or (data[3].toInt() and 0xFF)
        val idx = data[4].toInt() and 0xFF
        val total = data[5].toInt() and 0xFF
        if (total <= 0 || total > 80 || idx >= total) return

        val now = System.currentTimeMillis()
        pruneChunkBuffers(now)

        val key = "$peerKey:$tag"
        val bucket = chunkBuffers.getOrPut(key) { ChunkBucket(total, now, ConcurrentHashMap()) }
        bucket.chunks[idx] = data.copyOfRange(6, data.size)

        if (bucket.chunks.size == total) {
            chunkBuffers.remove(key)
            val out = ArrayList<Byte>()
            for (i in 0 until total) {
                val part = bucket.chunks[i] ?: return
                for (b in part) out.add(b)
                if (out.size > 16384) return
            }
            val json = String(out.toByteArray(), StandardCharsets.UTF_8)
            if (rememberSeen(json)) {
                onPacketReceived?.invoke(json)
            }
        }
    }

    @Synchronized
    private fun rememberSeen(json: String): Boolean {
        val id = try {
            JSONObject(json).optString("id", "")
        } catch (_: Throwable) {
            ""
        }
        if (id.isEmpty()) return true
        if (seenIds.contains(id)) return false
        seenIds.addLast(id)
        while (seenIds.size > 256) seenIds.removeFirst()
        return true
    }

    private fun emitPeers() {
        val arr = JSONArray()
        for (p in peers.values) {
            val obj = JSONObject()
            obj.put("id", p.id)
            obj.put("name", p.name)
            obj.put("rssi", p.rssi)
            obj.put("connected", p.connected)
            obj.put("lastSeen", p.lastSeen)
            arr.put(obj)
        }
        onPeersUpdated?.invoke(arr.toString())
    }

    private fun emitStatus() {
        val obj = JSONObject()
        obj.put("active", active)
        obj.put("advertising", advertising)
        obj.put("scanning", scanning)
        onStatusChanged?.invoke(active, advertising, scanning)
    }
}
