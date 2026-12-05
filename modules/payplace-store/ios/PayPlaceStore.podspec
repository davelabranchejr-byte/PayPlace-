Pod::Spec.new do |s|
  s.name = 'PayPlaceStore'
  s.version = '1.0.0'
  s.summary = 'PayPlace Plus StoreKit purchases'
  s.description = 'Verified monthly subscriptions and purchase restoration.'
  s.license = 'MIT'
  s.author = 'PayPlace'
  s.homepage = 'https://github.com/davelabranchejr-byte/PayPlace-'
  s.source = { :git => 'https://github.com/davelabranchejr-byte/PayPlace-.git' }
  s.platform = :ios, '15.5'
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'StoreKit'
  s.source_files = '**/*.swift'
end
