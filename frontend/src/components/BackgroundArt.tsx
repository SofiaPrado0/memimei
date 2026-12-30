import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native'

interface Props {
  source: ImageSourcePropType
  opacity?: number
}

export function BackgroundArt({ source, opacity = 1 }: Props) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image source={source} resizeMode="stretch" style={[styles.image, { opacity }]} />
    </View>
  )
}

const styles = StyleSheet.create({
  image: { width: '100%', height: '100%' },
})
