import SwiftUI
import UIKit
import WebKit

@main
struct StudyAIApp: App {
    @StateObject private var webContainer = StudyAIWebContainer()

    var body: some Scene {
        WindowGroup {
            StudyAIHomeView(container: webContainer)
                .preferredColorScheme(.light)
        }
    }
}

@MainActor
final class StudyAIWebContainer: ObservableObject {
    let webView: WKWebView
    @Published var selectedPage = "home"

    init() {
        let contentController = WKUserContentController()
        let configuration = WKWebViewConfiguration()
        configuration.userContentController = contentController
        configuration.allowsInlineMediaPlayback = true

        let preferences = WKWebpagePreferences()
        preferences.allowsContentJavaScript = true
        configuration.defaultWebpagePreferences = preferences

        let view = WKWebView(frame: .zero, configuration: configuration)
        view.backgroundColor = UIColor(red: 0.96, green: 0.98, blue: 0.96, alpha: 1)
        view.isOpaque = false
        view.scrollView.backgroundColor = view.backgroundColor
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.scrollView.keyboardDismissMode = .interactive
        view.allowsBackForwardNavigationGestures = false

        let bridge = StudyAINativeBridge()
        contentController.add(bridge, name: "studyAINavigation")
        contentController.add(bridge, name: "studyAIPageChanged")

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
        let script = "window.studyAINavigateTo && window.studyAINavigateTo('\(page)');"
        webView.evaluateJavaScript(script, completionHandler: nil)
    }
}

final class StudyAINativeBridge: NSObject, WKScriptMessageHandler {
    weak var container: StudyAIWebContainer?

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "studyAIPageChanged", let page = message.body as? String else { return }
        let allowed = ["home", "list", "study", "weak", "ai"]
        guard allowed.contains(page) else { return }

        DispatchQueue.main.async {
            self.container?.selectedPage = page
        }
    }
}

struct StudyAIHomeView: UIViewControllerRepresentable {
    @ObservedObject var container: StudyAIWebContainer

    func makeUIViewController(context: Context) -> StudyAINativeTabController {
        StudyAINativeTabController(
            webView: container.webView,
            selectedPage: container.selectedPage
        ) { [weak container] page in
            container?.navigate(to: page)
        }
    }

    func updateUIViewController(_ controller: StudyAINativeTabController, context: Context) {
        controller.selectPage(container.selectedPage)
    }
}

/// A real UIKit tab controller. The tab bar is supplied and laid out by iOS;
/// there is no SwiftUI-drawn capsule, custom tab background, or web tab bar
/// in the native IPA.
final class StudyAINativeTabController: UITabBarController, UITabBarControllerDelegate {
    private let webView: WKWebView
    private let onSelect: (String) -> Void
    private let pageIDs = ["home", "list", "study", "weak", "ai"]
    private var webViewConstraints: [NSLayoutConstraint] = []

    init(webView: WKWebView, selectedPage: String, onSelect: @escaping (String) -> Void) {
        self.webView = webView
        self.onSelect = onSelect
        super.init(nibName: nil, bundle: nil)

        let titles = ["ホーム", "問題", "暗記", "苦手", "AIチャット"]
        let symbols = ["house.fill", "books.vertical.fill", "brain", "chart.bar.fill", "sparkles"]

        let pages = pageIDs.enumerated().map { index, pageID -> UIViewController in
            let controller = UIViewController()
            controller.view.backgroundColor = .systemBackground
            controller.tabBarItem = UITabBarItem(
                title: titles[index],
                image: UIImage(systemName: symbols[index]),
                selectedImage: UIImage(systemName: symbols[index])
            )
            controller.tabBarItem.tag = index
            return controller
        }

        setViewControllers(pages, animated: false)
        delegate = self
        selectPage(selectedPage)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    override func viewDidLoad() {
        super.viewDidLoad()

        view.backgroundColor = .systemBackground
        tabBar.isTranslucent = true
        tabBar.tintColor = .label
        tabBar.unselectedItemTintColor = .secondaryLabel

        // Keep the system UITabBar appearance. Do not replace it with a
        // custom SwiftUI/HTML bar or a manually drawn floating capsule.
        let appearance = UITabBarAppearance()
        appearance.configureWithDefaultBackground()
        tabBar.standardAppearance = appearance
        if #available(iOS 15.0, *) {
            tabBar.scrollEdgeAppearance = appearance
        }

        webView.translatesAutoresizingMaskIntoConstraints = false
        webView.backgroundColor = .systemBackground
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        view.addSubview(webView)
        view.bringSubviewToFront(tabBar)

        webViewConstraints = [
            webView.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            webView.bottomAnchor.constraint(equalTo: tabBar.topAnchor)
        ]
        NSLayoutConstraint.activate(webViewConstraints)
    }

    func selectPage(_ page: String) {
        guard let index = pageIDs.firstIndex(of: page),
              let controllers = viewControllers,
              index < controllers.count else { return }
        if selectedIndex != index {
            selectedIndex = index
        }
    }

    func tabBarController(_ tabBarController: UITabBarController, didSelect viewController: UIViewController) {
        let index = selectedIndex
        guard pageIDs.indices.contains(index) else { return }
        onSelect(pageIDs[index])
    }
}
