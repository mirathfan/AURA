import Foundation
import CoreImage

// Compile with modules/expo-vision-bg/ios/GarmentMask.swift using swiftc.
let extent = CGRect(x: 0, y: 0, width: 440, height: 956)
func block(_ x: Int, _ y: Int, _ width: Int, _ height: Int) -> CIImage {
  CIImage(color: .white).cropped(to: CGRect(x:x, y:y, width:width, height:height))
}
let background = CIImage(color: .black).cropped(to: extent)
let context = CIContext()
func sample(_ input: CIImage, at x: Int, _ y: Int) -> UInt8 {
  let image = GarmentMask.removingAdjacentPanels(input, context: context)
  var value: UInt8 = 0
  context.render(image, toBitmap: &value, rowBytes: 1, bounds: CGRect(x:x,y:y,width:1,height:1),
    format: .L8, colorSpace: nil)
  return value
}
let jacket = block(65, 120, 310, 440).composited(over: background)
let screenshot = block(120, 790, 200, 166).composited(over: jacket)
precondition(sample(screenshot, at: 180, 880) == 0)
precondition(sample(screenshot, at: 180, 559) == 255)
precondition(sample(jacket, at: 180, 120) == 255)
let below = block(140, 0, 120, 40).composited(over: jacket)
precondition(sample(below, at: 170, 20) == 0)
let pair = block(60, 710, 300, 240).composited(over: jacket)
precondition(sample(pair, at: 180, 880) == 255)
let accessory = block(140, 580, 120, 40).composited(over: jacket)
precondition(sample(accessory, at: 160, 590) == 255)
print("Garment mask checks passed")

// Thin straps must survive cleanup. A second binary threshold followed by
// blanket erosion used to erase the two-pixel strip completely.
let testFrame = CGRect(x: 0, y: 0, width: 192, height: 192)
let black = CIImage(color: .black).cropped(to: testFrame)
func alphaRow(_ mask: CIImage, source: CIImage, tighten: Float = 1.0 / 3.0) -> [UInt8] {
  let matte = GarmentMask.refine(mask, source: source, threshold: 0.54,
    cleanupRadius: 2, feather: 1, edgeTighten: tighten, maskToAlpha: true)
  var data = [UInt8](repeating: 0, count: 192 * 4)
  context.render(matte, toBitmap: &data, rowBytes: 192 * 4,
    bounds: CGRect(x: 0, y: 90, width: 192, height: 1), format: .RGBA8, colorSpace: nil)
  return (0..<192).map { data[$0 * 4 + 3] }
}
let thread = block(40, 10, 1, 170).composited(over: black)
precondition(alphaRow(thread, source: thread)[40] > 120)
let strap = block(40, 10, 2, 170).composited(over: black)
let thin = alphaRow(strap, source: strap)
precondition(thin[40] > 150 && thin[41] > 150 && thin[37] == 0)
let edge = block(40, 10, 100, 170).composited(over: black)
let shifted = block(42, 10, 96, 170).composited(over: black)
let guided = alphaRow(shifted, source: edge)
precondition(guided[40] > 127 && guided[39] < 60 && guided[70] == 255)
let flat = alphaRow(edge, source: black)
precondition(flat[39] > 0 && flat[39] < 128 && flat[40] > 127 && flat[40] < 255)
precondition(flat[5] == 0 && flat[65] == 255)
print("Fine detail, source boundary and soft coverage checks passed")
// Ambiguous pixels on a plain background should respond to edge controls.
let uncertain = CIImage(color: CIColor(red: 0.5, green: 0.5, blue: 0.5)).cropped(to: testFrame)
let loose = alphaRow(uncertain, source: black, tighten: 0)
let tight = alphaRow(uncertain, source: black, tighten: 1)
precondition(loose[90] > tight[90])
print("Edge adjustment checks passed")
