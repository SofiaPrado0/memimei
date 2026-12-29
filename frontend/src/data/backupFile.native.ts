import { Directory, File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { Platform } from 'react-native'
import { checkSize } from './profileBackup'

export async function chooseBackup() {
  const choice = await File.pickFileAsync({ multipleFiles: false })
  if (choice.canceled) return null
  checkSize(choice.result.size)
  return choice.result.text()
}

async function saveToFolder(filename: string, content: string) {
  try {
    const folder = await Directory.pickDirectoryAsync()
    const file = folder.createFile(filename, 'application/json')
    await file.write(content)
    if ((await file.text()) !== content) throw new Error('Falha ao verificar a cópia.')
    return 'JSON salvo na pasta escolhida.'
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ERR_PICKER_CANCELLED')
      return ''
    throw error
  }
}

export async function saveBackup(filename: string, content: string) {
  if (Platform.OS === 'android') return saveToFolder(filename, content)
  if (!(await Sharing.isAvailableAsync())) throw new Error('Arquivos indisponíveis.')
  const temp = new File(Paths.cache, filename)
  try {
    await temp.write(content)
    await Sharing.shareAsync(temp.uri, {
      mimeType: 'application/json',
      UTI: 'public.json',
      dialogTitle: 'Salvar backup do memimei',
    })
    return 'Confira se salvou o JSON em Arquivos antes de desinstalar.'
  } finally {
    if (temp.exists) temp.delete()
  }
}
