import ExpoModulesCore
import PDFKit
import Vision
import ImageIO
import UIKit

private enum ReaderError: Error { case invalid, tooLong }

private func recognize(_ image: CGImage) throws -> String {
  let request = VNRecognizeTextRequest()
  request.recognitionLevel = .accurate
  let supported = try request.supportedRecognitionLanguages()
  request.recognitionLanguages = supported.filter { $0.hasPrefix("tr") } + ["en-US"]
  try VNImageRequestHandler(cgImage: image, options: [:]).perform([request])
  return (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n")
}

public class NoticeReaderModule: Module {
  public func definition() -> ModuleDefinition {
    Name("NoticeReader")
    AsyncFunction("read") { (uri: String, pdf: Bool) throws -> String in
      guard let url = URL(string: uri), url.isFileURL,
            let cache = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first,
            url.resolvingSymlinksInPath().path.hasPrefix(cache.resolvingSymlinksInPath().path + "/")
      else { throw ReaderError.invalid }
      if pdf {
        guard let doc = PDFDocument(url: url), !doc.isLocked, doc.pageCount > 0 else { throw ReaderError.invalid }
        guard doc.pageCount <= 6 else { throw ReaderError.tooLong }
        var lines = [String]()
        for index in 0..<doc.pageCount {
          let text = try autoreleasepool { () throws -> String in
            guard let page = doc.page(at: index) else { throw ReaderError.invalid }
            if let content = page.string?.trimmingCharacters(in: .whitespacesAndNewlines), content.count >= 20 { return content }
            guard let image = page.thumbnail(of: CGSize(width: 1500, height: 1800), for: .mediaBox).cgImage else { throw ReaderError.invalid }
            return try recognize(image)
          }
          lines.append(text)
        }
        return lines.joined(separator: "\n")
      }
      let options: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways:true,
        kCGImageSourceCreateThumbnailWithTransform:true, kCGImageSourceThumbnailMaxPixelSize:2400]
      guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
            let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { throw ReaderError.invalid }
      return try recognize(image)
    }
  }
}
