import { createElement } from 'react';
import { StyleSheet } from 'react-native';

import { videoView, type Tile } from '@/features/calls/engine';

/** `above`: my own small picture lies on top of the other one. My front camera shows like a mirror. */
export function CallVideo({ video, mirror = false, above = false }: { video: NonNullable<Tile['video']>; mirror?: boolean; above?: boolean }) {
  return createElement(videoView(), { trackRef: video, style: StyleSheet.absoluteFill, objectFit: 'cover', mirror, zOrder: above ? 1 : 0 });
}
