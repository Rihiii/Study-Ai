import SwiftUI
import UIKit
import WebKit

@main
struct StudyAIApp: App {
    @StateObject private var webContainer = StudyAIWebContainer()

    var body: some Scene {
        WindowGroup {
            StudyAINativeRoot(container: webContainer)
                .ignoresSafeArea()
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

        // The WKWebView covers the complete physical screen. The page content itself
        // respects the top safe area, while its background continues behind the system
        // status bar, home indicator and native tab bar.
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
                height: 100% !important;
                min-height: 100% !important;
                margin: 0 !important;
                padding: 0 !important;
                overflow: hidden !important;
              }
              #root .app {
                width: 100% !important;
                max-width: none !important;
                height: 100% !important;
                min-height: 0 !important;
                max-height: 100% !important;
                margin: 0 !important;
                padding-top: env(safe-area-inset-top) !important;
                padding-bottom: calc(76px + env(safe-area-inset-bottom)) !important;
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
                height: 100% !important;
                min-height: 0 !important;
                max-height: 100% !important;
                padding-top: env(safe-area-inset-top) !important;
                padding-bottom: calc(76px + env(safe-area-inset-bottom)) !important;
              }
              #root .app.chat-ai-portal > .page-transition,
              #root .app.chat-ai-portal .chat-page {
                width: 100% !important;
                height: 100% !important;
                min-height: 0 !important;
                max-height: 100% !important;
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
              }
              #root .app.chat-ai-portal .chat-input-area {
                position: relative !important;
                inset: auto !important;
                bottom: auto !important;
                flex: 0 0 auto !important;
                margin: 0 0 calc(76px + env(safe-area-inset-bottom)) !important;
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
        let allowed = ["home", "list", "study", "weak", "ai"]
        guard allowed.contains(page) else { return }
        selectedPage = page
        webView.evaluateJavaScript("window.studyAINavigateTo && window.studyAINavigateTo('\\(page)');", completionHandler: nil)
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
            let allowed = ["home", "list", "study", "weak", "ai"]
            guard allowed.contains(page) else { return }
            DispatchQueue.main.async { container.selectedPage = page }
        } else if message.name == "studyAIThemeChanged", let theme = message.body as? [String: Any] {
            let dark = theme["dark"] as? Bool ?? false
            let host = theme["host"] as? Bool ?? false
            DispatchQueue.main.async { container.updateTheme(dark: dark, host: host) }
        }
    }
}

// A real UIKit UITabBar is used instead of a SwiftUI HStack or a CSS imitation.
// UIKit/iOS owns its rendering, selection behavior, accessibility and platform styling.
struct StudyAINativeRoot: UIViewControllerRepresentable {
    @ObservedObject var container: StudyAIWebContainer

    func makeUIViewController(context: Context) -> StudyAINativeViewController {
        let controller = StudyAINativeViewController(container: container)
        return controller
    }

    func updateUIViewController(_ controller: StudyAINativeViewController, context: Context) {
        controller.updateSelection(container.selectedPage)
        controller.updateTint(container.accentUIColor)
    }
}

final class StudyAINativeViewController: UIViewController, UITabBarDelegate {
    private let container: StudyAIWebContainer
    private let tabBar = UITabBar()
    private let bottomBackdrop = UIVisualEffectView(effect: UIBlurEffect(style: .systemChromeMaterial))
    private var tabBarBottomConstraint: NSLayoutConstraint!
    private var tabBarHeightConstraint: NSLayoutConstraint!
    private var keyboardObservers: [NSObjectProtocol] = []

    private let pages: [(id: String, title: String, symbol: String)] = [
        ("home", "ホーム", "house.fill"),
        ("list", "問題", "books.vertical.fill"),
        ("study", "暗記", "brain"),
        ("weak", "苦手", "chart.bar.fill"),
        ("ai", "AIチャット", "sparkles")
    ]

    init(container: StudyAIWebContainer) {
        self.container = container
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = container.isDarkMode ? .black : .systemBackground
        configureWebView()
        configureNativeTabBar()
        observeKeyboard()
        updateSelection(container.selectedPage)
        updateTint(container.accentUIColor)
    }

    private func configureWebView() {
        let webView = container.webView
        webView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(webView)
        NSLayoutConstraint.activate([
            webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            webView.topAnchor.constraint(equalTo: view.topAnchor),
            webView.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        ])
    }

    private func configureNativeTabBar() {
        tabBar.translatesAutoresizingMaskIntoConstraints = false
        tabBar.delegate = self
        tabBar.isTranslucent = true
        tabBar.backgroundColor = .clear

        let appearance = UITabBarAppearance()
        appearance.configureWithDefaultBackground()
        appearance.backgroundEffect = UIBlurEffect(style: .systemChromeMaterial)
        appearance.backgroundColor = .clear
        tabBar.standardAppearance = appearance
        if #available(iOS 15.0, *) {
            tabBar.scrollEdgeAppearance = appearance
        }

        tabBar.items = pages.map { page in
            let item = UITabBarItem(title: page.title, image: UIImage(systemName: page.symbol), tag: pages.firstIndex(where: { $0.id == page.id }) ?? 0)
            item.selectedImage = UIImage(systemName: page.symbol)
            return item
        }

        bottomBackdrop.translatesAutoresizingMaskIntoConstraints = false
        bottomBackdrop.isUserInteractionEnabled = false
        view.addSubview(bottomBackdrop)
        view.addSubview(tabBar)

        tabBarBottomConstraint = tabBar.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor)
        tabBarHeightConstraint = tabBar.heightAnchor.constraint(equalToConstant: 52)
        NSLayoutConstraint.activate([
            tabBar.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            tabBar.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            tabBarBottomConstraint,
            tabBarHeightConstraint,
            bottomBackdrop.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            bottomBackdrop.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            bottomBackdrop.topAnchor.constraint(equalTo: tabBar.bottomAnchor),
            bottomBackdrop.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        ])
        view.bringSubviewToFront(tabBar)
    }

    func updateSelection(_ page: String) {
        guard let index = pages.firstIndex(where: { $0.id == page }) else { return }
        if isViewLoaded { tabBar.selectedItem = tabBar.items?[index] }
    }

    func updateTint(_ color: UIColor) {
        guard isViewLoaded else { return }
        tabBar.tintColor = color
        tabBar.unselectedItemTintColor = .secondaryLabel
        view.backgroundColor = container.isDarkMode ? .black : .systemBackground
    }

    func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
        guard pages.indices.contains(item.tag) else { return }
        container.navigate(to: pages[item.tag].id)
    }

    private func observeKeyboard() {
        let center = NotificationCenter.default
        keyboardObservers.append(center.addObserver(forName: UIResponder.keyboardWillShowNotification, object: nil, queue: .main) { [weak self] _ in
            self?.setTabBarHidden(true, animated: true)
        })
        keyboardObservers.append(center.addObserver(forName: UIResponder.keyboardWillHideNotification, object: nil, queue: .main) { [weak self] _ in
            self?.setTabBarHidden(false, animated: true)
        })
    }

    private func setTabBarHidden(_ hidden: Bool, animated: Bool) {
        let changes = {
            self.tabBar.alpha = hidden ? 0 : 1
            self.tabBar.isUserInteractionEnabled = !hidden
            self.bottomBackdrop.alpha = hidden ? 0 : 1
        }
        if animated {
            UIView.animate(withDuration: 0.2, animations: changes)
        } else {
            changes()
        }
    }

    deinit {
        keyboardObservers.forEach(NotificationCenter.default.removeObserver)
    }
}
