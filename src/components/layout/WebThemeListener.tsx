'use client';

import { useEffect } from 'react';
import { watchWebTheme } from '@/lib/webTheme';

export function WebThemeListener() {
  useEffect(watchWebTheme, []);
  return null;
}
