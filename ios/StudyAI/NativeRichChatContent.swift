import SwiftUI
import Charts
import Foundation

/// Renders Gemini's Markdown plus optional StudyAI chart/image blocks in native SwiftUI.
struct NativeRichChatContent: View {
    let content: String

    var body: some View {
        VStack(alignment: .leading, spacing: 11) {
            ForEach(Array(Self.parse(content).enumerated()), id: \.offset) { _, block in
                switch block {
                case .markdown(let value):
                    markdownText(value)
                case .heading(let value, let level):
                    Text(value)
                        .font(.system(size: level == 1 ? 21 : level == 2 ? 18 : 16, weight: .bold))
                        .foregroundStyle(Color.primary)
                        .fixedSize(horizontal: false, vertical: true)
                case .important(let value):
                    HStack(alignment: .top, spacing: 9) {
                        Image(systemName: "exclamationmark.circle.fill")
                            .foregroundStyle(.orange)
                            .padding(.top, 2)
                        markdownText(value)
                    }
                    .padding(12)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(Color.orange.opacity(0.11), in: RoundedRectangle(cornerRadius: 12))
                    .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.orange.opacity(0.25), lineWidth: 1))
                case .image(let alt, let url):
                    VStack(alignment: .leading, spacing: 5) {
                        AsyncImage(url: url) { phase in
                            switch phase {
                            case .success(let image):
                                image.resizable().scaledToFit()
                            case .failure:
                                Label("画像を読み込めませんでした", systemImage: "photo")
                                    .font(.caption).foregroundStyle(.secondary).frame(maxWidth: .infinity).padding(20)
                            case .empty:
                                ProgressView().frame(maxWidth: .infinity).padding(28)
                            @unknown default:
                                EmptyView()
                            }
                        }
                        .frame(maxHeight: 300)
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                        if !alt.isEmpty {
                            Text(alt).font(.caption).foregroundStyle(.secondary)
                        }
                    }
                case .chart(let payload):
                    NativeStudyAIChart(payload: payload)
                case .code(let value):
                    ScrollView(.horizontal, showsIndicators: false) {
                        Text(value)
                            .font(.system(size: 12, design: .monospaced))
                            .foregroundStyle(Color.primary)
                            .textSelection(.enabled)
                            .padding(11)
                    }
                    .background(Color.primary.opacity(0.055), in: RoundedRectangle(cornerRadius: 10))
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder
    private func markdownText(_ value: String) -> some View {
        if let rich = try? AttributedString(markdown: value) {
            Text(rich)
                .font(.system(size: 14))
                .lineSpacing(4)
                .foregroundStyle(Color.primary)
                .tint(.green)
                .textSelection(.enabled)
                .fixedSize(horizontal: false, vertical: true)
        } else {
            Text(value)
                .font(.system(size: 14))
                .lineSpacing(4)
                .foregroundStyle(Color.primary)
                .textSelection(.enabled)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private enum Block {
        case markdown(String)
        case heading(String, Int)
        case important(String)
        case image(String, URL)
        case chart(StudyAIChartPayload)
        case code(String)
    }

    private static func parse(_ source: String) -> [Block] {
        let lines = source.components(separatedBy: .newlines)
        var result: [Block] = []
        var paragraph: [String] = []
        var index = 0

        func flushParagraph() {
            let value = paragraph.joined(separator: "\n").trimmingCharacters(in: .whitespacesAndNewlines)
            if !value.isEmpty { result.append(.markdown(value)) }
            paragraph.removeAll(keepingCapacity: true)
        }

        while index < lines.count {
            let line = lines[index]
            let trimmed = line.trimmingCharacters(in: .whitespaces)

            if trimmed.hasPrefix("```studyai-chart") {
                flushParagraph()
                index += 1
                var jsonLines: [String] = []
                while index < lines.count && !lines[index].trimmingCharacters(in: .whitespaces).hasPrefix("```") {
                    jsonLines.append(lines[index])
                    index += 1
                }
                if index < lines.count { index += 1 }
                let json = jsonLines.joined(separator: "\n")
                if let data = json.data(using: .utf8),
                   let payload = try? JSONDecoder().decode(StudyAIChartPayload.self, from: data),
                   payload.isValid {
                    result.append(.chart(payload))
                } else {
                    result.append(.code(json))
                }
                continue
            }

            if trimmed.hasPrefix("```") {
                flushParagraph()
                index += 1
                var codeLines: [String] = []
                while index < lines.count && !lines[index].trimmingCharacters(in: .whitespaces).hasPrefix("```") {
                    codeLines.append(lines[index])
                    index += 1
                }
                if index < lines.count { index += 1 }
                result.append(.code(codeLines.joined(separator: "\n")))
                continue
            }

            if trimmed.hasPrefix("> [!IMPORTANT]") || trimmed.hasPrefix("> [!WARNING]") {
                flushParagraph()
                index += 1
                var callout: [String] = []
                while index < lines.count && lines[index].trimmingCharacters(in: .whitespaces).hasPrefix(">") {
                    callout.append(String(lines[index].trimmingCharacters(in: .whitespaces).dropFirst()).trimmingCharacters(in: .whitespaces))
                    index += 1
                }
                result.append(.important(callout.joined(separator: "\n")))
                continue
            }

            if let image = parseImage(trimmed) {
                flushParagraph()
                result.append(.image(image.alt, image.url))
                index += 1
                continue
            }

            let headingLevel = trimmed.prefix(while: { $0 == "#" }).count
            if (1...3).contains(headingLevel), trimmed.dropFirst(headingLevel).first == " " {
                flushParagraph()
                let title = String(trimmed.dropFirst(headingLevel)).trimmingCharacters(in: .whitespaces)
                result.append(.heading(title, headingLevel))
                index += 1
                continue
            }

            if trimmed.isEmpty {
                flushParagraph()
            } else {
                paragraph.append(line)
            }
            index += 1
        }
        flushParagraph()
        return result
    }

    private static func parseImage(_ line: String) -> (alt: String, url: URL)? {
        guard line.hasPrefix("!["), let close = line.range(of: "]("),
              let end = line[close.upperBound...].firstIndex(of: ")") else { return nil }
        let alt = String(line[line.index(line.startIndex, offsetBy: 2)..<close.lowerBound])
        let rawURL = String(line[close.upperBound..<end])
        guard let url = URL(string: rawURL), url.scheme?.lowercased() == "https" else { return nil }
        return (alt, url)
    }
}

private struct StudyAIChartPayload: Decodable {
    let type: String
    let title: String?
    let labels: [String]
    let values: [Double]
    let unit: String?

    var isValid: Bool {
        (type == "bar" || type == "line") &&
        !labels.isEmpty && labels.count == values.count && labels.count <= 20 &&
        values.allSatisfy { $0.isFinite && abs($0) <= 1_000_000_000_000 }
    }
}

private struct NativeStudyAIChart: View {
    let payload: StudyAIChartPayload

    private var points: [StudyAIChartPoint] {
        Array(zip(payload.labels, payload.values).enumerated()).map {
            StudyAIChartPoint(id: $0.offset, label: $0.element.0, value: $0.element.1)
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 9) {
            if let title = payload.title, !title.isEmpty {
                Text(title).font(.system(size: 15, weight: .bold)).foregroundStyle(Color.primary)
            }
            Chart {
                ForEach(points) { point in
                    if payload.type == "line" {
                        LineMark(
                            x: .value("項目", point.label),
                            y: .value(payload.unit ?? "値", point.value)
                        )
                        .foregroundStyle(Color.green)
                        .symbol(Circle())
                    } else {
                        BarMark(
                            x: .value("項目", point.label),
                            y: .value(payload.unit ?? "値", point.value)
                        )
                        .foregroundStyle(Color.green.gradient)
                        .cornerRadius(5)
                    }
                }
            }
            .frame(height: 190)
            .chartXAxis {
                AxisMarks { value in
                    AxisValueLabel().foregroundStyle(Color.secondary)
                }
            }
            .accessibilityLabel(payload.title ?? "AI回答のグラフ")
            if let unit = payload.unit, !unit.isEmpty {
                Text("単位：\(unit)").font(.caption2).foregroundStyle(.secondary)
            }
        }
        .padding(12)
        .background(Color.green.opacity(0.07), in: RoundedRectangle(cornerRadius: 13))
        .overlay(RoundedRectangle(cornerRadius: 13).stroke(Color.green.opacity(0.2), lineWidth: 1))
    }
}

private struct StudyAIChartPoint: Identifiable {
    let id: Int
    let label: String
    let value: Double
}
