import { useEffect, useRef, useState } from "react"
import { ActivityIndicator, Image, Pressable, Text, View, type GestureResponderEvent, type ViewStyle } from "react-native"
import { AppModal as Modal } from "@/components/AppModal"
import { cropPartAt, dragCropFrame, START_FRAME, type CropFrame, type CropPart } from "@/lib/crop-frame"
import { usePreferences } from "@/lib/preferences-context"
import { colors, useShade } from "@/theme/colors"

const SHADE = "rgba(0,0,0,0.62)"
const HANDLE = "#60a5fa"
/** The browser would scroll or zoom the page with the finger that drags the frame. */
const NO_SCROLL = { touchAction: "none" } as unknown as ViewStyle

/**
 * The photo of a lab report before anything is sent (PWA): the clinician frames
 * the results, and only what is inside the frame leaves the phone. The patient's
 * name and EGN are printed on the page and nothing can redact them in an image.
 */
export function LabPhotoCrop({ uri, taken, sending, error, onSend, onReplace, onClose }: {
  /** Give each photo its own `key`, so its frame starts afresh. */
  uri: string
  /** Taken with the camera, so replacing it means taking it again. */
  taken: boolean
  sending: boolean
  error: string | null
  onSend: (frame: CropFrame) => void
  onReplace: () => void
  onClose: () => void
}) {
  const shade = useShade()
  const { tc } = usePreferences()
  const [photo, setPhoto] = useState<{ width: number; height: number } | "unreadable" | null>(null)
  const [room, setRoom] = useState<{ width: number; height: number } | null>(null)
  const [frame, setFrame] = useState<CropFrame>(START_FRAME)
  const drag = useRef<{ part: CropPart; from: CropFrame; x: number; y: number } | null>(null)

  useEffect(() => {
    let live = true
    Image.getSize(
      uri,
      (width, height) => { if (live) setPhoto(width > 0 && height > 0 ? { width, height } : "unreadable") },
      () => { if (live) setPhoto("unreadable") },
    )
    return () => { live = false }
  }, [uri])

  const readable = photo && photo !== "unreadable" ? photo : null
  const scale = readable && room ? Math.min(room.width / readable.width, room.height / readable.height) : 0
  const size = readable && scale > 0 ? { width: readable.width * scale, height: readable.height * scale } : null

  function grab(event: GestureResponderEvent) {
    if (!size || sending) return
    const { locationX, locationY, pageX, pageY } = event.nativeEvent
    const part = cropPartAt(locationX / size.width, locationY / size.height, frame, size)
    drag.current = part ? { part, from: frame, x: pageX, y: pageY } : null
  }

  function pull(event: GestureResponderEvent) {
    const held = drag.current
    if (!held || !size) return
    const { pageX, pageY } = event.nativeEvent
    setFrame(dragCropFrame(held.from, held.part, (pageX - held.x) / size.width, (pageY - held.y) / size.height))
  }

  function release() { drag.current = null }

  const box = size ? {
    left: frame.x * size.width, top: frame.y * size.height,
    width: frame.width * size.width, height: frame.height * size.height,
  } : null
  const message = error ?? (photo === "unreadable" ? tc("aiScanImageFormat") : null)
  const canSend = !sending && !!size

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.background, padding: 16, gap: 10 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <Text style={{ flex: 1, color: colors.textPrimary, fontSize: 20, fontWeight: "900" }}>{tc("lspCropTitle")}</Text>
          <Pressable accessibilityRole="button" onPress={onClose} hitSlop={10}>
            <Text style={{ color: colors.textSecondary, fontSize: 15, fontWeight: "800" }}>{tc("lspClose")}</Text>
          </Pressable>
        </View>
        <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 18 }}>{tc("lspCropHint")}</Text>

        <View
          testID="lab-crop-room"
          onLayout={({ nativeEvent: { layout } }) => setRoom({ width: layout.width, height: layout.height })}
          style={{ flex: 1, minHeight: 0, alignItems: "center", justifyContent: "center", overflow: "hidden" }}
        >
          {size && box ? (
            <View
              testID="lab-crop-surface"
              accessibilityLabel={tc("lspCropFrame")}
              onStartShouldSetResponder={() => true}
              onMoveShouldSetResponder={() => true}
              onResponderTerminationRequest={() => false}
              onResponderGrant={grab}
              onResponderMove={pull}
              onResponderRelease={release}
              onResponderTerminate={release}
              style={[{ width: size.width, height: size.height, overflow: "hidden" }, NO_SCROLL]}
            >
              <View style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, pointerEvents: "none" }}>
                <Image source={{ uri }} resizeMode="stretch" style={{ width: size.width, height: size.height }} />
                <View style={{ position: "absolute", left: 0, right: 0, top: 0, height: box.top, backgroundColor: SHADE }} />
                <View style={{ position: "absolute", left: 0, right: 0, top: box.top + box.height, bottom: 0, backgroundColor: SHADE }} />
                <View style={{ position: "absolute", left: 0, width: box.left, top: box.top, height: box.height, backgroundColor: SHADE }} />
                <View style={{ position: "absolute", left: box.left + box.width, right: 0, top: box.top, height: box.height, backgroundColor: SHADE }} />
                <View testID="lab-crop-frame" style={{ position: "absolute", ...box, borderWidth: 1, borderColor: shade("#fff") }}>
                  <View style={{ position: "absolute", left: 0, top: 0, width: 26, height: 26, borderColor: HANDLE, borderLeftWidth: 4, borderTopWidth: 4 }} />
                  <View style={{ position: "absolute", right: 0, top: 0, width: 26, height: 26, borderColor: HANDLE, borderRightWidth: 4, borderTopWidth: 4 }} />
                  <View style={{ position: "absolute", left: 0, bottom: 0, width: 26, height: 26, borderColor: HANDLE, borderLeftWidth: 4, borderBottomWidth: 4 }} />
                  <View style={{ position: "absolute", right: 0, bottom: 0, width: 26, height: 26, borderColor: HANDLE, borderRightWidth: 4, borderBottomWidth: 4 }} />
                </View>
              </View>
            </View>
          ) : photo === null ? <ActivityIndicator color={colors.primary} /> : null}
        </View>

        {message ? <Text accessibilityRole="alert" style={{ color: colors.danger, fontSize: 13, lineHeight: 18, fontWeight: "700" }}>{message}</Text> : null}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pressable accessibilityRole="button" disabled={sending} onPress={onReplace}
            style={{ flex: 1, borderRadius: 14, borderCurve: "continuous", borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingVertical: 14, alignItems: "center", opacity: sending ? 0.5 : 1 }}>
            <Text style={{ color: colors.textSecondary, fontSize: 15, fontWeight: "900" }}>{tc(taken ? "lspCropRetake" : "lspCropAnother")}</Text>
          </Pressable>
          <Pressable testID="lab-crop-send" accessibilityRole="button" disabled={!canSend} onPress={() => onSend(frame)}
            style={{ flex: 1, flexDirection: "row", gap: 8, justifyContent: "center", borderRadius: 14, borderCurve: "continuous", backgroundColor: colors.primary, paddingVertical: 14, alignItems: "center", opacity: canSend ? 1 : 0.6 }}>
            {sending ? <ActivityIndicator color={shade("#fff")} /> : null}
            <Text style={{ color: shade("#fff"), fontSize: 15, fontWeight: "900" }}>{tc(sending ? "lspReadingReport" : "lspCropSend")}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  )
}
