import UIKit
import WebKit

final class ViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {
    private var webView: WKWebView!
    private let bleManager = BleMeshManager()

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.043, green: 0.059, blue: 0.078, alpha: 1.0)

        let userContent = WKUserContentController()
        userContent.add(self, name: "meshBle")

        let config = WKWebViewConfiguration()
        config.userContentController = userContent
        config.allowsInlineMediaPlayback = true

        webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.translatesAutoresizingMaskIntoConstraints = false

        view.addSubview(webView)
        NSLayoutConstraint.activate([
            webView.topAnchor.constraint(equalTo: view.topAnchor),
            webView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
        ])

        setupBleCallbacks()
        loadApp()
    }

    private func loadApp() {
        // Prefer bundled offline HTML inside app bundle so it launches with zero internet
        if let localHtml = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web") {
            webView.loadFileURL(localHtml, allowingReadAccessTo: localHtml.deletingLastPathComponent())
            return
        }
        if let url = URL(string: "https://meshchat.qx420.workers.dev") {
            webView.load(URLRequest(url: url))
        }
    }

    private func setupBleCallbacks() {
        bleManager.onPacketReceived = { [weak self] packetJson in
            self?.callJsHandler(fn: "__onNativeBlePacket", jsonPayload: packetJson)
        }

        bleManager.onPeersUpdated = { [weak self] peers in
            guard let data = try? JSONEncoder().encode(peers),
                  let str = String(data: data, encoding: .utf8) else { return }
            self?.callJsHandler(fn: "__onNativeBlePeers", jsonPayload: str)
        }

        bleManager.onStatusChanged = { [weak self] active, adv, scan in
            let dict: [String: Bool] = ["active": active, "advertising": adv, "scanning": scan]
            guard let data = try? JSONSerialization.data(withJSONObject: dict),
                  let str = String(data: data, encoding: .utf8) else { return }
            self?.callJsHandler(fn: "__onNativeBleStatus", jsonPayload: str)
        }
    }

    private func callJsHandler(fn: String, jsonPayload: String) {
        guard let encoded = try? JSONSerialization.data(withJSONObject: [jsonPayload]),
              let arrLiteral = String(data: encoded, encoding: .utf8),
              arrLiteral.count >= 2 else { return }
        // Extract strict JSON string literal from ["..."] and escape Unicode line separators
        let jsonStringLiteral = String(arrLiteral.dropFirst().dropLast())
            .replacingOccurrences(of: "\u{2028}", with: "\\u2028")
            .replacingOccurrences(of: "\u{2029}", with: "\\u2029")
        let js = "if (typeof window.\(fn) === 'function') { window.\(fn)(\(jsonStringLiteral)); }"
        DispatchQueue.main.async { [weak self] in
            self?.webView.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "meshBle",
              let body = message.body as? [String: Any],
              let action = body["action"] as? String else { return }

        switch action {
        case "start":
            bleManager.startMesh()
        case "stop":
            bleManager.stopMesh()
        case "broadcast":
            if let packet = body["packet"] as? String {
                bleManager.broadcastPacket(packet)
            }
        default:
            break
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        bleManager.startMesh()
    }

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }
        if url.isFileURL ||
            (url.scheme == "https" &&
                (url.host == "meshchat.qx420.workers.dev" || url.host == "ifield-chat.qx420.workers.dev")) {
            decisionHandler(.allow)
            return
        }
        decisionHandler(.cancel)
    }
}
