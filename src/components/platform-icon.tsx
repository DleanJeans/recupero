import { FontAwesome, Ionicons } from '@expo/vector-icons';
import React from 'react';
import type { LogPlatform } from '../utils/log-platform-utils';

interface PlatformIconProps {
  platform: LogPlatform | 'iphone';
  size: number;
  color: string;
  accessibilityLabel?: string;
}

const ION_ICONS = { mac: 'laptop-outline', website: 'globe-outline', iphone: 'logo-apple' } as const;

/** Where time was counted: the full-body Android robot, a laptop for the Mac, a globe for a website. */
export function PlatformIcon({ platform, size, color, accessibilityLabel }: PlatformIconProps) {
  if (platform === 'android') {
    return (
      <FontAwesome
        name="android"
        size={size}
        color={color}
        accessibilityLabel={accessibilityLabel}
      />
    );
  }
  return (
    <Ionicons
      name={ION_ICONS[platform]}
      size={size}
      color={color}
      accessibilityLabel={accessibilityLabel}
    />
  );
}
