import UIKit
import UniformTypeIdentifiers
import Security

final class ShareController: UIViewController {
  private let message = UILabel()
  private let done = UIButton(type: .system)
  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = .systemBackground
    message.text = "ParentOS · Duyuru cihazda okunuyor…"
    message.textAlignment = .center
    message.numberOfLines = 0
    done.setTitle("Bitti", for: .normal)
    done.isHidden = true
    done.addTarget(self, action: #selector(finish), for: .touchUpInside)
    let stack = UIStackView(arrangedSubviews: [message,done])
    stack.axis = .vertical
    stack.spacing = 16
    stack.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(stack)
    NSLayoutConstraint.activate([stack.centerYAnchor.constraint(equalTo:view.centerYAnchor),
      stack.centerXAnchor.constraint(equalTo:view.centerXAnchor),stack.widthAnchor.constraint(equalTo:view.widthAnchor,multiplier:0.85)])
    let items = extensionContext?.inputItems.compactMap { $0 as? NSExtensionItem } ?? []
    let providers = items.flatMap { $0.attachments ?? [] }
    Task {
      var parts = items.compactMap { $0.attributedContentText?.string }
      for provider in providers.prefix(6) {
        if let text = await read(provider), !parts.contains(text) { parts.append(text) }
      }
      complete(String(parts.joined(separator: "\n\n").prefix(10000)))
    }
  }
  private func read(_ provider: NSItemProvider) async -> String? {
    for type in [UTType.url, .plainText] where provider.hasItemConformingToTypeIdentifier(type.identifier) {
      let text: String? = await withCheckedContinuation { continuation in
        provider.loadItem(forTypeIdentifier: type.identifier, options: nil) { value, _ in
          if let url = value as? URL {
            continuation.resume(returning: ["https", "http"].contains(url.scheme?.lowercased() ?? "") ? url.absoluteString : nil)
          } else {
            continuation.resume(returning: value as? String ?? (value as? NSAttributedString)?.string)
          }
        }
      }
      if let text, !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { return text }
    }
    for type in [UTType.pdf, .image] where provider.hasItemConformingToTypeIdentifier(type.identifier) {
      let text: String? = await withCheckedContinuation { continuation in
        provider.loadFileRepresentation(forTypeIdentifier: type.identifier) { url, _ in
          guard let url, let size = try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize,
                (1...10485760).contains(size) else {
            continuation.resume(returning: nil)
            return
          }
          continuation.resume(returning: try? readSharedFile(url, type == .pdf))
        }
      }
      if let text { return text }
    }
    return nil
  }
  private func complete(_ raw: String?) {
    var saved = false
    if let text = raw?.trimmingCharacters(in:.whitespacesAndNewlines),
       (1...20000).contains(text.utf16.count), var query = try? shareQuery() {
      query[kSecAttrAccount as String] = UUID().uuidString
      query[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
      query[kSecValueData as String] = Data(text.utf8)
      saved = SecItemAdd(query as CFDictionary,nil) == errSecSuccess
    }
    let result = saved ? "Duyuru alındı. İncelemek için 24 saat içinde ParentOS’u aç." :
      "Paylaşım alınamadı. Metin, bağlantı veya en fazla 10 MB ve 6 sayfalık bir belge dene."
    DispatchQueue.main.async { self.message.text = result; self.done.isHidden = false }
  }
  @objc private func finish() { extensionContext?.completeRequest(returningItems:nil) }
}
