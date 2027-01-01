import ExpoModulesCore
import PhotosUI
import UIKit
import Vision
import VisionKit

/**
 Photos of a word book page, read on the phone: the document camera (it finds the page and
 flattens it) or photos already taken, then Apple Vision for the text. Nothing leaves the phone.

 Every page comes back as its lines, each with its words and where they are:
   { width, height, lines: [{ text, x, y, w, h, c, words: [{ t, x, y, w, h }] }], odd: [String], english? }
 Places are 0...1 of the page, y downward. `odd` lists the English-looking words the phone's
 spelling check doesn't know: pronunciation printed without brackets, or a misread word.
 When there are any, the page is read a second time as English only (`english`, the same
 shape): that reading loses the Korean but spells English words better.
 Which words are the ones to learn is worked out in JS (src/core/pageWords.ts).
 */
public class PageScanModule: Module {
  /// The camera or photo list on screen and the answer it owes. One at a time.
  private var session: ScanSession?

  public func definition() -> ModuleDefinition {
    Name("PageScan")

    AsyncFunction("camera") { (promise: Promise) in
      guard VNDocumentCameraViewController.isSupported else {
        promise.reject("ERR_NO_CAMERA", "This device can't scan pages with the camera")
        return
      }
      self.open(promise) { session in
        let camera = VNDocumentCameraViewController()
        camera.delegate = session
        return camera
      }
    }.runOnQueue(.main)

    AsyncFunction("photos") { (limit: Int, promise: Promise) in
      self.open(promise) { session in
        var options = PHPickerConfiguration()
        options.filter = .images
        options.selectionLimit = max(1, limit)
        // Pages are read in the order they were tapped.
        options.selection = .ordered
        let picker = PHPickerViewController(configuration: options)
        picker.delegate = session
        picker.presentationController?.delegate = session
        return picker
      }
    }.runOnQueue(.main)
  }

  private func open(_ promise: Promise, _ make: (ScanSession) -> UIViewController) {
    guard session == nil else {
      promise.reject("ERR_BUSY", "Already scanning")
      return
    }
    guard let top = appContext?.utilities?.currentViewController() else {
      promise.reject("ERR_NO_SCREEN", "No screen to show the camera on")
      return
    }
    let next = ScanSession(promise) { [weak self] in self?.session = nil }
    session = next
    top.present(make(next), animated: true)
  }
}

/// One use of the camera or the photo list: gathers the pictures, reads them, answers once.
private final class ScanSession: NSObject, VNDocumentCameraViewControllerDelegate, PHPickerViewControllerDelegate, UIAdaptivePresentationControllerDelegate {
  /// More pages than this in one go are not read.
  private static let maxPages = 20

  private let promise: Promise
  private let onEnd: () -> Void
  private var pages: [[String: Any]] = []
  private var ended = false

  init(_ promise: Promise, onEnd: @escaping () -> Void) {
    self.promise = promise
    self.onEnd = onEnd
  }

  // MARK: Document camera

  // Every answer waits until the camera or the list is off the screen: the app opens its own
  // screen on the answer, and a screen can't open while another is still closing.

  func documentCameraViewController(_ controller: VNDocumentCameraViewController, didFinishWith scan: VNDocumentCameraScan) {
    let count = min(scan.pageCount, ScanSession.maxPages)
    controller.dismiss(animated: true) {
      self.read(count) { index, done in done(scan.imageOfPage(at: index)) }
    }
  }

  func documentCameraViewControllerDidCancel(_ controller: VNDocumentCameraViewController) {
    controller.dismiss(animated: true) {
      self.end([])
    }
  }

  func documentCameraViewController(_ controller: VNDocumentCameraViewController, didFailWithError error: Error) {
    let message = error.localizedDescription
    controller.dismiss(animated: true) {
      self.fail(message)
    }
  }

  // MARK: Photo list

  func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
    let items = results.map { $0.itemProvider }.filter { $0.canLoadObject(ofClass: UIImage.self) }.prefix(ScanSession.maxPages)
    let list = Array(items)
    picker.dismiss(animated: true) {
      self.read(list.count) { index, done in
        list[index].loadObject(ofClass: UIImage.self) { object, _ in
          DispatchQueue.main.async { done(object as? UIImage) }
        }
      }
    }
  }

  /// The photo list was swiped away.
  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    end([])
  }

  // MARK: Reading

  /// Reads the pictures one after another: a second 12-megapixel photo is loaded only when the first is done.
  private func read(_ count: Int, _ picture: @escaping (Int, @escaping (UIImage?) -> Void) -> Void) {
    readNext(0, count, picture)
  }

  private func readNext(_ index: Int, _ count: Int, _ picture: @escaping (Int, @escaping (UIImage?) -> Void) -> Void) {
    if index >= count {
      end(pages)
      return
    }
    picture(index) { image in
      guard let image = image else {
        self.readNext(index + 1, count, picture)
        return
      }
      DispatchQueue.global(qos: .userInitiated).async {
        let read = readPage(image, as: ["ko-KR", "en-US"])
        DispatchQueue.main.async {
          guard let read = read else {
            self.readNext(index + 1, count, picture)
            return
          }
          // The spelling check belongs to UIKit: on the main queue.
          let first = checked(read)
          guard let odd = first["odd"] as? [String], !odd.isEmpty else {
            self.pages.append(first)
            self.readNext(index + 1, count, picture)
            return
          }
          DispatchQueue.global(qos: .userInitiated).async {
            let again = readPage(image, as: ["en-US"])
            DispatchQueue.main.async {
              var page = first
              if let again = again {
                page["english"] = checked(again)
              }
              self.pages.append(page)
              self.readNext(index + 1, count, picture)
            }
          }
        }
      }
    }
  }

  private func end(_ pages: [[String: Any]]) {
    guard !ended else { return }
    ended = true
    promise.resolve(pages)
    onEnd()
  }

  private func fail(_ message: String) {
    guard !ended else { return }
    ended = true
    promise.reject("ERR_SCAN", message)
    onEnd()
  }
}

private func orientation(of image: UIImage) -> CGImagePropertyOrientation {
  switch image.imageOrientation {
  case .up: return .up
  case .down: return .down
  case .left: return .left
  case .right: return .right
  case .upMirrored: return .upMirrored
  case .downMirrored: return .downMirrored
  case .leftMirrored: return .leftMirrored
  case .rightMirrored: return .rightMirrored
  @unknown default: return .up
  }
}

/// x, y, w, h of a box (0...1 of the page, y downward) from the four corners Vision gives
/// (0...1, y upward). The box is turned upright around its middle: a line read at an angle keeps
/// its real height instead of the height of the slanted rectangle around it.
private func place(_ box: VNRectangleObservation, _ width: CGFloat, _ height: CGFloat) -> [Double] {
  // In pixels, y downward.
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
  return [Double((cx - w / 2) / width), Double((cy - h / 2) / height), Double(w / width), Double(h / height)]
}

/// The ranges of the words of a line: whatever stands between spaces, marks and brackets included.
private func wordRanges(_ text: String) -> [Range<String.Index>] {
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

/// A page as it goes to JS: `odd` from the spelling check, `tokens` taken out. On the main queue.
private func checked(_ read: [String: Any]) -> [String: Any] {
  var page = read
  page["odd"] = unknownWords(read["tokens"] as? [String] ?? [])
  page["tokens"] = nil
  return page
}

/// The text of one picture, read as these languages. `tokens` (every word, as read) is for the spelling check.
private func readPage(_ image: UIImage, as languages: [String]) -> [String: Any]? {
  guard let picture = image.cgImage else { return nil }
  let request = VNRecognizeTextRequest()
  request.recognitionLevel = .accurate
  request.recognitionLanguages = languages
  request.usesLanguageCorrection = true
  let handler = VNImageRequestHandler(cgImage: picture, orientation: orientation(of: image), options: [:])
  do {
    try handler.perform([request])
  } catch {
    return nil
  }
  let width = image.size.width * image.scale
  let height = image.size.height * image.scale
  guard width > 0, height > 0 else { return nil }

  var lines: [[String: Any]] = []
  var tokens: [String] = []
  for found in request.results ?? [] {
    guard let best = found.topCandidates(1).first else { continue }
    let text = best.string
    let at = place(found, width, height)
    var words: [[String: Any]] = []
    for range in wordRanges(text) {
      let word = String(text[range])
      tokens.append(word)
      // Without a box of its own the word is left out, and JS spreads the line's words along the line.
      guard let box = try? best.boundingBox(for: range) else { continue }
      let p = place(box, width, height)
      words.append(["t": word, "x": p[0], "y": p[1], "w": p[2], "h": p[3]])
    }
    var line: [String: Any] = ["text": text, "x": at[0], "y": at[1], "w": at[2], "h": at[3], "c": Double(best.confidence)]
    if words.count == wordRanges(text).count {
      line["words"] = words
    }
    lines.append(line)
  }
  return ["width": Double(width), "height": Double(height), "lines": lines, "tokens": tokens]
}

/// English-looking words of 3 letters or more that neither American nor British spelling knows.
private func unknownWords(_ tokens: [String]) -> [String] {
  let languages = ["en_US", "en_GB"].filter { UITextChecker.availableLanguages.contains($0) }
  guard !languages.isEmpty else { return [] }
  let checker = UITextChecker()
  var seen = Set<String>()
  var unknown: [String] = []
  for token in tokens {
    let word = String(token.unicodeScalars.filter { ($0.value >= 65 && $0.value <= 90) || ($0.value >= 97 && $0.value <= 122) }).lowercased()
    guard word.count >= 3, !seen.contains(word) else { continue }
    seen.insert(word)
    let whole = NSRange(location: 0, length: word.utf16.count)
    let wrong = languages.allSatisfy { language in
      checker.rangeOfMisspelledWord(in: word, range: whole, startingAt: 0, wrap: false, language: language).location != NSNotFound
    }
    if wrong {
      unknown.append(word)
    }
  }
  return unknown
}
