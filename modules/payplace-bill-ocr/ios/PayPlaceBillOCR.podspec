Pod::Spec.new do |s|
  s.name = 'PayPlaceBillOCR'
  s.version = '1.0.0'
  s.summary = 'On-device bill text recognition'
  s.description = 'Reads local bill images with the operating system Vision framework.'
  s.license = 'MIT'
  s.author = 'PayPlace'
  s.homepage = 'https://github.com/davelabranchejr-byte/PayPlace-'
  s.source = { :git => 'https://github.com/davelabranchejr-byte/PayPlace-.git' }
  s.platform = :ios, '15.5'
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'Vision', 'ImageIO'
  s.source_files = '**/*.swift'
end
