// Kohteen irrotus taustasta macOS Visionilla (sama kuin Kuvat-sovelluksen "Kopioi kohde").
// Käyttö: swift tools/cutout.swift <syöte> <tuloste.png>   (macOS 14+, ei asennuksia)
// Tuloste on läpinäkyvä PNG, jossa on vain etualan kohde (ihminen). Virhe: koodi 1 ja syy stderr:iin.
import Foundation
import Vision
import CoreImage
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count == 3 else { FileHandle.standardError.write("käyttö: cutout <syöte> <tuloste.png>\n".data(using: .utf8)!); exit(2) }
let inURL = URL(fileURLWithPath: args[1]), outURL = URL(fileURLWithPath: args[2])
guard let src = CGImageSourceCreateWithURL(inURL as CFURL, nil), let cg = CGImageSourceCreateImageAtIndex(src, 0, nil) else {
  FileHandle.standardError.write("kuvaa ei voi avata\n".data(using: .utf8)!); exit(1)
}
let req = VNGenerateForegroundInstanceMaskRequest()
let handler = VNImageRequestHandler(cgImage: cg, options: [:])
do {
  try handler.perform([req])
  guard let obs = req.results?.first, !obs.allInstances.isEmpty else { FileHandle.standardError.write("ei kohdetta\n".data(using: .utf8)!); exit(1) }
  let buf = try obs.generateMaskedImage(ofInstances: obs.allInstances, from: handler, croppedToInstancesExtent: false)
  let ci = CIImage(cvPixelBuffer: buf), ctx = CIContext()
  guard let outCG = ctx.createCGImage(ci, from: ci.extent),
        let dst = CGImageDestinationCreateWithURL(outURL as CFURL, UTType.png.identifier as CFString, 1, nil) else { exit(1) }
  CGImageDestinationAddImage(dst, outCG, nil)
  if !CGImageDestinationFinalize(dst) { exit(1) }
} catch {
  FileHandle.standardError.write("\(error.localizedDescription)\n".data(using: .utf8)!); exit(1)
}
