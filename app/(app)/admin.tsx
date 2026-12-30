import { useCallback, useEffect, useState } from "react"
import { ActivityIndicator, FlatList, RefreshControl, Text, TouchableOpacity, View } from "react-native"
import { Stack } from "expo-router"
import { ApiError, apiFetch, apiJson } from "@/lib/api"
import { serverMessage } from "@/lib/server-message"
import { notify, confirmAction } from "@/lib/notify"
import { usePreferences } from "@/lib/preferences-context"
import { displayClinicalCode } from "@/lib/clinical-display"
import { ScreenState, WorkflowPill } from "@/components/clinical-ui"
import { colors, withAlpha, useThemeRefresh } from "@/theme/colors"

type Institution = { name?: string; city?: string }
type UserRow = {
  id: string
  email: string
  name?: string
  firstName?: string
  lastName?: string
  title?: string
  role?: string
  createdAt?: string
  institution?: Institution
}
type RoleRequest = {
  id: string
  requestedAt: string
  user: UserRow
}
type InstitutionRequest = {
  id: string
  requestedAt: string
  requestedInstitution: { id: string; name: string; city: string }
  user: UserRow
}
type AdminListItem =
  | { kind: "pending"; user: UserRow }
  | { kind: "request"; request: RoleRequest }
  | { kind: "user"; user: UserRow }
  | { kind: "move"; request: InstitutionRequest }
type Tab = "Registrations" | "HOD Requests" | "Departments" | "Users"

const TABS: Tab[] = ["Registrations", "HOD Requests", "Departments", "Users"]

function displayName(user: UserRow) {
  return [user.title, user.firstName || user.name, user.lastName].filter(Boolean).join(" ") || user.email
}

function instLabel(inst?: Institution) {
  return [inst?.name, inst?.city].filter(Boolean).join(" - ")
}

export default function AdminScreen() {
  const { t, tc, language } = usePreferences()
  const [tab, setTab] = useState<Tab>("Registrations")
  const [users, setUsers] = useState<UserRow[]>([])
  const [pendingUsers, setPendingUsers] = useState<UserRow[]>([])
  const [roleRequests, setRoleRequests] = useState<RoleRequest[]>([])
  const [moveRequests, setMoveRequests] = useState<InstitutionRequest[]>([])
  // A head of department is not an administrator but does decide who joins.
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [acting, setActing] = useState<string | null>(null)
  const [forbidden, setForbidden] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    try {
      setError(null)
      // Fetched independently rather than as one Promise.all. A head of
      // department gets 403 on the administrator lists, and failing the whole
      // load on that locked them out of the department queue — the one thing
      // they are entitled to decide.
      const optional = async <T,>(path: string): Promise<T | null> => {
        try {
          return await apiJson<T>(path)
        } catch (err) {
          if (err instanceof ApiError && err.status === 403) return null
          throw err
        }
      }
      const [approved, pending, requests, moves] = await Promise.all([
        optional<UserRow[]>("/api/admin/users"),
        optional<UserRow[]>("/api/admin/users?pending=true"),
        optional<RoleRequest[]>("/api/admin/role-requests"),
        optional<InstitutionRequest[]>("/api/admin/institution-requests"),
      ])
      // Only a visitor who can see nothing at all is refused.
      if (!approved && !moves) {
        setForbidden(true)
        setError(t("adminRequired"))
        return
      }
      setForbidden(false)
      setIsAdmin(Boolean(approved))
      setUsers(approved ?? [])
      setPendingUsers(pending ?? [])
      setRoleRequests(requests ?? [])
      setMoveRequests(moves ?? [])
      if (!approved) setTab("Departments")
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setForbidden(true)
        setError(t("adminRequired"))
      } else {
        setError(t("adminUnavailable"))
      }
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [t])

  useEffect(() => {
    load()
  }, [load])

  async function request(path: string, init: RequestInit, success: () => void) {
    setActing(path)
    try {
      const res = await apiFetch(path, init)
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(typeof body.error === "string" && body.error ? serverMessage(body.error) : "")
      }
      success()
    } catch (err) {
      notify(t("error"), err instanceof Error && err.message ? err.message : t("actionFailed"))
    } finally {
      setActing(null)
    }
  }

  function approvePending(user: UserRow) {
    request(`/api/admin/users/${user.id}/approve`, { method: "POST" }, () => {
      setPendingUsers((prev) => prev.filter((u) => u.id !== user.id))
      setUsers((prev) => [{ ...user, role: "MEMBER" }, ...prev])
    })
  }

  function rejectPending(user: UserRow) {
    void confirmAction(t("rejectRegistration"), `${t("deleteUserQuestion")} ${displayName(user)}`, { destructive: true, confirmLabel: t("reject"), cancelLabel: t("cancel") })
      .then(ok => {
        if (ok) request(`/api/admin/users/${user.id}`, { method: "DELETE" }, () => {
          setPendingUsers((prev) => prev.filter((u) => u.id !== user.id))
        })
      })
  }

  function handleRoleRequest(req: RoleRequest, action: "approve" | "reject") {
    request(`/api/admin/role-requests/${req.id}`, {
      method: "PATCH",
      body: JSON.stringify({ action }),
    }, () => {
      setRoleRequests((prev) => prev.filter((r) => r.id !== req.id))
      if (action === "approve") {
        setUsers((prev) => prev.map((u) => u.id === req.user.id ? { ...u, role: "HEAD_OF_DEPT" } : u))
      }
    })
  }

  function handleMoveRequest(req: InstitutionRequest, decision: "APPROVE" | "REJECT") {
    request(`/api/admin/institution-requests/${req.id}`, {
      method: "POST",
      body: JSON.stringify({ decision }),
    }, () => setMoveRequests((prev) => prev.filter((r) => r.id !== req.id)))
  }

  function changeRole(user: UserRow, role: "MEMBER" | "ANAESTHESIA_NURSE" | "ANAESTHESIA_SENIOR_NURSE" | "HEAD_OF_DEPT") {
    request(`/api/admin/users/${user.id}`, {
      method: "PATCH",
      body: JSON.stringify({ role }),
    }, () => setUsers((prev) => prev.map((u) => u.id === user.id ? { ...u, role } : u)))
  }

  const data: AdminListItem[] =
    tab === "Registrations" ? pendingUsers.map((user) => ({ kind: "pending" as const, user }))
    : tab === "HOD Requests" ? roleRequests.map((request) => ({ kind: "request" as const, request }))
    : tab === "Departments" ? moveRequests.map((request) => ({ kind: "move" as const, request }))
    : users.map((user) => ({ kind: "user" as const, user }))

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Stack.Screen options={{ title: t("departmentRequestQueue") }} />
        <ScreenState title={t("loadingAdmin")} loading />
      </View>
    )
  }

  if (forbidden || error) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Stack.Screen options={{ title: t("adminConsole") }} />
        <ScreenState title={forbidden ? t("adminOnly") : t("adminUnavailable")} message={error ?? undefined} action={t("retry")} onAction={() => load(true)} />
      </View>
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title: t(isAdmin ? "adminConsole" : "departmentRequestQueue") }} />
      <FlatList
        data={data}
        keyExtractor={(item) => item.kind === "request" || item.kind === "move" ? item.request.id : item.user.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primary} />}
        contentContainerStyle={{ padding: 20, paddingBottom: 60 }}
        ListHeaderComponent={
          <View style={{ marginBottom: 14 }}>
            <Text
              testID={isAdmin ? "admin-console-heading" : "department-queue-heading"}
              style={{ color: colors.textPrimary, fontSize: 22, fontWeight: "900" }}
            >
              {t(isAdmin ? "administration" : "departmentRequestQueue")}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 3, marginBottom: 12 }}>
              {t(isAdmin ? "adminSubtitle" : "departmentRequestQueueSub")}
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {(isAdmin ? TABS : (["Departments"] as Tab[])).map((item) => (
                <WorkflowPill
                  key={item}
                  testID={`admin-tab-${item.replace(/ /g, "-").toLowerCase()}`}
                  label={item === "Registrations" ? t("registrations") : item === "HOD Requests" ? t("hodRequests") : item === "Departments" ? t("departmentRequests") : t("users")}
                  selected={tab === item}
                  onPress={() => setTab(item)}
                />
              ))}
            </View>
          </View>
        }
        ListEmptyComponent={<ScreenState title={t("nothingPending")} message={tab === "Users" ? t("noApprovedUsers") : t("queueClear")} />}
        renderItem={({ item }) => {
          const user = item.kind === "request" || item.kind === "move" ? item.request.user : item.user
          const rowActing =
            item.kind === "request" || item.kind === "move"
              ? acting?.includes(item.request.id)
              : acting?.includes(user.id)
          return (
            <View style={{ backgroundColor: colors.surfaceRaised, borderRadius: 14, borderCurve: "continuous", borderWidth: 1, borderColor: colors.border, padding: 14, marginBottom: 10 }}>
              <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: "900" }}>{displayName(user)}</Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 3 }}>{user.email}</Text>
              <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 3 }}>{instLabel(user.institution) || t("noInstitution")}</Text>
              {item.kind === "user" ? <Text style={{ color: colors.primary, fontSize: 12, fontWeight: "800", marginTop: 6 }}>{displayClinicalCode("userRole", user.role, language)}</Text> : null}
              {item.kind === "request" ? <Text style={{ color: colors.warning, fontSize: 12, fontWeight: "800", marginTop: 6 }}>{t("requested")} {new Date(item.request.requestedAt).toLocaleDateString(language === "bg" ? "bg-BG" : "en-GB")}</Text> : null}
              {item.kind === "move" ? (
                <Text style={{ color: colors.primary, fontSize: 12, fontWeight: "800", marginTop: 6 }}>
                  {t("wantsToJoin")} {[item.request.requestedInstitution.name, item.request.requestedInstitution.city].filter(Boolean).join(" - ")}
                </Text>
              ) : null}

              <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
                {item.kind === "pending" ? (
                  <>
                    <AdminButton label={t("reject")} color={colors.danger} onPress={() => rejectPending(user)} disabled={!!rowActing} outline />
                    <AdminButton label={t("approve")} color={colors.success} onPress={() => approvePending(user)} disabled={!!rowActing} loading={!!rowActing} />
                  </>
                ) : item.kind === "request" ? (
                  <>
                    <AdminButton label={t("reject")} color={colors.danger} onPress={() => handleRoleRequest(item.request, "reject")} disabled={!!rowActing} outline />
                    <AdminButton label={t("approveHod")} color={colors.success} onPress={() => handleRoleRequest(item.request, "approve")} disabled={!!rowActing} loading={!!rowActing} />
                  </>
                ) : item.kind === "move" ? (
                  <>
                    <AdminButton label={t("reject")} color={colors.danger} onPress={() => handleMoveRequest(item.request, "REJECT")} disabled={!!rowActing} outline />
                    <AdminButton label={t("approve")} color={colors.success} onPress={() => handleMoveRequest(item.request, "APPROVE")} disabled={!!rowActing} loading={!!rowActing} />
                  </>
                ) : (
                  <>
                    {!(user.role === "ANAESTHESIA_NURSE" || user.role === "ANAESTHESIA_SENIOR_NURSE") ? (
                      <AdminButton label={t("member")} color={colors.primary} onPress={() => changeRole(user, "MEMBER")} disabled={user.role === "MEMBER" || !!rowActing} outline={user.role !== "MEMBER"} />
                    ) : null}
                    <AdminButton label={tc("dmNurseRole")} color={colors.primary} onPress={() => changeRole(user, "ANAESTHESIA_NURSE")} disabled={user.role === "ANAESTHESIA_NURSE" || !!rowActing} outline={user.role !== "ANAESTHESIA_NURSE"} />
                    <AdminButton label={tc("dmSeniorNurseRole")} color={colors.primary} onPress={() => changeRole(user, "ANAESTHESIA_SENIOR_NURSE")} disabled={user.role === "ANAESTHESIA_SENIOR_NURSE" || !!rowActing} outline={user.role !== "ANAESTHESIA_SENIOR_NURSE"} />
                    {!(user.role === "ANAESTHESIA_NURSE" || user.role === "ANAESTHESIA_SENIOR_NURSE") ? (
                      <AdminButton label={t("hod")} color={colors.warning} onPress={() => changeRole(user, "HEAD_OF_DEPT")} disabled={user.role === "HEAD_OF_DEPT" || !!rowActing} outline={user.role !== "HEAD_OF_DEPT"} />
                    ) : null}
                  </>
                )}
              </View>
            </View>
          )
        }}
      />
    </View>
  )
}

function AdminButton({ label, color, onPress, disabled, loading, outline }: { label: string; color: string; onPress: () => void; disabled?: boolean; loading?: boolean; outline?: boolean }) {
  useThemeRefresh()
  return (
    <TouchableOpacity accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={{
        flex: 1,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: color,
        backgroundColor: outline ? withAlpha(color, "14") : color,
        paddingVertical: 11,
        alignItems: "center",
        opacity: disabled ? 0.55 : 1,
        minHeight: 42,
        boxShadow: outline ? undefined : `0 8px 18px ${withAlpha(color, "22")}`,
      }}
    >
      {loading ? <ActivityIndicator size="small" color={outline ? color : colors.background} /> : (
        <Text style={{ color: outline ? color : colors.background, fontSize: 12, fontWeight: "900" }}>{label}</Text>
      )}
    </TouchableOpacity>
  )
}
