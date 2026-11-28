import React, { memo } from 'react';
import { StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { colors } from '../theme';

interface Props {
  uri: string;
}

// expo-image caches to memory + disk, so thumbnails don't re-download on every mount
function DrinkImageBase({ uri }: Props) {
  return (
    <Image
      source={uri}
      style={styles.image}
      contentFit="cover"
      transition={150}
      cachePolicy="memory-disk"
    />
  );
}

export default memo(DrinkImageBase);

const styles = StyleSheet.create({
  image: {
    width: 72,
    height: 72,
    borderRadius: 14,
    backgroundColor: colors.border,
  },
});
