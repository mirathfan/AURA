import CoreImage

enum GarmentMask {
  // A tall product screenshot may contain the tail of the previous photo.
  // Measure the mask at low resolution but trim only in empty horizontal gaps,
  // keeping the original full-resolution matte and any paired items intact.
  static func removingAdjacentPanels(_ mask: CIImage, context: CIContext) -> CIImage {
    let frame = mask.extent
    guard frame.width > 0, frame.height > 1.5 * frame.width else { return mask }
    let scale = min(1, 512 / frame.height)
    let width = Int(frame.width * scale), height = Int(frame.height * scale)
    guard width >= 16, height >= 64 else { return mask }
    var pixels = [UInt8](repeating: 0, count: width * height)
    let small = mask.transformed(by: CGAffineTransform(scaleX: scale, y: scale))
    context.render(small, toBitmap: &pixels, rowBytes: width,
      bounds: CGRect(x: 0, y: 0, width: width, height: height), format: .L8, colorSpace: nil)
    var bands: [(start: Int, end: Int, area: Int)] = []
    for row in 0..<height {
      let offset = row * width
      let area = pixels[offset..<(offset + width)].reduce(0) { $0 + ($1 >= 128 ? 1 : 0) }
      guard area > width / 100 else { continue }
      if let last = bands.last, row - last.end <= height / 16 {
        let index = bands.count - 1
        bands[index].end = row
        bands[index].area += area
      } else {
        bands.append((row, row, area))
      }
    }
    guard bands.count > 1, let main = bands.max(by: { $0.area < $1.area }),
      main.area > width * height / 20,
      main.area * 3 > bands.reduce(0, { $0 + $1.area }) * 2 else { return mask }
    let pad = height / 40
    let keep = CGRect(x: 0, y: CGFloat(main.start - pad) / scale, width: frame.width,
      height: CGFloat(main.end - main.start + 1 + 2 * pad) / scale)
    return mask.cropped(to: keep).composited(over: CIImage(color: .black)).cropped(to: frame)
  }
}

extension GarmentMask {
  // Keep soft coverage until export. Tightening changes the confidence cutoff
  // instead of removing a fixed number of pixels from both sides of a strap.
  private static let coverage = CIColorKernel(source: """
  kernel vec4 coverage(__sample mask, float threshold) {
    float a = smoothstep(threshold - 0.31, threshold + 0.31, mask.r);
    return vec4(a);
  }
  """)

  // Estimate local colors on each side of Vision's edge using premultiplied
  // averages. Only move the contour where both sides have distinct evidence.
  private static let guidedAlpha = CIColorKernel(source: """
  kernel vec4 guidedAlpha(__sample mask, __sample source, __sample fg, __sample bg) {
    vec3 inside = fg.rgb / max(0.001, fg.a);
    vec3 outside = bg.rgb / max(0.001, bg.a);
    vec3 delta = inside - outside;
    float distance2 = dot(delta, delta);
    float coverage = clamp(dot(source.rgb - outside, delta) / max(distance2, 0.0001), 0.0, 1.0);
    vec3 residual = source.rgb - mix(outside, inside, coverage);
    float confidence = smoothstep(0.012, 0.10, distance2)
      * smoothstep(0.055, 0.25, min(fg.a, bg.a))
      * (1.0 - smoothstep(0.008, 0.08, dot(residual, residual)));
    float a = mix(mask.r, smoothstep(0.10, 0.90, coverage), confidence);
    return vec4(a);
  }
  """)

  static func refine(_ mask: CIImage, source: CIImage, threshold: Float,
                     cleanupRadius: Int, feather: Int, edgeTighten: Float, maskToAlpha: Bool) -> CIImage {
    let frame = source.extent
    let cutoff = min(0.68, max(0.32, threshold + (edgeTighten - 0.5) * 0.12))
    let input = maskToAlpha ? mask.applyingFilter("CIMaskToAlpha") : mask
    let soft = coverage?.apply(extent: frame, arguments: [input, cutoff]) ?? input
    let clear = CIImage(color: .clear).cropped(to: frame)
    func localMean(_ front: CIImage, _ back: CIImage) -> CIImage {
      front.applyingFilter("CIBlendWithAlphaMask", parameters: [
        kCIInputBackgroundImageKey: back, kCIInputMaskImageKey: soft
      ]).clampedToExtent().applyingFilter("CIGaussianBlur", parameters: [
        kCIInputRadiusKey: min(7, max(3, 3 + cleanupRadius))
      ]).cropped(to: frame)
    }
    let refined = guidedAlpha?.apply(extent: frame, arguments: [
      soft, source, localMean(source, clear), localMean(clear, source)
    ]) ?? soft
    return refined.clampedToExtent().applyingFilter("CIGaussianBlur", parameters: [
      kCIInputRadiusKey: 0.48 + 0.13 * Double(min(3, max(0, feather)))
    ]).cropped(to: frame)
  }
}
