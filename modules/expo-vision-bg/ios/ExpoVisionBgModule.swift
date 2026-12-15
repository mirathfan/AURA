import ExpoModulesCore
import Foundation
import Vision
import CoreImage
import ImageIO
import UniformTypeIdentifiers

enum VisionBgError: Error {
  case unsupported
  case badInput(String)
  case maskGenerationFailed
  case outputWriteFailed

  var localizedDescription: String {
    switch self {
    case .unsupported:
      return "Vision instance mask requires iOS 17+/supported SDK."
    case .badInput(let details):
      return "Invalid image input: \(details)"
    case .maskGenerationFailed:
      return "Vision failed to generate a foreground mask for this image."
    case .outputWriteFailed:
      return "Failed to write cutout PNG to temporary storage."
    }
  }
}

public class ExpoVisionBgModule: Module {
  private struct BrandMatch {
    let brand: String
    let confidence: Double
  }

  private static let thresholdKernel = CIColorKernel(source: """
  kernel vec4 thresholdMask(__sample mask, float threshold) {
    float value = max(mask.r, max(mask.g, mask.b));
    float alpha = value >= threshold ? 1.0 : 0.0;
    return vec4(alpha, alpha, alpha, alpha);
  }
  """)

  private static let edgeDecontaminationKernel = CIColorKernel(source: """
  kernel vec4 decontaminateEdge(__sample source, __sample interiorColor, __sample alphaMask) {
    float alpha = clamp(max(alphaMask.r, max(alphaMask.g, alphaMask.b)), 0.0, 1.0);
    if (alpha <= 0.001) {
      return vec4(0.0, 0.0, 0.0, 0.0);
    }

    float interiorAlpha = clamp(interiorColor.a, 0.0, 1.0);
    float partialEdge = (1.0 - smoothstep(0.985, 0.999, alpha)) * smoothstep(0.002, 0.05, alpha);
    float safeInterior = smoothstep(0.001, 0.025, interiorAlpha);
    vec3 safeRGB = mix(source.rgb, interiorColor.rgb / max(interiorAlpha, 0.001), safeInterior);
    vec3 rgb = mix(source.rgb, safeRGB, partialEdge);
    return vec4(rgb * alpha, alpha);
  }
  """)

  public func definition() -> ModuleDefinition {
    Name("ExpoVisionBg")

    AsyncFunction("removeBackground") { (imageUri: String, options: [String: Any]?) -> [String: Any] in
      guard #available(iOS 17.0, *) else {
        throw VisionBgError.unsupported
      }

      let cgImage = try self.loadOrientedCGImage(from: imageUri)
      let threshold = self.clamp(self.doubleValue(options?["threshold"]), min: 0, max: 1, fallback: 0.54)
      let cleanupRadius = self.clampInt(self.doubleValue(options?["cleanupRadius"]), min: 0, max: 8, fallback: 2)
      let feather = self.clampInt(self.doubleValue(options?["feather"]), min: 0, max: 6, fallback: 1)
      let edgeTighten = self.clamp(self.doubleValue(options?["edgeTighten"]), min: 0, max: 1, fallback: 1.0 / 3.0)
      let edgePolish = self.clamp(self.doubleValue(options?["edgePolish"]), min: 0, max: 1, fallback: 0.5)
      let maskToAlpha = self.boolValue(options?["maskToAlpha"], fallback: true)
      let result = try self.generateCutout(
        cgImage: cgImage,
        threshold: threshold,
        cleanupRadius: cleanupRadius,
        feather: feather,
        edgeTighten: edgeTighten,
        edgePolish: edgePolish,
        maskToAlpha: maskToAlpha
      )

      var payload: [String: Any] = [
        "uri": result.outputUrl.absoluteString,
        "width": result.width,
        "height": result.height,
        "hasAlphaChannel": result.hasAlphaChannel,
        "hasTransparency": result.hasTransparency,
        "transparentPixelRatio": result.transparentPixelRatio,
        "transparentPixelCount": result.transparentPixelCount
      ]
      if let maskUrl = result.maskUrl {
        payload["maskUri"] = maskUrl.absoluteString
      }
      if let contentBounds = result.contentBounds {
        payload["contentBounds"] = [
          "x": contentBounds.origin.x,
          "y": contentBounds.origin.y,
          "width": contentBounds.size.width,
          "height": contentBounds.size.height
        ]
      }
      return payload
    }
    .runOnQueue(DispatchQueue.global(qos: .userInitiated))

    AsyncFunction("detectBrandLogo") { (imageUri: String) -> [String: Any] in
      let startedAt = CFAbsoluteTimeGetCurrent()
      let cgImage = try self.loadOrientedCGImage(from: imageUri)
      var matches = self.detectBrandCandidates(in: cgImage)

      if matches.isEmpty {
        matches = self.detectBrandCandidatesInRectangles(in: cgImage)
      }

      let elapsed = CFAbsoluteTimeGetCurrent() - startedAt
      if elapsed > 1.5 {
        print("[BrandDetect] timeout elapsed=\(elapsed)")
        return [
          "brand": NSNull(),
          "confidence": NSNull(),
          "candidates": []
        ]
      }

      guard let best = matches.max(by: { $0.confidence < $1.confidence }) else {
        print("[BrandDetect] no match")
        return [
          "brand": NSNull(),
          "confidence": NSNull(),
          "candidates": []
        ]
      }

      let candidates = matches
        .sorted(by: { $0.confidence > $1.confidence })
        .prefix(3)
        .map { ["brand": $0.brand, "confidence": $0.confidence] }

      print("[BrandDetect] result brand=\(best.brand) conf=\(best.confidence)")
      return [
        "brand": best.brand,
        "confidence": best.confidence,
        "candidates": candidates
      ]
    }
    .runOnQueue(DispatchQueue.global(qos: .userInitiated))
  }

  @available(iOS 17.0, *)
  private func generateCutout(
    cgImage: CGImage,
    threshold: Double,
    cleanupRadius: Int,
    feather: Int,
    edgeTighten: Double,
    edgePolish: Double,
    maskToAlpha: Bool,
    allowPanelRetry: Bool = true
  ) throws -> (
    outputUrl: URL,
    maskUrl: URL?,
    contentBounds: CGRect?,
    width: Int,
    height: Int,
    hasAlphaChannel: Bool,
    hasTransparency: Bool,
    transparentPixelRatio: Double,
    transparentPixelCount: Int
  ) {
    let width = cgImage.width
    let height = cgImage.height

    let request = VNGenerateForegroundInstanceMaskRequest()
    let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
    try handler.perform([request])

    guard
      let observation = request.results?.first as? VNInstanceMaskObservation
    else {
      throw VisionBgError.maskGenerationFailed
    }

    let instances = observation.allInstances
    guard !instances.isEmpty else {
      throw VisionBgError.maskGenerationFailed
    }

    let maskPixelBuffer = try observation.generateScaledMaskForImage(
      forInstances: instances,
      from: handler
    )

    let input = CIImage(cgImage: cgImage)
    let ciContext = CIContext(options: nil)
    let rawMask = GarmentMask.removingAdjacentPanels(CIImage(cvPixelBuffer: maskPixelBuffer), context: ciContext)
    print("[VisionBG] mask params: threshold=\(threshold), radius=\(cleanupRadius), feather=\(feather), edgeTighten=\(edgeTighten), edgePolish=\(edgePolish), maskToAlpha=\(maskToAlpha)")
    let mask = GarmentMask.refine(
      rawMask,
      source: input,
      threshold: Float(threshold),
      cleanupRadius: cleanupRadius,
      feather: feather,
      edgeTighten: Float(edgeTighten),
      maskToAlpha: maskToAlpha
    )
    print("[VisionBG] mask image generated extent=\(mask.extent)")
    let cutout = self.decontaminatedCutout(
      sourceImage: input,
      alphaMask: mask,
      interiorMask: thresholdMaskImage(mask, threshold: 0.9, to: input.extent),
      edgePolish: edgePolish,
      targetExtent: input.extent
    )
    print("[VisionBG] cutout image generated extent=\(cutout.extent)")

    guard let previewCGImage = ciContext.createCGImage(cutout, from: input.extent) else {
      throw VisionBgError.maskGenerationFailed
    }

    let previewAlphaInfo = previewCGImage.alphaInfo
    print("[VisionBG] preview alpha info: \(previewAlphaInfo.rawValue)")
    guard let shape = cutoutShape(previewCGImage) else {
      #if DEBUG
      print("[CutoutSmooth] invalid cutout output; falling back to original image path")
      #endif
      throw VisionBgError.maskGenerationFailed
    }

    // Vision can isolate the rectangular product panel inside a screenshot.
    // Try once inside that panel. Keep the first result if it is a real
    // rectangular accessory or the inner segmentation loses the subject.
    if allowPanelRetry {
      if let panel = productPanel(in: cgImage, bounds: shape.bounds, fill: shape.fill, context: ciContext),
         let inner = try? generateCutout(
           cgImage: panel, threshold: threshold, cleanupRadius: cleanupRadius,
           feather: feather, edgeTighten: edgeTighten, edgePolish: edgePolish,
           maskToAlpha: maskToAlpha, allowPanelRetry: false
         ) {
        if (0.08...0.92).contains(inner.transparentPixelRatio) { return inner }
        try? FileManager.default.removeItem(at: inner.outputUrl)
        if let mask = inner.maskUrl { try? FileManager.default.removeItem(at: mask) }
      }
    }

    let outputUrl = try self.writePngImage(
      cutout,
      extent: input.extent,
      prefix: "vision-cutout",
      context: ciContext
    )
    let maskUrl = try self.writePngImage(
      mask,
      extent: input.extent,
      prefix: "vision-mask",
      context: ciContext
    )

    print("[VisionBG] output written outputUrl=\(outputUrl.absoluteString) maskUrl=\(maskUrl.absoluteString)")

    let exportedCutout = try self.loadOrientedCGImage(from: outputUrl.absoluteString)
    let exportedAlphaInfo = exportedCutout.alphaInfo
    print("[VisionBG] exported alpha info: \(exportedAlphaInfo.rawValue)")
    let transparency = self.transparencyStats(for: exportedCutout)
    let contentBounds = self.alphaBounds(for: exportedCutout)
    print("[VisionBG] transparency stats exportedImage=true hasTransparency=\(transparency.hasTransparency) ratio=\(transparency.ratio) count=\(transparency.transparentPixelCount)")

    return (
      outputUrl,
      maskUrl,
      contentBounds,
      width,
      height,
      self.hasAlpha(exportedAlphaInfo),
      transparency.hasTransparency,
      transparency.ratio,
      transparency.transparentPixelCount
    )
  }

  // A retailer screenshot may contain a rotated product photo. Match all
  // four edges of the selected foreground before straightening the inset.
  private func productPanel(in image: CGImage, bounds: CGRect, fill: CGFloat, context: CIContext) -> CGImage? {
    guard fill >= 0.60, min(bounds.width, bounds.height) >= 160,
          bounds.width * bounds.height < CGFloat(image.width * image.height) * 0.95 else { return nil }
    let request = VNDetectRectanglesRequest()
    request.minimumAspectRatio = 0.30
    request.minimumSize = 0.20
    request.maximumObservations = 6
    request.minimumConfidence = 0.65
    try? VNImageRequestHandler(cgImage: image, options: [:]).perform([request])
    let input = CIImage(cgImage: image)
    let size = input.extent.size
    func point(_ p: CGPoint) -> CGPoint { CGPoint(x: p.x * size.width, y: p.y * size.height) }
    for rect in request.results ?? [] {
      let box = VNImageRectForNormalizedRect(rect.boundingBox, image.width, image.height)
      let topOrigin = CGRect(x: box.minX, y: size.height - box.maxY, width: box.width, height: box.height)
      let intersection = bounds.intersection(topOrigin)
      guard intersection.width * intersection.height >= 0.94 * max(box.width * box.height, bounds.width * bounds.height) else { continue }
      let flat = input.applyingFilter("CIPerspectiveCorrection", parameters: [
        "inputTopLeft": CIVector(cgPoint: point(rect.topLeft)),
        "inputTopRight": CIVector(cgPoint: point(rect.topRight)),
        "inputBottomLeft": CIVector(cgPoint: point(rect.bottomLeft)),
        "inputBottomRight": CIVector(cgPoint: point(rect.bottomRight)),
      ])
      let inset = max(3, min(flat.extent.width, flat.extent.height) * 0.015)
      guard let panel = context.createCGImage(flat, from: flat.extent.insetBy(dx: inset, dy: inset).integral),
            hasLightBorder(panel) else { continue }
      return panel
    }
    return nil
  }

  // Avoid treating a rectangular bag or dark accessory as a white product tile.
  private func hasLightBorder(_ image: CGImage) -> Bool {
    let n = 32
    var pixels = [UInt8](repeating: 0, count: n * n)
    return pixels.withUnsafeMutableBytes { buffer in
      guard let context = CGContext(data: buffer.baseAddress, width: n, height: n,
        bitsPerComponent: 8, bytesPerRow: n, space: CGColorSpaceCreateDeviceGray(),
        bitmapInfo: CGImageAlphaInfo.none.rawValue) else { return false }
      context.draw(image, in: CGRect(x: 0, y: 0, width: n, height: n))
      var light = 0
      for i in 0..<n {
        for index in [i, (n - 1) * n + i, n * i, n * i + n - 1] {
          if buffer[index] >= 210 { light += 1 }
        }
      }
      return light >= 4 * n * 9 / 10
    }
  }

  private func writePngImage(
    _ image: CIImage,
    extent: CGRect,
    prefix: String,
    context: CIContext
  ) throws -> URL {
    let outputUrl = FileManager.default.temporaryDirectory
      .appendingPathComponent("\(prefix)-\(UUID().uuidString)")
      .appendingPathExtension("png")
    do {
      try context.writePNGRepresentation(
        of: image.cropped(to: extent),
        to: outputUrl,
        format: .RGBA8,
        colorSpace: CGColorSpaceCreateDeviceRGB(),
        options: [:]
      )
    } catch {
      print("[VisionBG] png export failed prefix=\(prefix) error=\(error)")
      throw VisionBgError.outputWriteFailed
    }

    return outputUrl
  }

  private func transparencyStats(for image: CGImage) -> (
    hasTransparency: Bool,
    ratio: Double,
    transparentPixelCount: Int
  ) {
    let alphaInfo = image.alphaInfo
    guard hasAlpha(alphaInfo) else {
      return (false, 0, 0)
    }

    let width = image.width
    let height = image.height
    guard width > 0, height > 0 else {
      return (false, 0, 0)
    }

    let colorSpace = CGColorSpaceCreateDeviceRGB()
    let bytesPerPixel = 4
    let bytesPerRow = bytesPerPixel * width
    let totalBytes = bytesPerRow * height
    var buffer = [UInt8](repeating: 0, count: totalBytes)

    let bitmapInfo = CGBitmapInfo.byteOrder32Big.union(
      CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue)
    )

    let rendered = buffer.withUnsafeMutableBytes { rawBuffer -> Bool in
      guard let baseAddress = rawBuffer.baseAddress,
            let context = CGContext(
              data: baseAddress,
              width: width,
              height: height,
              bitsPerComponent: 8,
              bytesPerRow: bytesPerRow,
              space: colorSpace,
              bitmapInfo: bitmapInfo.rawValue
            ) else {
        return false
      }

      context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
      return true
    }

    guard rendered else {
      return (false, 0, 0)
    }

    var transparentPixelCount = 0
    var index = 3
    while index < buffer.count {
      if buffer[index] < 250 {
        transparentPixelCount += 1
      }
      index += bytesPerPixel
    }

    let totalPixels = width * height
    let ratio = totalPixels > 0 ? Double(transparentPixelCount) / Double(totalPixels) : 0
    return (transparentPixelCount > 0, ratio, transparentPixelCount)
  }

  private func alphaBounds(for image: CGImage) -> CGRect? {
    let alphaInfo = image.alphaInfo
    guard hasAlpha(alphaInfo) else {
      return nil
    }

    let width = image.width
    let height = image.height
    guard width > 0, height > 0 else {
      return nil
    }

    let colorSpace = CGColorSpaceCreateDeviceRGB()
    let bytesPerPixel = 4
    let bytesPerRow = bytesPerPixel * width
    let totalBytes = bytesPerRow * height
    var buffer = [UInt8](repeating: 0, count: totalBytes)

    let bitmapInfo = CGBitmapInfo.byteOrder32Big.union(
      CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue)
    )

    let rendered = buffer.withUnsafeMutableBytes { rawBuffer -> Bool in
      guard let baseAddress = rawBuffer.baseAddress,
            let context = CGContext(
              data: baseAddress,
              width: width,
              height: height,
              bitsPerComponent: 8,
              bytesPerRow: bytesPerRow,
              space: colorSpace,
              bitmapInfo: bitmapInfo.rawValue
            ) else {
        return false
      }

      context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
      return true
    }

    guard rendered else {
      return nil
    }

    var minX = width
    var minY = height
    var maxX = -1
    var maxY = -1

    for y in 0..<height {
      for x in 0..<width {
        let index = (y * bytesPerRow) + (x * bytesPerPixel) + 3
        if buffer[index] >= 12 {
          if x < minX { minX = x }
          if y < minY { minY = y }
          if x > maxX { maxX = x }
          if y > maxY { maxY = y }
        }
      }
    }

    guard maxX >= minX, maxY >= minY else {
      return nil
    }

    return CGRect(
      x: CGFloat(minX),
      y: CGFloat(minY),
      width: CGFloat(maxX - minX + 1),
      height: CGFloat(maxY - minY + 1)
    )
  }

  private func cutoutShape(_ image: CGImage) -> (bounds: CGRect, fill: CGFloat)? {
    let width = image.width
    let height = image.height
    guard width > 0, height > 0 else { return nil }

    let transparency = transparencyStats(for: image)
    guard transparency.hasTransparency,
          transparency.ratio > 0.005,
          transparency.ratio < 0.995,
          let bounds = alphaBounds(for: image) else { return nil }

    let imageArea = CGFloat(width * height)
    let contentArea = bounds.width * bounds.height
    guard contentArea >= max(CGFloat(16), imageArea * 0.001) else { return nil }
    return (bounds, CGFloat(1 - transparency.ratio) * imageArea / contentArea)
  }

  private func loadOrientedCGImage(from uri: String) throws -> CGImage {
    guard let inputUrl = normalizeFileUrl(uri) else {
      throw VisionBgError.badInput("The URI is not a valid local file path.")
    }

    guard let imageSource = CGImageSourceCreateWithURL(inputUrl as CFURL, nil),
          let cgImage = CGImageSourceCreateImageAtIndex(imageSource, 0, nil) else {
      throw VisionBgError.badInput("Could not load image data.")
    }

    let properties = CGImageSourceCopyPropertiesAtIndex(imageSource, 0, nil) as? [CFString: Any]
    let orientationRaw = (properties?[kCGImagePropertyOrientation] as? UInt32) ?? 1
    let orientation = CGImagePropertyOrientation(rawValue: orientationRaw) ?? .up
    let orientedImage = CIImage(cgImage: cgImage).oriented(orientation)
    let ciContext = CIContext(options: nil)

    guard let orientedCGImage = ciContext.createCGImage(orientedImage, from: orientedImage.extent) else {
      throw VisionBgError.badInput("Could not apply image orientation.")
    }

    return orientedCGImage
  }

  @available(iOS 17.0, *)
  private func thresholdMaskImage(
    _ image: CIImage,
    threshold: Float,
    to targetExtent: CGRect
  ) -> CIImage {
    guard let kernel = Self.thresholdKernel,
          let thresholded = kernel.apply(
            extent: targetExtent,
            arguments: [image, threshold]
          ) else {
      return image.cropped(to: targetExtent)
    }

    return thresholded.cropped(to: targetExtent)
  }

  private func decontaminatedCutout(
    sourceImage: CIImage,
    alphaMask: CIImage,
    interiorMask: CIImage,
    edgePolish: Double,
    targetExtent: CGRect
  ) -> CIImage {
    let transparentBg = CIImage(color: .clear).cropped(to: targetExtent)
    // Decontaminated RGB prevents white fringe from returning: partial-alpha
    // pixels sample replacement color from the safe interior garment area, not
    // from the original background-contaminated edge or composited cutout.
    let interiorColor = sourceImage.applyingFilter("CIBlendWithAlphaMask", parameters: [
      kCIInputBackgroundImageKey: transparentBg,
      kCIInputMaskImageKey: interiorMask,
    ]).applyingFilter("CIGaussianBlur", parameters: [
      kCIInputRadiusKey: 1.0 + edgePolish
    ]).cropped(to: targetExtent)

    guard let kernel = Self.edgeDecontaminationKernel,
          let cleaned = kernel.apply(
            extent: targetExtent,
            arguments: [sourceImage, interiorColor, alphaMask]
          ) else {
      return sourceImage.applyingFilter("CIBlendWithAlphaMask", parameters: [
        kCIInputBackgroundImageKey: transparentBg,
        kCIInputMaskImageKey: alphaMask,
      ]).cropped(to: targetExtent)
    }

    return cleaned.cropped(to: targetExtent)
  }

  private func hasAlpha(_ alphaInfo: CGImageAlphaInfo) -> Bool {
    switch alphaInfo {
    case .premultipliedLast, .premultipliedFirst, .last, .first:
      return true
    default:
      return false
    }
  }

  private func clamp(_ value: Double?, min: Double, max: Double, fallback: Double) -> Double {
    guard let value = value, value.isFinite else {
      return fallback
    }
    return Swift.max(min, Swift.min(max, value))
  }

  private func clampInt(_ value: Double?, min: Int, max: Int, fallback: Int) -> Int {
    guard let value = value, value.isFinite else {
      return fallback
    }
    let rounded = Int(value.rounded())
    return Swift.max(min, Swift.min(max, rounded))
  }

  private func doubleValue(_ value: Any?) -> Double? {
    switch value {
    case let number as Double:
      return number
    case let number as Float:
      return Double(number)
    case let number as Int:
      return Double(number)
    case let number as NSNumber:
      return number.doubleValue
    default:
      return nil
    }
  }

  private func boolValue(_ value: Any?, fallback: Bool) -> Bool {
    switch value {
    case let bool as Bool:
      return bool
    case let number as NSNumber:
      return number.boolValue
    default:
      return fallback
    }
  }

  private func normalizeFileUrl(_ raw: String) -> URL? {
    if let parsed = URL(string: raw), parsed.isFileURL {
      return parsed
    }

    if raw.hasPrefix("file://") {
      return URL(string: raw)
    }

    return URL(fileURLWithPath: raw)
  }

  private func detectBrandCandidates(in cgImage: CGImage) -> [BrandMatch] {
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = false
    request.minimumTextHeight = 0.025
    request.recognitionLanguages = ["en-US"]

    let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
    do {
      try handler.perform([request])
    } catch {
      print("[BrandDetect] error text recognition \(error)")
      return []
    }

    guard let observations = request.results else {
      return []
    }

    var bestByBrand: [String: Double] = [:]
    for observation in observations {
      guard let candidate = observation.topCandidates(1).first else {
        continue
      }

      let text = candidate.string
      if let normalizedBrand = normalizeBrand(text) {
        let score = Double(candidate.confidence)
        let current = bestByBrand[normalizedBrand] ?? 0
        if score > current {
          bestByBrand[normalizedBrand] = score
        }
      }
    }

    return bestByBrand.map { BrandMatch(brand: $0.key, confidence: $0.value) }
  }

  private func detectBrandCandidatesInRectangles(in cgImage: CGImage) -> [BrandMatch] {
    let request = VNDetectRectanglesRequest()
    request.maximumObservations = 3
    request.minimumConfidence = 0.5
    request.minimumAspectRatio = 0.1

    let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
    do {
      try handler.perform([request])
    } catch {
      print("[BrandDetect] error rectangle detection \(error)")
      return []
    }

    guard let rectangles = request.results, !rectangles.isEmpty else {
      return []
    }

    var aggregated: [String: Double] = [:]
    let width = CGFloat(cgImage.width)
    let height = CGFloat(cgImage.height)

    for rectangle in rectangles {
      let boundingBox = rectangle.boundingBox
      let cropRect = CGRect(
        x: max(0, boundingBox.origin.x * width),
        y: max(0, (1 - boundingBox.origin.y - boundingBox.height) * height),
        width: min(width, boundingBox.width * width),
        height: min(height, boundingBox.height * height)
      ).integral

      guard cropRect.width > 8,
            cropRect.height > 8,
            let cropped = cgImage.cropping(to: cropRect) else {
        continue
      }

      for match in detectBrandCandidates(in: cropped) {
        let current = aggregated[match.brand] ?? 0
        if match.confidence > current {
          aggregated[match.brand] = match.confidence
        }
      }
    }

    return aggregated.map { BrandMatch(brand: $0.key, confidence: $0.value) }
  }

  private func normalizeBrand(_ raw: String) -> String? {
    let upper = raw
      .uppercased()
      .replacingOccurrences(of: "’", with: "'")
      .replacingOccurrences(of: "®", with: "")
      .replacingOccurrences(of: ".", with: " ")
      .replacingOccurrences(of: "-", with: " ")
      .trimmingCharacters(in: .whitespacesAndNewlines)

    let compact = upper.replacingOccurrences(of: " ", with: "")

    if upper.contains("JUST DO IT") || upper.contains("NIKE") {
      return "Nike"
    }
    if upper.contains("ADIDAS") {
      return "Adidas"
    }
    if upper.contains("PUMA") {
      return "Puma"
    }
    if upper.contains("H&M") || compact == "HM" {
      return "H&M"
    }
    if upper.contains("UNIQLO") {
      return "Uniqlo"
    }
    if upper.contains("ZARA") {
      return "Zara"
    }
    if upper.contains("LEVI'S") || compact.contains("LEVIS") {
      return "Levi’s"
    }
    if upper.contains("RALPH LAUREN") || upper.contains("POLO") {
      return "Polo Ralph Lauren"
    }

    return nil
  }
}
