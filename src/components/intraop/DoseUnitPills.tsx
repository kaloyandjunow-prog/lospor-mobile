import { Text, TouchableOpacity, View } from "react-native"
import { useShade } from "@/theme/shade"

/** The units a dose can be entered in, when there is more than one. */
export function DoseUnitPills({ units, unit, color, onChange }: { units?: string[]; unit?: string; color: string; onChange?: (unit: string) => void }) {
  const shade = useShade()
  if (!units || units.length < 2) return null
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
      {units.map(u => (
        <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: unit === u }} key={u} onPress={() => onChange?.(u)}
          style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8,
            backgroundColor: unit === u ? color : color + "1a", borderWidth: 1, borderColor: color + "55" }}>
          <Text style={{ color: unit === u ? shade("#fff") : color, fontWeight: "700" }}>{u}</Text>
        </TouchableOpacity>
      ))}
    </View>
  )
}
