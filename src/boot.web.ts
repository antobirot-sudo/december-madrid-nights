/* Aperçu web (développement) : Skia doit être chargé avant le premier écran. */
import { registerRootComponent } from 'expo';
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';

LoadSkiaWeb({ locateFile: (f: string) => `/${f}` }).then(async () => registerRootComponent((await import('../App')).default));
