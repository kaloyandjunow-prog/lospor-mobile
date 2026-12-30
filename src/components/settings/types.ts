import type { Institution } from "@/components/SettingsPickers"

export type ProfileData = {
  id?: string
  firstName?: string | null
  lastName?: string | null
  title?: string | null
  role?: string | null
  institution?: Institution | null
}
