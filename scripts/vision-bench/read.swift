// Reads page pictures with Apple Vision the way the app does (modules/page-scan), and prints
// what it found, so the page parser can be tried on real readings. macOS only; run by the
// vision-bench workflow:  read <folder of .jpg> <folder for .json>
//
// Each picture is read several ways, to see which gives the best words:
//   ko   Korean first, then English, with language correction (what the app does)
//   en   English only, with language correction
//   koc  as ko, told the words of the built-in books (a third argument: one word a line)
//   ko2  as ko, on the picture made twice as large
//   koe  as ko, on the picture cleaned up like a scanned document
// (Tried before and dropped: both without language correction, which read worse.)
import AppKit
import CoreImage
import Foundation
import Vision

let render = CIContext()

/// The picture made larger: small print has more to go on.
func larger(_ picture: CGImage, by scale: Double) -> CGImage? {
  guard let filter = CIFilter(name: "CILanczosScaleTransform") else { return nil }
  filter.setValue(CIImage(cgImage: picture), forKey: kCIInputImageKey)
  filter.setValue(scale, forKey: kCIInputScaleKey)
  filter.setValue(1.0, forKey: kCIInputAspectRatioKey)
  guard let made = filter.outputImage else { return nil }
  return render.createCGImage(made, from: made.extent)
}

/// The picture with the paper made white and the shadows taken out.
func cleaned(_ picture: CGImage) -> CGImage? {
  guard let filter = CIFilter(name: "CIDocumentEnhancer") else { return nil }
  filter.setValue(CIImage(cgImage: picture), forKey: kCIInputImageKey)
  filter.setValue(1.0, forKey: "inputAmount")
  guard let made = filter.outputImage else { return nil }
  return render.createCGImage(made, from: made.extent)
}

func place(_ box: VNRectangleObservation, _ width: CGFloat, _ height: CGFloat) -> [Double] {
  func corner(_ x: CGFloat, _ y: CGFloat) -> (x: CGFloat, y: CGFloat) {
    return (x: x * width, y: (1 - y) * height)
  }
  let tl = corner(box.topLeft.x, box.topLeft.y)
  let tr = corner(box.topRight.x, box.topRight.y)
  let bl = corner(box.bottomLeft.x, box.bottomLeft.y)
  let br = corner(box.bottomRight.x, box.bottomRight.y)
  let w = (hypot(tr.x - tl.x, tr.y - tl.y) + hypot(br.x - bl.x, br.y - bl.y)) / 2
  let h = (hypot(bl.x - tl.x, bl.y - tl.y) + hypot(br.x - tr.x, br.y - tr.y)) / 2
  let cx = (tl.x + tr.x + bl.x + br.x) / 4
  let cy = (tl.y + tr.y + bl.y + br.y) / 4
  func r(_ v: CGFloat) -> Double { return (Double(v) * 10000).rounded() / 10000 }
  return [r((cx - w / 2) / width), r((cy - h / 2) / height), r(w / width), r(h / height)]
}

func wordRanges(_ text: String) -> [Range<String.Index>] {
  var ranges: [Range<String.Index>] = []
  var start: String.Index?
  for index in text.indices {
    if text[index].isWhitespace {
      if let from = start {
        ranges.append(from..<index)
        start = nil
      }
    } else if start == nil {
      start = index
    }
  }
  if let from = start {
    ranges.append(from..<text.endIndex)
  }
  return ranges
}

func read(_ picture: CGImage, languages: [String], words: [String]) -> [String: Any] {
  let request = VNRecognizeTextRequest()
  request.recognitionLevel = .accurate
  request.recognitionLanguages = languages
  request.usesLanguageCorrection = true
  if !words.isEmpty {
    request.customWords = words
  }
  let handler = VNImageRequestHandler(cgImage: picture, orientation: .up, options: [:])
  do {
    try handler.perform([request])
  } catch {
    return ["error": "\(error)"]
  }
  let width = CGFloat(picture.width)
  let height = CGFloat(picture.height)
  var lines: [[String: Any]] = []
  var tokens: [String] = []
  for found in request.results ?? [] {
    let candidates = found.topCandidates(3)
    guard let best = candidates.first else { continue }
    let text = best.string
    let at = place(found, width, height)
    var words: [[String: Any]] = []
    let ranges = wordRanges(text)
    for range in ranges {
      let word = String(text[range])
      tokens.append(word)
      guard let box = try? best.boundingBox(for: range) else { continue }
      let p = place(box, width, height)
      words.append(["t": word, "x": p[0], "y": p[1], "w": p[2], "h": p[3]])
    }
    var line: [String: Any] = ["text": text, "x": at[0], "y": at[1], "w": at[2], "h": at[3], "c": (Double(best.confidence) * 100).rounded() / 100]
    if words.count == ranges.count {
      line["words"] = words
    }
    let others = candidates.dropFirst().map { $0.string }.filter { $0 != text }
    if !others.isEmpty {
      line["alts"] = others
    }
    lines.append(line)
  }
  return ["width": Int(width), "height": Int(height), "lines": lines, "tokens": tokens, "revision": request.revision]
}

/// English-looking words the spelling check doesn't know, each with what it would write instead.
func unknownWords(_ tokens: [String]) -> ([String], [String: [String]]) {
  let checker = NSSpellChecker.shared
  var seen = Set<String>()
  var unknown: [String] = []
  var guesses: [String: [String]] = [:]
  for token in tokens {
    let word = String(token.unicodeScalars.filter { ($0.value >= 65 && $0.value <= 90) || ($0.value >= 97 && $0.value <= 122) }).lowercased()
    guard word.count >= 3, !seen.contains(word) else { continue }
    seen.insert(word)
    let wrong = ["en", "en_GB"].allSatisfy { language in
      checker.checkSpelling(of: word, startingAt: 0, language: language, wrap: false, inSpellDocumentWithTag: 0, wordCount: nil).location != NSNotFound
    }
    if wrong {
      unknown.append(word)
      let whole = NSRange(location: 0, length: word.utf16.count)
      guesses[word] = Array((checker.guesses(forWordRange: whole, in: word, language: "en", inSpellDocumentWithTag: 0) ?? []).prefix(4))
    }
  }
  return (unknown, guesses)
}

let arguments = CommandLine.arguments
guard arguments.count >= 3 else {
  print("usage: read <pictures> <out>")
  exit(2)
}
let from = arguments[1]
let out = arguments[2]
try FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)
var bookWords: [String] = []
if arguments.count >= 4, let list = try? String(contentsOfFile: arguments[3], encoding: .utf8) {
  bookWords = list.split(separator: "\n").map(String.init)
}
print("\(bookWords.count) words of the books")
let korean = ["ko-KR", "en-US"]
let ways = ["ko", "en", "koc", "ko2", "koe"]
for name in try FileManager.default.contentsOfDirectory(atPath: from).sorted() where name.hasSuffix(".jpg") {
  guard let source = CGImageSourceCreateWithURL(URL(fileURLWithPath: from + "/" + name) as CFURL, nil),
        let picture = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
    print("cannot open \(name)")
    continue
  }
  for way in ways {
    let started = Date()
    var page: [String: Any]
    switch way {
    case "en":
      page = read(picture, languages: ["en-US"], words: [])
    case "koc":
      page = read(picture, languages: korean, words: bookWords)
    case "ko2":
      guard let made = larger(picture, by: 2) else {
        print("\(name) ko2: no larger picture")
        continue
      }
      page = read(made, languages: korean, words: [])
    case "koe":
      guard let made = cleaned(picture) else {
        print("\(name) koe: no cleaned picture")
        continue
      }
      page = read(made, languages: korean, words: [])
    default:
      page = read(picture, languages: korean, words: [])
    }
    let (odd, guesses) = unknownWords(page["tokens"] as? [String] ?? [])
    page["odd"] = odd
    page["guesses"] = guesses
    page["tokens"] = nil
    page["seconds"] = (Date().timeIntervalSince(started) * 10).rounded() / 10
    let data = try JSONSerialization.data(withJSONObject: page, options: [.sortedKeys])
    let file = out + "/vis-" + name.replacingOccurrences(of: ".jpg", with: "") + "-" + way + ".json"
    try data.write(to: URL(fileURLWithPath: file))
    print("\(name) \(way): \((page["lines"] as? [[String: Any]])?.count ?? 0) lines, \(odd.count) unknown, \(page["seconds"] ?? 0)s")
  }
}
