import AsyncStorage from '@react-native-async-storage/async-storage'

const key = '@mimo/users/v2'

export const readLocalJson = () => AsyncStorage.getItem(key)
export const writeLocalJson = (content: string) => AsyncStorage.setItem(key, content)
