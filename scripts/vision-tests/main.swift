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
