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
    guard let item = extensionContext?.inputItems.first as? NSExtensionItem,
          let provider = item.attachments?.first else { return complete(nil) }
    for type in [UTType.pdf, .image] where provider.hasItemConformingToTypeIdentifier(type.identifier) {
      provider.loadFileRepresentation(forTypeIdentifier:type.identifier) { url,_ in
        guard let url, let size = try? url.resourceValues(forKeys:[.fileSizeKey]).fileSize,
              (1...10485760).contains(size) else { return self.complete(nil) }
        self.complete(try? readSharedFile(url,type == .pdf))
      }
      return
    }
    let type = provider.hasItemConformingToTypeIdentifier(UTType.url.identifier) ? UTType.url : .plainText
    provider.loadItem(forTypeIdentifier:type.identifier,options:nil) { value,_ in
      if let url = value as? URL {
        self.complete(["https","http"].contains(url.scheme ?? "") ? url.absoluteString : nil)
      } else {
        self.complete(value as? String ?? (value as? NSAttributedString)?.string)
      }
    }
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
