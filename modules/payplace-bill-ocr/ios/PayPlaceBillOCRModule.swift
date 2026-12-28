import ExpoModulesCore
import Foundation
import ImageIO
import Vision

public class PayPlaceBillOCRModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PayPlaceBillOCR")

    // Expo's AsyncFunction runs on its background queue, not the UI thread.
    AsyncFunction("recognize") { (input: String) throws -> [[String: Any]] in
      try autoreleasepool {
        let message = "Billiam could not read that image. Try a clear, well-lit photo of the whole bill."
        guard let original = URL(string: input), original.isFileURL else {
          throw NSError(domain: "BilliamOCR", code: 1, userInfo: [NSLocalizedDescriptionKey: message])
        }
        let url = original.resolvingSymlinksInPath().standardizedFileURL
        let cache = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
          .resolvingSymlinksInPath().standardizedFileURL.path + "/"
        // Only normalized temporary images and rendered PDF pages belong here.
        guard url.path.hasPrefix(cache) else {
          throw NSError(domain: "BilliamOCR", code: 2, userInfo: [NSLocalizedDescriptionKey: message])
        }
        let values = try? url.resourceValues(forKeys: [.fileSizeKey, .isRegularFileKey])
        guard values?.isRegularFile == true,
              let size = values?.fileSize, size > 0, size <= 20 * 1024 * 1024,
              let source = CGImageSourceCreateWithURL(url as CFURL, [kCGImageSourceShouldCache: false] as CFDictionary),
              CGImageSourceGetCount(source) == 1,
              let props = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
              let width = props[kCGImagePropertyPixelWidth] as? Int,
              let height = props[kCGImagePropertyPixelHeight] as? Int,
              width > 0, height > 0, width <= 2048, height <= 2048,
              let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
          throw NSError(domain: "BilliamOCR", code: 3, userInfo: [NSLocalizedDescriptionKey: message])
        }

        let rawOrientation = props[kCGImagePropertyOrientation] as? UInt32 ?? 1
        let orientation = CGImagePropertyOrientation(rawValue: rawOrientation) ?? .up
        let request = VNRecognizeTextRequest()
        request.recognitionLevel = .accurate
        request.recognitionLanguages = ["en-US"]
        // Bills contain account identifiers and uncommon vendor names. Do not
        // autocorrect them to dictionary words. Review remains mandatory.
        request.usesLanguageCorrection = false
        do {
          try VNImageRequestHandler(cgImage: image, orientation: orientation, options: [:]).perform([request])
        } catch {
          // Never forward system diagnostic details (which may contain paths).
          throw NSError(domain: "BilliamOCR", code: 4, userInfo: [NSLocalizedDescriptionKey: message])
        }
        let observations = request.results ?? []
        var output: [[String: Any]] = []
        var count = 0
        for observation in observations {
          guard let candidate = observation.topCandidates(1).first else { continue }
          let text = candidate.string
          count += text.count
          guard count <= 50_000, output.count < 2000 else {
            throw NSError(domain: "BilliamOCR", code: 5, userInfo: [NSLocalizedDescriptionKey: "This bill has too much text. Import a shorter document."])
          }
          let box = observation.boundingBox
          // Vision coordinates originate at bottom-left; output top-left rows.
          output.append(["text": text, "x": Double(box.minX), "y": Double(1 - box.maxY),
                         "width": Double(box.width), "height": Double(box.height)])
        }
        return output
      }
    }
  }
}
