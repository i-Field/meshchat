package com.ifield.meshchat

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject

class MainActivity : ComponentActivity() {
    private lateinit var webView: WebView
    private lateinit var bleManager: BleMeshManager

    private val permLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { granted ->
        if (granted.values.all { it }) {
            bleManager.startMesh()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        bleManager = BleMeshManager(this)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this)
        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.databaseEnabled = true
        webView.settings.allowFileAccess = false
        webView.settings.allowContentAccess = false
        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    val allowed = request.resources.filter {
                        it == PermissionRequest.RESOURCE_AUDIO_CAPTURE ||
                            it == PermissionRequest.RESOURCE_VIDEO_CAPTURE
                    }.toTypedArray()
                    if (allowed.isNotEmpty()) {
                        request.grant(allowed)
                    } else {
                        request.deny()
                    }
                }
            }
        }
        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                return assetLoader.shouldInterceptRequest(request.url)
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val host = request.url.host ?: return true
                return request.url.scheme != "https" ||
                    (host != "appassets.androidplatform.net" &&
                        host != "meshchat.qx420.workers.dev" &&
                        host != "ifield-chat.qx420.workers.dev")
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                ensurePermissionsAndStart()
            }
        }

        webView.addJavascriptInterface(JsBridge(), "AndroidMeshBle")
        setContentView(webView)

        bleManager.onPacketReceived = { json ->
            callJs("__onNativeBlePacket", json)
        }
        bleManager.onPeersUpdated = { peersJson ->
            callJs("__onNativeBlePeers", peersJson)
        }
        bleManager.onStatusChanged = { active, adv, scan ->
            val obj = JSONObject()
            obj.put("active", active)
            obj.put("advertising", adv)
            obj.put("scanning", scan)
            callJs("__onNativeBleStatus", obj.toString())
        }

        val hasLocalAsset = try {
            assets.list("web")?.contains("index.html") == true
        } catch (_: Throwable) {
            false
        }
        if (hasLocalAsset) {
            webView.loadUrl("https://appassets.androidplatform.net/assets/web/index.html")
        } else {
            webView.loadUrl("https://meshchat.qx420.workers.dev")
        }
    }

    private fun ensurePermissionsAndStart() {
        val required = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            arrayOf(
                Manifest.permission.BLUETOOTH_SCAN,
                Manifest.permission.BLUETOOTH_ADVERTISE,
                Manifest.permission.BLUETOOTH_CONNECT
            )
        } else {
            arrayOf(Manifest.permission.ACCESS_FINE_LOCATION)
        }

        val missing = required.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isEmpty()) {
            bleManager.startMesh()
        } else {
            permLauncher.launch(missing.toTypedArray())
        }
    }

    private fun callJs(fn: String, payload: String) {
        val quoted = JSONObject.quote(payload)
            .replace("\u2028", "\\u2028")
            .replace("\u2029", "\\u2029")
        runOnUiThread {
            webView.evaluateJavascript(
                "if (typeof window.$fn === 'function') { window.$fn($quoted); }",
                null
            )
        }
    }

    inner class JsBridge {
        @JavascriptInterface
        fun startMesh() {
            runOnUiThread { ensurePermissionsAndStart() }
        }

        @JavascriptInterface
        fun stopMesh() {
            runOnUiThread { bleManager.stopMesh() }
        }

        @JavascriptInterface
        fun sendPacket(packetJson: String) {
            bleManager.broadcastPacket(packetJson)
        }
    }

    override fun onDestroy() {
        bleManager.stopMesh()
        super.onDestroy()
    }
}
