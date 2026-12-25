import { Text } from "react-native"
import { useShade } from "@/theme/shade"

/** What the search's number was refused for, on the sheets with no single dose box (gas, jet, shock). */
export function NotEnteredNote({ text }: { text?: string }) {
  const shade = useShade()
  return text ? <Text testID="not-entered" accessibilityRole="alert" style={{ color: shade("#fbbf24"), fontSize: 13, fontWeight: "700", marginBottom: 8 }}>{text}</Text> : null
}
