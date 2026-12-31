import { Platform } from "react-native"
import { cropPixels, type CropFrame } from "@/lib/crop-frame"

/** How long the app waits for a scan: a little over the server's own 60 s, so its reason is what is shown. */
export const SCAN_TIMEOUT_MS = 65_000

export type ScanImageAsset = {
  uri: string
  base64?: string | null
  mimeType?: string | null
  file?: Blob | null
}

function readBlobAsBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      const result = reader.result
      resolve(typeof result === "string" ? result.split(",")[1] ?? "" : "")
    }
    reader.onerror = () => reject(new Error("Could not read the captured image."))
    reader.readAsDataURL(blob)
  })
}

// Prepares a camera/gallery image for an AI scan (the monitor, and since
// 10.4.1 the lab report): native platforms pass through the already-captured
// base64; web re-encodes via canvas to keep the payload under the API's size
// limit.
/**
 * On the web the photo is drawn through a canvas: the browser applies the
 * phone's EXIF turn while decoding, so the pixels sent are upright and carry no
 * EXIF (no location). The AI provider ignores the turn tag; a lab report sent
 * as stored was read at 90 degrees, its values on the wrong rows (10.4.1).
 * A lab report needs more pixels than a monitor: small print, many rows.
 * With a `crop`, only the framed part is drawn, so nothing outside it is sent. Native ignores it: there the picker
 * has its own crop step.
 */
export async function prepareVitalsScanImage(
  asset: ScanImageAsset,
  { maxDimension = 1600, quality = 0.72, crop = { x: 0, y: 0, width: 1, height: 1 } }: { maxDimension?: number; quality?: number; crop?: CropFrame } = {},
): Promise<{ image: string; mimeType: string }> {
  if (Platform.OS !== "web") {
    if (asset.base64) {
      return { image: asset.base64, mimeType: asset.mimeType || "image/jpeg" }
    }
    const response = await fetch(asset.uri)
    const blob = await response.blob()
    return { image: await readBlobAsBase64(blob), mimeType: blob.type || asset.mimeType || "image/jpeg" }
  }

  const sourceBlob = asset.file instanceof Blob
    ? asset.file
    : await fetch(asset.uri).then(response => response.blob())
  const objectUrl = URL.createObjectURL(sourceBlob)

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image()
      element.onload = () => resolve(element)
      element.onerror = () => reject(new Error("Could not decode the captured image."))
      element.src = objectUrl
    })
    const cut = cropPixels(crop, image.naturalWidth, image.naturalHeight, maxDimension)
    const canvas = document.createElement("canvas")
    canvas.width = cut.outWidth
    canvas.height = cut.outHeight
    const context = canvas.getContext("2d")
    if (!context) throw new Error("Image compression is not available in this browser.")
    context.drawImage(image, cut.x, cut.y, cut.width, cut.height, 0, 0, cut.outWidth, cut.outHeight)
    return {
      image: canvas.toDataURL("image/jpeg", quality).split(",")[1] ?? "",
      mimeType: "image/jpeg",
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

// Lazy require — expo-image-picker needs a full native build; gracefully degrade.
export function getImagePicker() {
  try { return require("expo-image-picker") } catch { return null }
}
