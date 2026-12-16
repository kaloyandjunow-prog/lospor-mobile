import { Modal, View, type ModalProps } from "react-native"
import { useBackLayer } from "@/lib/back-layers"
import { useKeyboardInset } from "@/lib/keyboard-inset"

/**
 * React Native's Modal, closed by the phone's Back button (10.13.0): while it shows, Back calls its `onRequestClose`
 * instead of leaving the screen. Every popup in the app is drawn with it.
 */
export function AppModal(props: ModalProps) {
  const { visible = true, onRequestClose } = props
  useBackLayer(visible, onRequestClose ? () => onRequestClose(undefined as never) : undefined)
  // In the PWA the popup stops at the top of the on-screen keyboard (10.16): a sheet sits on it, its list scrolls above it.
  // The wrapper is always there: adding it only while the keyboard showed rebuilt the popup, and the field lost its focus.
  const keyboard = useKeyboardInset()
  return <Modal {...props}><View style={{ flex: 1, paddingBottom: keyboard }}>{props.children}</View></Modal>
}
