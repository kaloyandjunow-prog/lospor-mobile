/**
 * Reading a QR code from the back camera in the browser (10.17.0, the patient questionnaire). The phone's own reader
 * (BarcodeDetector, Android Chrome) when it has one; otherwise jsQR on the picture, loaded only then. Nothing leaves
 * the phone: the picture is read where it is taken.
 */
export type QrCameraStop = () => void
export type QrCameraFailure = "unsupported" | "denied"

type Detector = { detect: (source: CanvasImageSource) => Promise<Array<{ rawValue?: string }>> }
type DetectorClass = new (options: { formats: string[] }) => Detector

/** The largest side a frame is read at: enough for a dense code on a phone screen, quick on a slow phone. */
const MAX_SIDE = 960
const EVERY_MS = 180

export async function startQrCamera(
  host: HTMLElement,
  onText: (text: string) => void,
  onFailure: (reason: QrCameraFailure) => void,
): Promise<QrCameraStop> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    onFailure("unsupported")
    return () => {}
  }
  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
  } catch {
    onFailure("denied")
    return () => {}
  }
  const video = document.createElement("video")
  video.setAttribute("playsinline", "true")
  video.muted = true
  video.srcObject = stream
  Object.assign(video.style, { width: "100%", height: "100%", objectFit: "cover" })
  host.appendChild(video)
  void video.play().catch(() => {})

  const Native = (globalThis as { BarcodeDetector?: DetectorClass }).BarcodeDetector
  let detector: Detector | null = null
  if (Native) {
    try { detector = new Native({ formats: ["qr_code"] }) } catch { detector = null }
  }
  let decode: ((data: Uint8ClampedArray, width: number, height: number) => { data: string } | null) | null = null
  const canvas = document.createElement("canvas")
  const context = canvas.getContext("2d", { willReadFrequently: true })

  let stopped = false
  let timer: ReturnType<typeof setTimeout> | null = null
  const read = async (): Promise<string | null> => {
    if (video.readyState < 2 || !video.videoWidth) return null
    if (detector) {
      try {
        const found = await detector.detect(video)
        if (found[0]?.rawValue) return found[0].rawValue
        return null
      } catch {
        detector = null
      }
    }
    if (!context) return null
    if (!decode) decode = (await import("jsqr")).default as never
    const scale = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight))
    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    const image = context.getImageData(0, 0, canvas.width, canvas.height)
    return decode!(image.data, image.width, image.height)?.data ?? null
  }
  const tick = async () => {
    if (stopped) return
    const text = await read().catch(() => null)
    if (stopped) return
    if (text) onText(text)
    timer = setTimeout(() => { void tick() }, EVERY_MS)
  }
  void tick()

  return () => {
    stopped = true
    if (timer) clearTimeout(timer)
    for (const track of stream.getTracks()) track.stop()
    video.srcObject = null
    video.remove()
  }
}
