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
                .ignoresSafeArea()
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

    private lazy var loadingArtwork: UIImageView = {
        let imageView = UIImageView(image: UIImage(named: "LoadingArtwork"))
        imageView.contentMode = .scaleAspectFill
        imageView.clipsToBounds = true
        imageView.translatesAutoresizingMaskIntoConstraints = false
        imageView.isAccessibilityElement = false
        return imageView
    }()

    private lazy var loadingTitle: UILabel = {
        let label = UILabel()
        label.text = "Home Town"
        label.font = UIFont(name: "Georgia-Bold", size: 48) ?? .systemFont(ofSize: 48, weight: .heavy)
        label.textColor = UIColor(red: 1, green: 0.94, blue: 0.82, alpha: 1)
        label.textAlignment = .center
        label.shadowColor = UIColor.black.withAlphaComponent(0.85)
        label.shadowOffset = CGSize(width: 0, height: 3)
        label.adjustsFontSizeToFitWidth = true
        label.minimumScaleFactor = 0.65
        label.translatesAutoresizingMaskIntoConstraints = false
        return label
    }()

    private lazy var loadingPanel: UIStackView = {
        message.textAlignment = .center
        message.numberOfLines = 0
        message.textColor = .white
        message.font = .preferredFont(forTextStyle: .headline)
        spinner.color = UIColor(red: 1, green: 0.76, blue: 0.39, alpha: 1)

        var configuration = UIButton.Configuration.filled()
        configuration.title = "Try again"
        configuration.baseBackgroundColor = .systemBlue
        retryButton.configuration = configuration
        retryButton.addTarget(self, action: #selector(loadGame), for: .touchUpInside)

        let panel = UIStackView(arrangedSubviews: [spinner, message, retryButton])
        panel.axis = .vertical
        panel.alignment = .center
        panel.spacing = 8
        panel.isLayoutMarginsRelativeArrangement = true
        panel.layoutMargins = UIEdgeInsets(top: 10, left: 22, bottom: 12, right: 22)
        panel.backgroundColor = UIColor(red: 0.15, green: 0.13, blue: 0.20, alpha: 0.88)
        panel.layer.cornerRadius = 18
        panel.translatesAutoresizingMaskIntoConstraints = false
        return panel
    }()

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        view.addSubview(webView)
        view.addSubview(loadingArtwork)
        view.addSubview(loadingTitle)
        view.addSubview(loadingPanel)

        NSLayoutConstraint.activate([
            webView.topAnchor.constraint(equalTo: view.topAnchor),
            webView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            loadingArtwork.topAnchor.constraint(equalTo: view.topAnchor),
            loadingArtwork.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            loadingArtwork.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            loadingArtwork.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            loadingTitle.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 12),
            loadingTitle.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            loadingTitle.leadingAnchor.constraint(greaterThanOrEqualTo: view.safeAreaLayoutGuide.leadingAnchor, constant: 24),
            loadingTitle.trailingAnchor.constraint(lessThanOrEqualTo: view.safeAreaLayoutGuide.trailingAnchor, constant: -24),
            loadingPanel.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            loadingPanel.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -14),
            loadingPanel.leadingAnchor.constraint(greaterThanOrEqualTo: view.safeAreaLayoutGuide.leadingAnchor, constant: 24),
            loadingPanel.trailingAnchor.constraint(lessThanOrEqualTo: view.safeAreaLayoutGuide.trailingAnchor, constant: -24)
        ])

        loadGame()
    }

    @objc private func loadGame() {
        webView.isHidden = true
        loadingArtwork.isHidden = false
        loadingTitle.isHidden = false
        loadingPanel.isHidden = false
        retryButton.isHidden = true
        message.text = "Loading…"
        spinner.startAnimating()
        webView.load(URLRequest(url: gameURL, cachePolicy: .reloadRevalidatingCacheData))
    }

    private func showLoadError() {
        webView.isHidden = true
        loadingArtwork.isHidden = false
        loadingTitle.isHidden = false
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
        loadingArtwork.isHidden = true
        loadingTitle.isHidden = true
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
