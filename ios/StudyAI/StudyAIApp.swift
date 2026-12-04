import SwiftUI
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
        bridge.container = self
        contentController.add(bridge, name: "studyAINavigation")
        contentController.add(bridge, name: "studyAIPageChanged")

        webView = view
        if let url = URL(string: "https://study-ai-eeq.pages.dev/") {
            view.load(URLRequest(url: url, cachePolicy: .useProtocolCachePolicy, timeoutInterval: 30))
        }
    }

    func navigate(to page: String) {
        let allowed = ["home", "list", "study", "weak", "ai"]
        guard allowed.contains(page) else { return }
        selectedPage = page
        let script = "window.studyAINavigateTo && window.studyAINavigateTo('(page)');"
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

struct StudyAIHomeView: View {
    @ObservedObject var container: StudyAIWebContainer

    var body: some View {
        StudyAIWebView(webView: container.webView)
            .background(Color(uiColor: .systemBackground))
            .safeAreaInset(edge: .bottom, spacing: 0) {
                NativeStudyTabBar(selectedPage: container.selectedPage) { page in
                    container.navigate(to: page)
                }
            }
            .background(Color.clear)
            .ignoresSafeArea(.keyboard, edges: [])
    }
}

struct StudyAIWebView: UIViewRepresentable {
    let webView: WKWebView

    func makeUIView(context: Context) -> WKWebView {
        webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

struct NativeStudyTabBar: View {
    let selectedPage: String
    let onSelect: (String) -> Void

    private let tabs: [(id: String, title: String, symbol: String)] = [
        ("home", "ホーム", "house.fill"),
        ("list", "問題", "books.vertical.fill"),
        ("study", "暗記", "brain"),
        ("weak", "苦手", "chart.bar.fill"),
        ("ai", "AIチャット", "sparkles")
    ]

    var body: some View {
        HStack(spacing: 4) {
            ForEach(tabs, id: \.id) { tab in
                let isSelected = selectedPage == tab.id
                Button {
                    onSelect(tab.id)
                } label: {
                    VStack(spacing: 4) {
                        Image(systemName: tab.symbol)
                            .font(.system(size: 18, weight: isSelected ? .semibold : .medium))
                            .symbolRenderingMode(.hierarchical)
                        Text(tab.title)
                            .font(.system(size: 10, weight: isSelected ? .semibold : .medium))
                            .lineLimit(1)
                            .minimumScaleFactor(0.8)
                    }
                    .foregroundStyle(isSelected ? Color(uiColor: .label) : Color(uiColor: .secondaryLabel))
                    .frame(maxWidth: .infinity)
                    .frame(height: 52)
                    .background {
                        if isSelected {
                            RoundedRectangle(cornerRadius: 18, style: .continuous)
                                .fill(Color(uiColor: .label).opacity(0.09))
                        }
                    }
                    .contentShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
                }
                .buttonStyle(.plain)
                .accessibilityLabel(tab.title)
                .accessibilityAddTraits(isSelected ? .isSelected : [])
            }
        }
        .padding(.horizontal, 7)
        .padding(.vertical, 6)
        .background(.ultraThinMaterial, in: Capsule())
        .overlay {
            Capsule().strokeBorder(Color(uiColor: .separator).opacity(0.22), lineWidth: 0.7)
        }
        .shadow(color: .black.opacity(0.13), radius: 18, x: 0, y: 6)
        .padding(.horizontal, 18)
        .padding(.top, 5)
        .padding(.bottom, 5)
        .animation(.spring(response: 0.34, dampingFraction: 0.78), value: selectedPage)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("メインナビゲーション")
    }
}
