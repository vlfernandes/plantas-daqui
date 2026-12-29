// Lê o texto de páginas que são só imagem, com o reconhecimento de texto do macOS (Vision).
// Uso: ler_imagens <arquivo.pdf> <saida.txt> [páginas separadas por vírgula]. Quem chama é scripts/ler_imagens.py.
import Foundation
import PDFKit
import Vision
let a = CommandLine.arguments
guard let doc = PDFDocument(url: URL(fileURLWithPath: a[1])) else { fputs("não abre\n", stderr); exit(1) }
let so: Set<Int> = a.count > 3 ? Set(a[3].split(separator: ",").compactMap { Int($0) }) : []
var saida = ""
for i in 0..<doc.pageCount {
    if !so.isEmpty && !so.contains(i + 1) { continue }
    autoreleasepool {
        guard let p = doc.page(at: i) else { return }
        let r = p.bounds(for: .mediaBox), esc = min(3.0, 3200.0 / max(r.width, r.height))
        let w = Int(r.width * esc), h = Int(r.height * esc)
        guard let c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { print("sem contexto"); return }
        c.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1)); c.fill(CGRect(x: 0, y: 0, width: w, height: h))
        c.scaleBy(x: esc, y: esc); p.draw(with: .mediaBox, to: c)
        guard let cg = c.makeImage() else { print("sem imagem"); return }
        let req = VNRecognizeTextRequest(); req.recognitionLevel = .accurate; req.recognitionLanguages = ["pt-BR", "es-ES", "en-US"]; req.usesLanguageCorrection = true
        do { try VNImageRequestHandler(cgImage: cg).perform([req]) } catch { fputs("pág \(i + 1): \(error)\n", stderr) }
        let t = (req.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n")
        saida += "\n=== página \(i + 1) ===\n\(t)"
    }
}
try! saida.write(toFile: a[2], atomically: true, encoding: .utf8)
print(doc.pageCount, "páginas,", saida.count, "letras")
