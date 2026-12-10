import { Modal, type ModalProps } from "react-native"
import { useBackLayer } from "@/lib/back-layers"

/**
 * React Native's Modal, closed by the phone's Back button (10.13.0): while it shows, Back calls its `onRequestClose`
 * instead of leaving the screen. Every popup in the app is drawn with it.
 */
export function AppModal(props: ModalProps) {
  const { visible = true, onRequestClose } = props
  useBackLayer(visible, onRequestClose ? () => onRequestClose(undefined as never) : undefined)
  return <Modal {...props} />
}
