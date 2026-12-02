import { Image, View } from 'react-native';

import { useTheme } from '@/theme';
import { PersonIcon } from './icons';

/** Profile photo, or the person glyph when none is set. */
export function Avatar({ photo, size }: { photo: string | null; size: number }) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: 'hidden',
        backgroundColor: theme.colors.primaryContainer,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {photo ? (
        <Image source={{ uri: photo }} style={{ width: size, height: size }} accessibilityIgnoresInvertColors />
      ) : (
        <PersonIcon color={theme.colors.onPrimaryContainer} size={size * 0.48} />
      )}
    </View>
  );
}
