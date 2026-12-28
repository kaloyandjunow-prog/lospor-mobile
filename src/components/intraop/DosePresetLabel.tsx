import { Text } from "react-native"

/** A quick value, with an optional second line under it: "10 mL/kg". */
export function DosePresetLabel({ value, note, color }: { value: number; note?: string; color: string }) {
  return (
    <>
      <Text style={{ color, fontWeight: "700", fontSize: 18, textAlign: "center" }}>{value}</Text>
      {note ? <Text style={{ color, fontWeight: "600", fontSize: 12, textAlign: "center" }}>{note}</Text> : null}
    </>
  )
}
