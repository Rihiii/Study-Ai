import SwiftUI
import WebKit

@main
struct StudyAIApp: App {
    @StateObject private var webContainer = StudyAIWebContainer()

    var body: some Scene {
        WindowGroup {
            StudyAIHomeView(container: webContainer)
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

        let preferences = WKWebpagePreferences()
        preferences.allowsContentJavaScript = true
        configuration.defaultWebpagePreferences = preferences

        // React側のテーマ状態を監視し、ネイティブ領域にも反映する。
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
              subtree: true,
              childList: true,
              attributes: true,
              attributeFilter: ['class']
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
        contentController.addUserScript(
            WKUserScript(source: themeObserver, injectionTime: .atDocumentEnd, forMainFrameOnly: true)
        )

        // Native iOS layout: SwiftUI already owns the safe areas and bottom tab bar.
        // Remove the PWA-only top inset and 66px web navigation reservation to avoid
        // double spacing. The WKWebView itself remains inside the top safe area and
        // ends immediately above the native SwiftUI tab bar.
        let nativeLayout = """
        (() => {
          const css = `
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
              padding-top: 0 !important;
              box-sizing: border-box !important;
            }
            #root .app:not(.ai-page) {
              padding-top: 0 !important;
            }
            #root .app.chat-ai-portal {
              --studyai-chat-dock-space: 0px !important;
              --studyai-chat-input-bottom-padding: 8px !important;
              position: relative !important;
              inset: auto !important;
              height: 100% !important;
              min-height: 0 !important;
              max-height: 100% !important;
              padding: 0 !important;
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
              margin: 0 !important;
              padding-bottom: 8px !important;
              transform: none !important;
            }
          `;
          const install = () => {
            if (!document.head || document.getElementById('studyai-native-layout')) return;
            const style = document.createElement('style');
            style.id = 'studyai-native-layout';
            style.textContent = css;
            document.head.appendChild(style);
          };
          install();
          new MutationObserver(install).observe(document.documentElement, { childList: true, subtree: true });
        })();
        """
        contentController.addUserScript(
            WKUserScript(source: nativeLayout, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        )

        let view = WKWebView(frame: .zero, configuration: configuration)
        view.backgroundColor = UIColor.systemBackground
        view.isOpaque = false
        view.scrollView.backgroundColor = UIColor.systemBackground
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
        // pageは許可リスト内の固定文字列のみをJavaScriptへ渡す。
        let script = "window.studyAINavigateTo && window.studyAINavigateTo('\(page)');"
        webView.evaluateJavaScript(script, completionHandler: nil)
    }

    func updateTheme(dark: Bool, host: Bool) {
        isDarkMode = dark
        isHostAccount = host
        webView.backgroundColor = dark ? .black : UIColor.systemBackground
        webView.scrollView.backgroundColor = webView.backgroundColor
    }

    var appBackground: Color {
        isDarkMode ? .black : Color(uiColor: .systemBackground)
    }

    var accentColor: Color {
        isHostAccount ? Color(red: 0.67, green: 0.43, blue: 0.98) : Color(red: 0.12, green: 0.62, blue: 0.40)
    }
}

final class StudyAINativeBridge: NSObject, WKScriptMessageHandler {
    weak var container: StudyAIWebContainer?

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let container else { return }

        if message.name == "studyAIPageChanged",
           let page = message.body as? String {
            let allowed = ["home", "list", "study", "weak", "ai"]
            guard allowed.contains(page) else { return }
            DispatchQueue.main.async {
                container.selectedPage = page
            }
            return
        }

        if message.name == "studyAIThemeChanged",
           let theme = message.body as? [String: Any] {
            let dark = theme["dark"] as? Bool ?? false
            let host = theme["host"] as? Bool ?? false
            DispatchQueue.main.async {
                container.updateTheme(dark: dark, host: host)
            }
        }
    }
}

struct StudyAIHomeView: View {
    @ObservedObject var container: StudyAIWebContainer
    @State private var keyboardIsVisible = false

    var body: some View {
        StudyAIWebView(webView: container.webView)
            .background(container.appBackground)
            .safeAreaInset(edge: .bottom, spacing: 0) {
                if !keyboardIsVisible {
                    NativeStudyTabBar(
                        selectedPage: container.selectedPage,
                        accentColor: container.accentColor
                    ) { page in
                        container.navigate(to: page)
                    }
                    .background(container.appBackground)
                }
            }
            .background(container.appBackground.ignoresSafeArea(edges: .all))
            .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillShowNotification)) { _ in
                withAnimation(.easeOut(duration: 0.18)) {
                    keyboardIsVisible = true
                }
            }
            .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)) { _ in
                withAnimation(.easeOut(duration: 0.18)) {
                    keyboardIsVisible = false
                }
            }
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
    let accentColor: Color
    let onSelect: (String) -> Void

    private let tabs: [(id: String, title: String, symbol: String)] = [
        ("home", "ホーム", "house.fill"),
        ("list", "問題", "books.vertical.fill"),
        ("study", "暗記", "brain"),
        ("weak", "苦手", "chart.bar.fill"),
        ("ai", "AIチャット", "sparkles")
    ]

    var body: some View {
        HStack(spacing: 3) {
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
                            .font(.system(size: 9, weight: isSelected ? .semibold : .medium))
                            .lineLimit(1)
                            .minimumScaleFactor(0.75)
                    }
                    .foregroundStyle(isSelected ? accentColor : Color(uiColor: .secondaryLabel))
                    .frame(maxWidth: .infinity)
                    .frame(height: 50)
                    .background {
                        if isSelected {
                            RoundedRectangle(cornerRadius: 17, style: .continuous)
                                .fill(accentColor.opacity(0.16))
                        }
                    }
                    .contentShape(RoundedRectangle(cornerRadius: 17, style: .continuous))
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
        .shadow(color: .black.opacity(0.16), radius: 16, x: 0, y: 5)
        .padding(.horizontal, 17)
        .padding(.top, 5)
        .padding(.bottom, 5)
        .animation(.spring(response: 0.34, dampingFraction: 0.78), value: selectedPage)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("メインナビゲーション")
    }
}
