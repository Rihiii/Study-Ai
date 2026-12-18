import SwiftUI
import UIKit
import SwiftMath

/// Parses Markdown text into readable text and native LaTeX formula views.
/// Supports $...$, $$...$$, \\( ... \\), and \\[ ... \\].
struct NativeMathMarkdownView: View {
    let value: String

    private var parts: [Part] {
        Self.parse(value)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 7) {
            ForEach(Array(parts.enumerated()), id: \.offset) { _, part in
                switch part {
                case .text(let text):
                    if !text.isEmpty {
                        if let attributed = try? AttributedString(markdown: text) {
                            Text(attributed)
                                .font(.system(size: 14))
                                .lineSpacing(4)
                                .foregroundStyle(Color.primary)
                                .tint(.green)
                                .textSelection(.enabled)
                                .fixedSize(horizontal: false, vertical: true)
                                .frame(maxWidth: .infinity, alignment: .leading)
                        } else {
                            Text(text)
                                .font(.system(size: 14))
                                .lineSpacing(4)
                                .foregroundStyle(Color.primary)
                                .textSelection(.enabled)
                                .fixedSize(horizontal: false, vertical: true)
                                .frame(maxWidth: .infinity, alignment: .leading)
                        }
                    }
                case .math(let latex, let display):
                    NativeLaTeXView(latex: latex, display: display)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.vertical, display ? 4 : 1)
                        .accessibilityLabel("数式")
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private enum Part {
        case text(String)
        case math(String, Bool)
    }

    private static let expression = try! NSRegularExpression(
        pattern: #"\\$\\$(.+?)\\$\\$|\\\\\\[(.+?)\\\\\\]|\\\\\\((.+?)\\\\\\)|(?<!\\\\)\\$(?!\\$)(.+?)(?<!\\\\)\\$"#,
        options: [.dotMatchesLineSeparators]
    )

    private static func parse(_ source: String) -> [Part] {
        let nsSource = source as NSString
        let fullRange = NSRange(location: 0, length: nsSource.length)
        let matches = expression.matches(in: source, range: fullRange)
        guard !matches.isEmpty else { return [.text(source)] }

        var result: [Part] = []
        var cursor = 0

        for match in matches {
            if match.range.location > cursor {
                let plainRange = NSRange(location: cursor, length: match.range.location - cursor)
                result.append(.text(nsSource.substring(with: plainRange)))
            }

            var latex: String?
            var isDisplay = false
            for captureIndex in 1...4 {
                let range = match.range(at: captureIndex)
                guard range.location != NSNotFound else { continue }
                latex = nsSource.substring(with: range).trimmingCharacters(in: .whitespacesAndNewlines)
                isDisplay = captureIndex == 1 || captureIndex == 2
                break
            }

            if let latex, !latex.isEmpty {
                result.append(.math(latex, isDisplay))
            } else {
                result.append(.text(nsSource.substring(with: match.range)))
            }
            cursor = NSMaxRange(match.range)
        }

        if cursor < nsSource.length {
            result.append(.text(nsSource.substring(from: cursor)))
        }
        return result
    }
}

/// SwiftMath renders LaTeX with native UIKit/CoreText; no WebView or network is needed.
private struct NativeLaTeXView: UIViewRepresentable {
    let latex: String
    let display: Bool

    func makeUIView(context: Context) -> MTMathUILabel {
        let label = MTMathUILabel()
        label.backgroundColor = .clear
        label.textColor = .label
        label.labelMode = display ? .display : .text
        label.textAlignment = .left
        label.fontSize = display ? 25 : 18
        label.displayErrorInline = true
        label.setContentHuggingPriority(.required, for: .vertical)
        label.setContentCompressionResistancePriority(.required, for: .vertical)
        return label
    }

    func updateUIView(_ label: MTMathUILabel, context: Context) {
        label.latex = latex
        label.labelMode = display ? .display : .text
        label.textAlignment = .left
        label.fontSize = display ? 25 : 18
        label.textColor = .label
        label.preferredMaxLayoutWidth = max(1, label.bounds.width)
    }

    func sizeThatFits(_ proposal: ProposedViewSize, uiView: MTMathUILabel, context: Context) -> CGSize? {
        let width = max(1, proposal.width ?? 320)
        uiView.preferredMaxLayoutWidth = width
        let measured = uiView.sizeThatFits(
            CGSize(width: width, height: CGFloat.greatestFiniteMagnitude)
        )
        return CGSize(width: min(width, max(measured.width, 1)), height: max(measured.height, display ? 30 : 22))
    }
}
