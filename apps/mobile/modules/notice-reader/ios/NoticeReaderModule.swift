#if !SHARE_EXTENSION
import ExpoModulesCore
#endif
import Security
import PDFKit
import Vision
import ImageIO
import UIKit
#if !SHARE_EXTENSION
import WidgetKit
#endif

private enum ReaderError: Error { case invalid, tooLong }

private func recognize(_ image: CGImage) throws -> String {
  let request = VNRecognizeTextRequest()
  request.recognitionLevel = .accurate
  let supported = try request.supportedRecognitionLanguages()
  request.recognitionLanguages = supported.filter { $0.hasPrefix("tr") } + ["en-US"]
  try VNImageRequestHandler(cgImage: image, options: [:]).perform([request])
  return (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n")
}

func shareQuery() throws -> [String:Any] {
  guard let group = Bundle.main.object(forInfoDictionaryKey: "ParentOSShareGroup") as? String else { throw ReaderError.invalid }
  return [kSecClass as String:kSecClassGenericPassword, kSecAttrService as String:"ParentOS.incoming",
          kSecAttrAccessGroup as String:group]
}

#if !SHARE_EXTENSION
public class NoticeReaderModule: Module {
  public func definition() -> ModuleDefinition {
    Name("NoticeReader")
    AsyncFunction("portrait") { (uri:String) throws -> String in
      guard let url = URL(string:uri), url.isFileURL,
            let cache = FileManager.default.urls(for:.cachesDirectory,in:.userDomainMask).first,
            url.resolvingSymlinksInPath().path.hasPrefix(cache.resolvingSymlinksInPath().path + "/"),
            let source = CGImageSourceCreateWithURL(url as CFURL,nil) else { throw ReaderError.invalid }
      let options: [CFString: Any] = [
        kCGImageSourceCreateThumbnailFromImageAlways: true,
        kCGImageSourceCreateThumbnailWithTransform: true,
        kCGImageSourceThumbnailMaxPixelSize: 256
      ]
      guard let thumb = CGImageSourceCreateThumbnailAtIndex(source,0,options as CFDictionary),
            let data = UIImage(cgImage:thumb).jpegData(compressionQuality:0.8)
            else { throw ReaderError.invalid }
      return data.base64EncodedString()
    }
    AsyncFunction("widgetSnapshot") { (snapshot:String) throws in
      guard snapshot.utf8.count < 8000, let defaults=UserDefaults(suiteName:"group.com.lunaacademy.planimo.widget") else {throw ReaderError.invalid}
      defaults.set(snapshot,forKey:"snapshot")
      WidgetCenter.shared.reloadAllTimelines()
    }
    AsyncFunction("incoming") { () throws -> String? in
      var query = try shareQuery()
      query[kSecReturnAttributes as String] = true
      query[kSecReturnData as String] = true
      query[kSecMatchLimit as String] = kSecMatchLimitAll
      var raw: CFTypeRef?
      let status = SecItemCopyMatching(query as CFDictionary, &raw)
      if status == errSecItemNotFound { return nil }
      guard status == errSecSuccess, let items = raw as? [[String:Any]] else { throw ReaderError.invalid }
      for item in items {
        guard let id = item[kSecAttrAccount as String] as? String,
              let data = item[kSecValueData as String] as? Data else { continue }
        var key = try shareQuery()
        key[kSecAttrAccount as String] = id
        guard SecItemDelete(key as CFDictionary) == errSecSuccess else { continue }
        if let created = item[kSecAttrCreationDate as String] as? Date, created.timeIntervalSinceNow < -86400 { continue }
        return String(data:data,encoding:.utf8)
      }
      return nil
    }
    AsyncFunction("read") { (uri: String, pdf: Bool) throws -> String in
      guard let url = URL(string: uri), url.isFileURL,
            let cache = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first,
            url.resolvingSymlinksInPath().path.hasPrefix(cache.resolvingSymlinksInPath().path + "/")
      else { throw ReaderError.invalid }
      return try readSharedFile(url, pdf)
    }
  }
}
#endif

func readSharedFile(_ url: URL, _ pdf: Bool) throws -> String {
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
