import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image, ImageContentPosition } from 'expo-image';
import { LinearGradient as LG } from 'expo-linear-gradient';
import { C } from '../theme';
import { SceneName } from '../types';
import { useStore } from '../store';

/* Photographies de Madrid à Noël, embarquées dans l’appli : elles fonctionnent hors ligne. */
const PHOTOS = {
  dawn: require('../../assets/scenes/dawn.jpg'),
  plaza: require('../../assets/scenes/plaza.jpg'),
  evening: require('../../assets/scenes/evening.jpg'),
  night: require('../../assets/scenes/night.jpg'),
  cafe: require('../../assets/scenes/cafe.jpg'),
};

type Name = SceneName | 'plaza';

/* Point d’intérêt de chaque photo quand elle est recadrée (dôme, sapin, fenêtre…) */
const FOCUS: Record<keyof typeof PHOTOS, ImageContentPosition> = {
  dawn: { top: '48%', left: '50%' },
  plaza: { top: '38%', left: '60%' },
  evening: { top: '34%', left: '50%' },
  night: { top: '50%', left: '50%' },
  cafe: { top: '60%', left: '50%' },
};

const bundled = (name: Name): keyof typeof PHOTOS => (name === 'day' ? 'plaza' : name);

export const Scene = memo(function Scene({ name, height, fade = true }: { name: Name; height: number; fade?: boolean; twinkle?: boolean }) {
  const custom = useStore((s) => s.settings.photos[(name === 'plaza' ? 'day' : name) as SceneName]);
  const key = bundled(name);
  return (
    <View style={{ height, width: '100%', overflow: 'hidden', backgroundColor: C.night }}>
      <Image
        source={custom ? { uri: custom } : PHOTOS[key]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        contentPosition={custom ? 'center' : FOCUS[key]}
        transition={450}
        cachePolicy="memory-disk"
      />
      {fade && (
        <LG
          colors={['rgba(6,9,19,0.55)', 'rgba(6,9,19,0.05)', 'rgba(20,8,16,0.45)', C.night]}
          locations={[0, 0.25, 0.68, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}
    </View>
  );
});
