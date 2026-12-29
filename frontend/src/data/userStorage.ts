import AsyncStorage from '@react-native-async-storage/async-storage'
import { emptyLedger, type UsersState } from '@/domain/models'
import { initialUsers, usersReducer, type UserAction } from '@/domain/users'
import { migrateLocal } from './legacy'
import { readLocalJson, writeLocalJson } from './localStore'
import { connected, loadRemote, persistRemote } from './userApi'

const activeKey = '@mimo/remote-user/v1'

export async function loadLocal(): Promise<UsersState> {
  const current = await readLocalJson()
  const raw = current ?? (await AsyncStorage.getItem('@mimo/users/v2'))
  if (raw !== null) {
    const saved: UsersState = JSON.parse(raw)
    const users = { ...saved, profiles: saved.profiles.map((p) => ({ ...emptyLedger(), ...p })) }
    if (current === null) await writeLocalJson(JSON.stringify(users))
    return users
  }
  const legacy = await AsyncStorage.getItem('@mimo/local-family/v1')
  if (!legacy) return initialUsers
  const users = migrateLocal(legacy)
  await writeLocalJson(JSON.stringify(users))
  return users
}

export async function loadUsers() {
  const users = connected
    ? await loadRemote(await AsyncStorage.getItem(activeKey))
    : await loadLocal()
  if (users.profiles.length && !users.profiles.some((p) => p.id === users.activeId))
    throw new Error('O usuário salvo está indisponível.')
  return users
}

export async function saveUsers(users: UsersState, action: UserAction) {
  const next = usersReducer(users, action)
  if (!connected) {
    await writeLocalJson(JSON.stringify(next))
    return next
  }
  const saved = await persistRemote(users, next, action)
  if (saved.activeId && saved.activeId !== users.activeId)
    await AsyncStorage.setItem(activeKey, saved.activeId).catch(() => undefined)
  return saved
}
