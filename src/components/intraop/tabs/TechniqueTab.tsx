import React from "react"
import { View, Text, TouchableOpacity, TextInput } from "react-native"
import type { ClinicalStringKey } from "@/lib/preferences-context"
import { useShade } from "@/theme/shade"
import { useIntraopHeaderScroll } from "../IntraopHeaderCollapse"
import { OverflowCueScrollView } from "../OverflowCueScrollView"

type TechniqueNode = { v: string; label: string; isOther?: boolean; children?: TechniqueNode[] }

export function TechniqueTab({
  techPath, setTechPath, techniqueTree, techniques, setTechniques, saveTechniques,
  techniqueColor, techniqueLabel, otherTechText, setOtherTechText, tc, smart, warnings,
}: {
  techPath: string[]
  setTechPath: (updater: (p: string[]) => string[]) => void
  techniqueTree: TechniqueNode[]
  techniques: string[]
  setTechniques: (next: string[]) => void
  saveTechniques: (next: string[]) => void
  techniqueColor: (v: string) => string
  techniqueLabel: (v: string) => string
  otherTechText: string
  setOtherTechText: (v: string) => void
  tc: (key: ClinicalStringKey) => string
  /** Smart selection (10.2.0). Without it this is the Legacy tab, the list you drill down through. */
  smart?: React.ReactNode
  /** What the chosen techniques warn about in this patient; Smart selection shows its own. */
  warnings?: React.ReactNode
}) {
  const shade = useShade()
  const { onScroll, scrollEventThrottle } = useIntraopHeaderScroll()
  if (smart) return <OverflowCueScrollView style={{ flex:1 }} scrollViewStyle={{ flex:1 }} contentContainerStyle={{ padding:14, paddingBottom:40 }} onScroll={onScroll} scrollEventThrottle={scrollEventThrottle}>{smart}</OverflowCueScrollView>
  // Current nodes to display — drill down through techPath
  let currentNodes: TechniqueNode[] = techniqueTree
  const breadcrumbs: TechniqueNode[] = []
  for (const code of techPath) {
    const node = currentNodes.find(n => n.v === code)
    if (!node) break
    breadcrumbs.push(node)
    currentNodes = node.children ?? []
  }
  const showOtherInput = techPath[techPath.length - 1] === "OTHER"

  return (
    <View style={{ flex:1 }}>
      {warnings}
      {/* Selected chips */}
      {techniques.length > 0 && (
        <View style={{ paddingHorizontal:14, paddingTop:12, paddingBottom:10,
          borderBottomWidth:1, borderBottomColor:shade("#1e2d40") }}>
          <Text style={{ color:shade("#64748b"), fontSize:12, fontWeight:"700",
            letterSpacing:1.1, textTransform:"uppercase", marginBottom:8 }}>{tc("techniqueInUse")}</Text>
          <View style={{ flexDirection:"row", flexWrap:"wrap", gap:7 }}>
            {techniques.map(t => {
              const col = techniqueColor(t)
              return (
                <TouchableOpacity accessibilityRole="button" key={t} onPress={() => {
                  const next = techniques.filter(x => x !== t)
                  setTechniques(next); saveTechniques(next)
                }} style={{
                  flexDirection:"row", alignItems:"center", gap:6,
                  paddingHorizontal:11, paddingVertical:7, borderRadius:10,
                  backgroundColor: col + "20", borderWidth:1, borderColor: col + "55",
                }}>
                  <Text style={{ color: col, fontSize:12, fontWeight:"700" }}>
                    {techniqueLabel(t)}
                  </Text>
                  <Text style={{ color: col + "aa", fontSize:13, fontWeight:"300" }}>×</Text>
                </TouchableOpacity>
              )
            })}
          </View>
        </View>
      )}

      {/* Breadcrumb */}
      {breadcrumbs.length > 0 && (
        <View style={{ flexDirection:"row", alignItems:"center", gap:0,
          paddingHorizontal:14, paddingVertical:10, borderBottomWidth:1, borderBottomColor:shade("#1a2030") }}>
          <TouchableOpacity accessibilityRole="button" onPress={() => setTechPath(() => [])} style={{ paddingRight:6 }}>
            <Text style={{ color:shade("#475569"), fontSize:12 }}>{tc("techniqueAll")}</Text>
          </TouchableOpacity>
          {breadcrumbs.map((b, i) => (
            <React.Fragment key={b.v}>
              <Text style={{ color:shade("#2a3a4a"), fontSize:12 }}> › </Text>
              <TouchableOpacity accessibilityRole="button" onPress={() => setTechPath(p => p.slice(0, i + 1))}>
                <Text style={{ color: i === breadcrumbs.length - 1 ? shade("#94a3b8") : shade("#475569"), fontSize:12 }}>{b.label}</Text>
              </TouchableOpacity>
            </React.Fragment>
          ))}
        </View>
      )}

      <OverflowCueScrollView style={{ flex:1 }} scrollViewStyle={{ flex:1 }} contentContainerStyle={{ padding:14, paddingBottom:40 }} onScroll={onScroll} scrollEventThrottle={scrollEventThrottle}>
        {/* Back button */}
        {techPath.length > 0 && !showOtherInput && (
          <TouchableOpacity accessibilityRole="button" onPress={() => setTechPath(p => p.slice(0, -1))}
            style={{ flexDirection:"row", alignItems:"center", gap:6, marginBottom:14,
              paddingVertical:8 }}>
            <Text style={{ color:shade("#3b82f6"), fontSize:13, fontWeight:"600" }}>{tc("back")}</Text>
          </TouchableOpacity>
        )}

        {/* Other free-text input */}
        {showOtherInput ? (
          <View>
            <Text style={{ color:shade("#94a3b8"), fontSize:12, marginBottom:10 }}>
              {tc("describeTechnique")}
            </Text>
            <TextInput
              style={{ backgroundColor:shade("#111111"), color:shade("#f8fafc"), borderRadius:10,
                padding:12, fontSize:14, borderWidth:1, borderColor:shade("#2a3a4a") }}
              placeholder={tc("techniqueExample")}
              placeholderTextColor={shade("#475569")}
              value={otherTechText}
              onChangeText={setOtherTechText}
              autoFocus
            />
            <TouchableOpacity accessibilityRole="button"
              onPress={() => {
                if (!otherTechText.trim()) return
                const code = `OTHER:${otherTechText.trim()}`
                if (!techniques.includes(code)) {
                  const next = [...techniques, code]
                  setTechniques(next); saveTechniques(next)
                }
                setOtherTechText(""); setTechPath(() => [])
              }}
              style={{ marginTop:12, borderRadius:10, paddingVertical:13, alignItems:"center",
                backgroundColor:shade("#1e2d40"), borderWidth:1, borderColor:shade("#64748b44") }}>
              <Text style={{ color:shade("#94a3b8"), fontWeight:"700", fontSize:14 }}>{tc("addTechnique")}</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" onPress={() => { setOtherTechText(""); setTechPath(() => []) }}
              style={{ marginTop:8, paddingVertical:10, alignItems:"center" }}>
              <Text style={{ color:shade("#475569"), fontSize:13 }}>{tc("cancelLabel")}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={{ gap:8 }}>
            {currentNodes.map(node => {
              const isLeaf = !node.children || node.children.length === 0
              const isSelected = isLeaf && techniques.includes(node.v)
              const col = techniqueColor(node.v)
              return (
                <TouchableOpacity accessibilityRole="button"
                  key={node.v}
                  onPress={() => {
                    if (node.isOther) { setTechPath(p => [...p, node.v]); return }
                    if (isLeaf) {
                      const next = isSelected
                        ? techniques.filter(x => x !== node.v)
                        : [...techniques, node.v]
                      setTechniques(next); saveTechniques(next)
                    } else {
                      setTechPath(p => [...p, node.v])
                    }
                  }}
                  style={{
                    flexDirection:"row", alignItems:"center",
                    paddingHorizontal:14, paddingVertical:13, borderRadius:12,
                    backgroundColor: isSelected ? col + "20" : shade("#111111"),
                    borderWidth:1, borderColor: isSelected ? col + "66" : shade("#1e2d40"),
                  }}
                >
                  <View style={{ flex:1 }}>
                    <Text style={{ color: isSelected ? col : shade("#e2e8f0"),
                      fontSize:14, fontWeight: isSelected ? "700" : "500" }}>
                      {node.label}
                    </Text>
                  </View>
                  {isSelected && (
                    <Text style={{ color: col, fontSize:16, marginRight:4 }}>✓</Text>
                  )}
                  {!isLeaf && (
                    <Text style={{ color:shade("#475569"), fontSize:16 }}>›</Text>
                  )}
                </TouchableOpacity>
              )
            })}
          </View>
        )}
      </OverflowCueScrollView>
      {/* Gas settings (FGF/carrier gas/FiO2) moved to its own timetable row —
          see the Gas Settings vertical lane, gated by the same GA-technique
          visibility this tab used to gate the old static fields with. */}
    </View>
  )
}
