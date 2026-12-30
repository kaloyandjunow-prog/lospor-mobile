import { useState } from "react"
import { Text, TextInput, TouchableOpacity, View } from "react-native"
import { useCurrentDrugColors } from "@/lib/drug-colors"
import { displayClinicalCode } from "@/lib/clinical-display"
import { usePreferences } from "@/lib/preferences-context"
import type { ScenarioGroup } from "@lospor/core"
import { MedicationPickerPill } from "@/components/intraop/MedicationPickerPill"
import type { SearchOnlyMedicationOption } from "@/lib/hidden-clinical-options"
import type { ClinicalStringKey } from "@/lib/preferences-context"
import { useShade } from "@/theme/shade"
import { OverflowCueScrollView } from "./OverflowCueScrollView"

export type InfusionPickerOption = { name: string; unit: string; color: string; group?: string }
export type InfusionPickerResult = InfusionPickerOption & {
  searchOnly: SearchOnlyMedicationOption | null
}
export type InfusionPickerMode = "home" | "favourites" | "scenario" | "browse"

type ScenarioRow = {
  entry: { label: string; canonical: string }
  drug: InfusionPickerOption
}

export function InfusionPickerMenu({
  mode,
  scenario,
  query,
  filtered,
  scenarioItems,
  favouriteItems,
  routineScenarios,
  infusionLabel,
  scenarioLabel,
  tc,
  onBackHome,
  onQueryChange,
  onSelectRoutine,
  onSelectSearchOnly,
  onOpenFavourites,
  onOpenScenario,
  onOpenBrowse,
}: {
  mode: InfusionPickerMode
  scenario: ScenarioGroup | null
  query: string
  filtered: InfusionPickerResult[]
  scenarioItems: ScenarioRow[]
  favouriteItems: InfusionPickerOption[]
  routineScenarios: ScenarioGroup[]
  infusionLabel: (name: string) => string
  scenarioLabel: (group: ScenarioGroup) => string
  tc: (key: ClinicalStringKey) => string
  onBackHome: () => void
  onQueryChange: (query: string) => void
  onSelectRoutine: (drug: InfusionPickerOption) => void
  onSelectSearchOnly: (drug: SearchOnlyMedicationOption) => void
  onOpenFavourites: () => void
  onOpenScenario: (group: ScenarioGroup) => void
  onOpenBrowse: () => void
}) {
  const shade = useShade()
  const { language } = usePreferences()
  // Browsing opens on the groups (as drugs do); a group then lists its infusions.
  const [openGroup, setOpenGroup] = useState<string | null>(null)
  const groupOf = (drug: InfusionPickerOption) => drug.group ?? "Other"
  const groupLabel = (group: string) => displayClinicalCode("optionGroup", group, language, { label: group })
  // The group's colour, the hospital's own if it chose one (10.0.0).
  const groupColor = useCurrentDrugColors().group
  if (mode === "scenario" && scenario) {
    return (
      <OverflowCueScrollView>
        <TouchableOpacity accessibilityRole="button" onPress={onBackHome} style={{ marginBottom:14 }}>
          <Text style={{ color:shade("#94a3b8"), fontSize:13 }}>{tc("back")}</Text>
        </TouchableOpacity>
        <View style={{ flexDirection:"row", flexWrap:"wrap", gap:10 }}>
          {scenarioItems.map(({ entry, drug }) => (
            <MedicationPickerPill
              key={entry.canonical}
              label={infusionLabel(entry.canonical)}
              sublabel={drug.unit}
              color={scenario.color}
              onPress={() => onSelectRoutine(drug)}
            />
          ))}
        </View>
      </OverflowCueScrollView>
    )
  }

  if (mode === "favourites") {
    return (
      <OverflowCueScrollView>
        <TouchableOpacity accessibilityRole="button" onPress={onBackHome} style={{ marginBottom:14 }}>
          <Text style={{ color:shade("#94a3b8"), fontSize:13 }}>{tc("back")}</Text>
        </TouchableOpacity>
        {favouriteItems.length === 0 ? (
          <Text style={{ color:shade("#64748b"), fontSize:13, lineHeight:18 }}>{tc("dsChooseFavourites")}</Text>
        ) : (
          <View style={{ flexDirection:"row", flexWrap:"wrap", gap:10 }}>
            {favouriteItems.map(drug => (
              <MedicationPickerPill
                key={drug.name}
                label={infusionLabel(drug.name)}
                sublabel={drug.unit}
                color={drug.color}
                onPress={() => onSelectRoutine(drug)}
              />
            ))}
          </View>
        )}
      </OverflowCueScrollView>
    )
  }

  if (mode === "browse") {
    return (
      <OverflowCueScrollView>
        <TouchableOpacity accessibilityRole="button" onPress={() => openGroup && !query.trim() ? setOpenGroup(null) : (setOpenGroup(null), onBackHome())} style={{ marginBottom:14 }}>
          <Text style={{ color:shade("#94a3b8"), fontSize:13 }}>{tc("back")}</Text>
        </TouchableOpacity>
        {/* The field and its results: the PWA places the whole box above the keyboard (centre-field.ts). */}
        <View {...({ dataSet: { searchField: "true" } } as object)}>
        <TextInput returnKeyType="search"
          testID="infusion-search-input"
          value={query}
          onChangeText={onQueryChange}
          placeholder={tc("dsSearchInfusions")}
          placeholderTextColor={shade("#475569")}
          style={{ backgroundColor:shade("#111820"), color:shade("#e2e8f0"), borderRadius:10, paddingHorizontal:12, paddingVertical:10,
            borderWidth:1, borderColor:shade("#1e2d40"), marginBottom:14 }}
        />
        <View style={{ flexDirection:"row", flexWrap:"wrap", gap:10 }}>
          {query.trim() || openGroup ? filtered
            .filter(drug => query.trim() || groupOf(drug) === openGroup)
            .map(drug => (
              <MedicationPickerPill
                key={drug.name}
                label={infusionLabel(drug.name)}
                sublabel={drug.searchOnly
                  ? `${drug.unit} · ${tc("dsSearchOnlyManualBadge")}`
                  : drug.unit}
                color={drug.color}
                onPress={() => drug.searchOnly
                  ? onSelectSearchOnly(drug.searchOnly)
                  : onSelectRoutine(drug)}
              />
            )) : [...new Set(filtered.map(groupOf))].map(group => (
              <MedicationPickerPill
                key={group}
                label={groupLabel(group)}
                sublabel={`${filtered.filter(drug => groupOf(drug) === group).length} ${tc("dsInfusionCountLabel")}`}
                color={groupColor(group)}
                onPress={() => setOpenGroup(group)}
              />
            ))}
        </View>
        </View>
      </OverflowCueScrollView>
    )
  }

  return (
    <OverflowCueScrollView>
      <View style={{ flexDirection:"row", flexWrap:"wrap", gap:10, marginBottom:16 }}>
        <MedicationPickerPill
          label={tc("dsFavourites")}
          sublabel={`${favouriteItems.length || 0} ${tc("dsSelected")}`}
          color={shade("#38bdf8")}
          onPress={onOpenFavourites}
          wide
        />
      </View>
      <View style={{ flexDirection:"row", flexWrap:"wrap", gap:10 }}>
        {routineScenarios.map(group => (
          <MedicationPickerPill
            key={group.key}
            label={scenarioLabel(group)}
            sublabel={group.items.slice(0, 2).map(item => infusionLabel(item.canonical)).join(", ")}
            color={group.color}
            onPress={() => onOpenScenario(group)}
          />
        ))}
      </View>
      <View style={{ marginTop:18 }}>
        <MedicationPickerPill
          label={tc("dsBrowseAllInfusions")}
          sublabel={tc("dsSearchCanonicalList")}
          color={shade("#64748b")}
          onPress={onOpenBrowse}
          wide
        />
      </View>
    </OverflowCueScrollView>
  )
}
