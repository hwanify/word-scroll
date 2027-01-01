Pod::Spec.new do |s|
  s.name           = 'PageScan'
  s.version        = '1.0.0'
  s.summary        = 'Reads the text of a photographed word book page, on the phone'
  s.description    = 'Shows the document camera or the photo list and returns every word Apple Vision reads, with its place on the page.'
  s.author         = ''
  s.homepage       = 'https://github.com/hwanify/word-scroll'
  s.license        = { :type => 'MIT' }
  s.platforms      = { :ios => '15.1' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'Vision', 'VisionKit', 'PhotosUI'
  s.source_files   = '**/*.swift'
end
