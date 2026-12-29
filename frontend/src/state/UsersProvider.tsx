import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react'
import { ActivityIndicator, Button, StyleSheet, Text, View } from 'react-native'
import type { UserAction } from '@/domain/users'
import type { UsersState } from '@/domain/models'
import { loadUsers, saveUsers } from '@/data/userStorage'
import { connected } from '@/data/userApi'

interface UsersStore {
  users: UsersState
  dispatch: (action: UserAction) => Promise<boolean>
  warning: string
  saving: boolean
}

const Context = createContext<UsersStore | null>(null)

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && !(error instanceof TypeError) && error.name !== 'AbortError'
    ? error.message
    : fallback
}

export function useUsers() {
  const store = useContext(Context)
  if (!store) throw new Error('UsersProvider ausente')
  return store
}

export function UsersProvider({ children }: PropsWithChildren) {
  const [users, setUsers] = useState<UsersState>()
  const [attempt, setAttempt] = useState(0)
  const [warning, setWarning] = useState('')
  const [saving, setSaving] = useState(false)
  const pending = useRef(false)

  useEffect(() => {
    let active = true
    loadUsers()
      .then((data) => {
        if (active) setUsers(data)
      })
      .catch((error) => {
        if (!active) return
        if (!connected) return setWarning('Não foi possível ler os dados locais.')
        setWarning(
          errorMessage(
            error,
            'Não foi possível abrir o memimei. Confira a API e a conexão com o banco.',
          ),
        )
      })
    return () => {
      active = false
    }
  }, [attempt])

  async function dispatch(action: UserAction) {
    if (pending.current || !users) return false
    pending.current = true
    setSaving(true)
    setWarning('')
    try {
      setUsers(await saveUsers(users, action))
      return true
    } catch (error) {
      const fallback = connected
        ? 'Não foi possível confirmar a operação. Confira sua conexão e reabra o usuário.'
        : 'Não foi possível salvar neste aparelho.'
      setWarning(errorMessage(error, fallback))
      return false
    } finally {
      pending.current = false
      setSaving(false)
    }
  }

  if (!users)
    return (
      <View style={styles.loading}>
        {warning ? (
          <>
            <Text>{warning}</Text>
            <Button
              title="Tentar novamente"
              onPress={() => {
                setWarning('')
                setAttempt(attempt + 1)
              }}
            />
          </>
        ) : (
          <ActivityIndicator />
        )}
      </View>
    )

  return (
    <Context.Provider value={{ users, dispatch, warning, saving }}>{children}</Context.Provider>
  )
}

const styles = StyleSheet.create({
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12 },
})
