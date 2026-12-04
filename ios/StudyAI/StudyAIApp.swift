import SwiftUI
import UIKit
import WebKit

@main
struct StudyAIApp: App {
    @StateObject private var webContainer = StudyAIWebContainer()

    var body: some Scene {
        WindowGroup {
            StudyAINativeRoot(container: webContainer)
                .ignoresSafeArea(edges: .top)
                .preferredColorScheme(webContainer.isDarkMode ? .dark : .light)
        }
    }
}

@MainActor
final class StudyAIWebContainer: ObservableObject {
    let webView: WKWebView
    @Published var selectedPage = "home"
    @Published var isDarkMode = false
    @Published var isHostAccount = false

    private let pages = ["home", "list", "study", "weak", "ai"]

    init() {
        let contentController = WKUserContentController()
        let configuration = WKWebViewConfiguration()
        configuration.userContentController = contentController
        configuration.allowsInlineMediaPlayback = true
        configuration.defaultWebpagePreferences.allowsContentJavaScript = true

        let themeObserver = """
        (() => {
          let lastValue = '';
          const notifyTheme = () => {
            const app = document.querySelector('#root .app');
            if (!app) return;
            const value = JSON.stringify({
              dark: app.classList.contains('study-dark-mode'),
              host: app.classList.contains('host-mode')
            });
            if (value === lastValue) return;
            lastValue = value;
            window.webkit?.messageHandlers?.studyAIThemeChanged?.postMessage(JSON.parse(value));
          };
          const start = () => {
            const root = document.documentElement;
            if (!root || root.dataset.studyAIThemeObserver === '1') return;
            root.dataset.studyAIThemeObserver = '1';
            new MutationObserver(notifyTheme).observe(root, {
              subtree: true, childList: true, attributes: true, attributeFilter: ['class']
            });
            notifyTheme();
          };
          if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', start, { once: true });
          } else {
            start();
          }
        })();
        """

        // Native UIKit owns the tab bar. The web layer only hides its own PWA tab bar.
        // Keep the document vertically scrollable; never lock html/body/#root to a fixed
        // height or overflow:hidden. Chat keeps its own message-list scrolling.
        let nativeLayout = """
        (() => {
          const install = () => {
            if (!document.head) return;
            let viewport = document.querySelector('meta[name="viewport"]');
            if (!viewport) {
              viewport = document.createElement('meta');
              viewport.name = 'viewport';
              document.head.appendChild(viewport);
            }
            viewport.content = 'width=device-width, initial-scale=1, viewport-fit=cover';

            if (document.getElementById('studyai-native-layout')) return;
            const style = document.createElement('style');
            style.id = 'studyai-native-layout';
            style.textContent = `
              html, body, #root {
                width: 100% !important;
                min-height: 100% !important;
                height: auto !important;
                margin: 0 !important;
                overflow-x: hidden !important;
                overflow-y: auto !important;
                -webkit-overflow-scrolling: touch !important;
              }
              body { min-height: 100vh !important; min-height: 100dvh !important; }
              #root { min-height: 100vh !important; min-height: 100dvh !important; }
              #root .app {
                width: 100% !important;
                max-width: none !important;
                height: auto !important;
                min-height: 100vh !important;
                min-height: 100dvh !important;
                max-height: none !important;
                margin: 0 !important;
                padding-top: env(safe-area-inset-top) !important;
                padding-bottom: 24px !important;
                box-sizing: border-box !important;
              }
              #root .bottom-nav,
              #root .bottom-nav-container,
              #root .bottom-navigation {
                display: none !important;
                visibility: hidden !important;
                pointer-events: none !important;
              }
              #root .app.chat-ai-portal {
                --studyai-chat-dock-space: 0px !important;
                --studyai-chat-input-bottom-padding: 8px !important;
                position: relative !important;
                inset: auto !important;
                height: 100vh !important;
                height: 100dvh !important;
                min-height: 0 !important;
                max-height: 100vh !important;
                max-height: 100dvh !important;
                padding-top: env(safe-area-inset-top) !important;
                padding-bottom: 0 !important;
              }
              #root .app.chat-ai-portal > .page-transition,
              #root .app.chat-ai-portal .chat-page {
                width: 100% !important;
                height: calc(100vh - env(safe-area-inset-top)) !important;
                height: calc(100dvh - env(safe-area-inset-top)) !important;
                min-height: 0 !important;
                max-height: none !important;
                margin: 0 !important;
                padding: 0 !important;
                overflow: hidden !important;
                display: flex !important;
                flex-direction: column !important;
              }
              #root .app.chat-ai-portal .chat-header {
                flex: 0 0 auto !important;
                margin-top: 0 !important;
                padding-top: 0 !important;
              }
              #root .app.chat-ai-portal .chat-messages {
                flex: 1 1 0 !important;
                min-height: 0 !important;
                max-height: none !important;
                overflow-x: hidden !important;
                overflow-y: auto !important;
                -webkit-overflow-scrolling: touch !important;
                touch-action: pan-y !important;
              }
              #root .app.chat-ai-portal .chat-input-area {
                position: relative !important;
                inset: auto !important;
                bottom: auto !important;
                flex: 0 0 auto !important;
                margin: 0 !important;
                padding-bottom: 8px !important;
                transform: none !important;
              }
            `;
            document.head.appendChild(style);
          };
          install();
          new MutationObserver(install).observe(document.documentElement, { childList: true, subtree: true });
        })();
        """
        contentController.addUserScript(WKUserScript(source: themeObserver, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        contentController.addUserScript(WKUserScript(source: nativeLayout, injectionTime: .atDocumentStart, forMainFrameOnly: true))

        let view = WKWebView(frame: .zero, configuration: configuration)
        view.backgroundColor = .systemBackground
        view.isOpaque = false
        view.scrollView.backgroundColor = .systemBackground
        view.scrollView.isScrollEnabled = true
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.scrollView.keyboardDismissMode = .interactive
        view.allowsBackForwardNavigationGestures = false

        let bridge = StudyAINativeBridge()
        contentController.add(bridge, name: "studyAINavigation")
        contentController.add(bridge, name: "studyAIPageChanged")
        contentController.add(bridge, name: "studyAIThemeChanged")

        webView = view
        bridge.container = self

        if let url = URL(string: "https://study-ai-eeq.pages.dev/") {
            view.load(URLRequest(url: url, cachePolicy: .useProtocolCachePolicy, timeoutInterval: 30))
        }
    }

    func navigate(to page: String) {
        guard pages.contains(page) else { return }
        selectedPage = page
        webView.evaluateJavaScript("window.studyAINavigateTo && window.studyAINavigateTo('\(page)');", completionHandler: nil)
    }

    func updateTheme(dark: Bool, host: Bool) {
        isDarkMode = dark
        isHostAccount = host
        webView.backgroundColor = dark ? .black : .systemBackground
        webView.scrollView.backgroundColor = webView.backgroundColor
    }

    var accentUIColor: UIColor {
        isHostAccount
            ? UIColor(red: 0.67, green: 0.43, blue: 0.98, alpha: 1)
            : UIColor(red: 0.12, green: 0.62, blue: 0.40, alpha: 1)
    }
}

final class StudyAINativeBridge: NSObject, WKScriptMessageHandler {
    weak var container: StudyAIWebContainer?

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let container else { return }
        if message.name == "studyAIPageChanged", let page = message.body as? String {
            DispatchQueue.main.async { container.navigate(to: page) }
        } else if message.name == "studyAIThemeChanged", let theme = message.body as? [String: Any] {
            let dark = theme["dark"] as? Bool ?? false
            let host = theme["host"] as? Bool ?? false
            DispatchQueue.main.async { container.updateTheme(dark: dark, host: host) }
        }
    }
}

// The actual system UITabBarController supplies the native tab bar and its layout.
// No HTML/CSS tab bar, hand-drawn blur bar, or manually positioned tab-bar clone.
struct StudyAINativeRoot: UIViewControllerRepresentable {
    @ObservedObject var container: StudyAIWebContainer

    func makeUIViewController(context: Context) -> StudyAINativeTabController {
        StudyAINativeTabController(container: container)
    }

    func updateUIViewController(_ controller: StudyAINativeTabController, context: Context) {
        controller.updateSelection(container.selectedPage)
        controller.updateTint(container.accentUIColor)
    }
}

final class StudyAINativeTabController: UITabBarController, UITabBarControllerDelegate {
    private let container: StudyAIWebContainer
    private let pages: [(id: String, title: String, symbol: String)] = [
        ("home", "ホーム", "house.fill"),
        ("list", "問題", "books.vertical.fill"),
        ("study", "暗記", "brain"),
        ("weak", "苦手", "chart.bar.fill"),
        ("ai", "AIチャット", "sparkles")
    ]
    private var keyboardObservers: [NSObjectProtocol] = []

    init(container: StudyAIWebContainer) {
        self.container = container
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

    override func viewDidLoad() {
        super.viewDidLoad()
        delegate = self
        view.backgroundColor = container.isDarkMode ? .black : .systemBackground

        let tabControllers = pages.map { page -> UIViewController in
            let child = UIViewController()
            child.view.backgroundColor = .clear
            child.tabBarItem = UITabBarItem(
                title: page.title,
                image: UIImage(systemName: page.symbol),
                selectedImage: UIImage(systemName: page.symbol)
            )
            return child
        }
        setViewControllers(tabControllers, animated: false)

        // Keep one WKWebView alive, but place it inside the selected tab's managed
        // content view. UITabBarController then owns the complete native layout,
        // including the iOS 26 floating tab bar and its safe-area/material behavior.
        attachWebView(to: selectedViewController?.view)

        // Leave UITabBarAppearance untouched: UIKit/iOS draws the genuine system bar.
        tabBar.isTranslucent = true
        tabBar.tintColor = container.accentUIColor
        tabBar.unselectedItemTintColor = .secondaryLabel
        updateSelection(container.selectedPage)
        observeKeyboard()
    }

    func updateSelection(_ page: String) {
        guard let index = pages.firstIndex(where: { $0.id == page }) else { return }
        if isViewLoaded, selectedIndex != index {
            selectedIndex = index
        }
    }

    func updateTint(_ color: UIColor) {
        guard isViewLoaded else { return }
        tabBar.tintColor = color
        tabBar.unselectedItemTintColor = .secondaryLabel
        view.backgroundColor = container.isDarkMode ? .black : .systemBackground
    }

    func tabBarController(_ tabBarController: UITabBarController, didSelect viewController: UIViewController) {
        let index = selectedIndex
        guard pages.indices.contains(index) else { return }
        attachWebView(to: viewController.view)
        container.navigate(to: pages[index].id)
    }

    private func attachWebView(to hostView: UIView?) {
        guard let hostView else { return }
        let webView = container.webView
        guard webView.superview !== hostView else { return }
        webView.removeFromSuperview()
        webView.translatesAutoresizingMaskIntoConstraints = false
        hostView.addSubview(webView)
        NSLayoutConstraint.activate([
            webView.leadingAnchor.constraint(equalTo: hostView.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: hostView.trailingAnchor),
            webView.topAnchor.constraint(equalTo: hostView.topAnchor),
            webView.bottomAnchor.constraint(equalTo: hostView.bottomAnchor)
        ])
    }

    private func observeKeyboard() {
        let center = NotificationCenter.default
        keyboardObservers.append(center.addObserver(forName: UIResponder.keyboardWillShowNotification, object: nil, queue: .main) { [weak self] _ in
            self?.tabBar.isHidden = true
        })
        keyboardObservers.append(center.addObserver(forName: UIResponder.keyboardWillHideNotification, object: nil, queue: .main) { [weak self] _ in
            self?.tabBar.isHidden = false
        })
    }

    deinit {
        keyboardObservers.forEach(NotificationCenter.default.removeObserver)
    }
}
