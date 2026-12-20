import SwiftUI
import WebKit

@main
struct DrivingGameApp: App {
    var body: some Scene {
        WindowGroup {
            GameScreen()
                .statusBarHidden(true)
                .persistentSystemOverlays(.hidden)
        }
    }
}

struct GameScreen: View {
    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            GameWebView()
        }
        .preferredColorScheme(.dark)
    }
}

struct GameWebView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> GameViewController {
        GameViewController()
    }

    func updateUIViewController(_ controller: GameViewController, context: Context) {}
}

final class GameViewController: UIViewController, WKNavigationDelegate {
    private let gameURL = URL(string: "https://ardliath.github.io/kidsgame/")!

    private lazy var webView: WKWebView = {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.defaultWebpagePreferences.preferredContentMode = .mobile

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = self
        webView.translatesAutoresizingMaskIntoConstraints = false
        webView.isOpaque = false
        webView.backgroundColor = .black
        webView.scrollView.backgroundColor = .black
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        return webView
    }()

    private let spinner = UIActivityIndicatorView(style: .large)
    private let message = UILabel()
    private let retryButton = UIButton(type: .system)

    private lazy var loadingPanel: UIStackView = {
        message.textAlignment = .center
        message.numberOfLines = 0
        message.textColor = .white
        message.font = .preferredFont(forTextStyle: .headline)

        var configuration = UIButton.Configuration.filled()
        configuration.title = "Try again"
        configuration.baseBackgroundColor = .systemBlue
        retryButton.configuration = configuration
        retryButton.addTarget(self, action: #selector(loadGame), for: .touchUpInside)

        let panel = UIStackView(arrangedSubviews: [spinner, message, retryButton])
        panel.axis = .vertical
        panel.alignment = .center
        panel.spacing = 16
        panel.translatesAutoresizingMaskIntoConstraints = false
        return panel
    }()

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        view.addSubview(webView)
        view.addSubview(loadingPanel)

        NSLayoutConstraint.activate([
            webView.topAnchor.constraint(equalTo: view.topAnchor),
            webView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            loadingPanel.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            loadingPanel.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            loadingPanel.leadingAnchor.constraint(greaterThanOrEqualTo: view.leadingAnchor, constant: 24),
            loadingPanel.trailingAnchor.constraint(lessThanOrEqualTo: view.trailingAnchor, constant: -24)
        ])

        loadGame()
    }

    @objc private func loadGame() {
        webView.isHidden = true
        loadingPanel.isHidden = false
        retryButton.isHidden = true
        message.text = "Loading Driving Game…"
        spinner.startAnimating()
        webView.load(URLRequest(url: gameURL, cachePolicy: .reloadRevalidatingCacheData))
    }

    private func showLoadError() {
        webView.isHidden = true
        loadingPanel.isHidden = false
        spinner.stopAnimating()
        message.text = "Couldn’t load the game. Check your internet connection and try again."
        retryButton.isHidden = false
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard navigationAction.targetFrame?.isMainFrame == true,
              let url = navigationAction.request.url,
              url.scheme == gameURL.scheme,
              url.host == gameURL.host,
              url.path == "/kidsgame" || url.path.hasPrefix("/kidsgame/") else {
            decisionHandler(.cancel)
            return
        }

        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        if navigationResponse.isForMainFrame,
           let response = navigationResponse.response as? HTTPURLResponse,
           !(200..<400).contains(response.statusCode) {
            decisionHandler(.cancel)
            showLoadError()
            return
        }

        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        spinner.stopAnimating()
        loadingPanel.isHidden = true
        webView.isHidden = false
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        handleNavigationError(error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        handleNavigationError(error)
    }

    private func handleNavigationError(_ error: Error) {
        let error = error as NSError
        if error.domain != NSURLErrorDomain || error.code != NSURLErrorCancelled {
            showLoadError()
        }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        loadGame()
    }
}
