Pod::Spec.new do |s|
  s.name = 'NoticeReader'
  s.version = '1.0.0'
  s.summary = 'Read school notices locally'
  s.description = 'Read text and scanned notices with PDFKit and Vision.'
  s.author = 'ParentOS'
  s.homepage = 'https://github.com/cinarengin06/parentos'
  s.license = { :type => 'Proprietary' }
  s.source = { :git => 'https://github.com/cinarengin06/parentos.git' }
  s.platform = :ios, '15.1'
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'PDFKit', 'Vision', 'ImageIO'
  s.source_files = '**/*.swift'
end
