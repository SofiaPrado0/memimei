import { File, Paths } from 'expo-file-system'

const file = () => new File(Paths.document, 'memimei.json')
const previous = () => new File(Paths.document, 'memimei.previous.json')

export async function readLocalJson() {
  const current = file()
  if (current.exists) return current.text()
  const fallback = previous()
  return fallback.exists ? fallback.text() : null
}

export async function writeLocalJson(content: string) {
  const pending = new File(Paths.document, 'memimei.pending.json')
  await pending.write(content)
  if ((await pending.text()) !== content)
    throw new Error('Não foi possível verificar os dados salvos.')
  const current = file()
  if (current.exists) await current.move(previous(), { overwrite: true })
  await pending.move(file())
  try {
    const fallback = previous()
    if (fallback.exists) fallback.delete()
  } catch {
    return
  }
}
