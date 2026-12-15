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
