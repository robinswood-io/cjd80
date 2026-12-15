import { useEffect, useState } from 'react';
import { getContrastColor } from '@/lib/color-contrast';

/**
 * Hook pour obtenir automatiquement une couleur de texte qui contraste avec le fond
 * Lit la couleur de fond depuis une variable CSS et retourne blanc ou noir selon la luminosité
 */
export function useContrastColor(
  cssVariable: string,
  defaultColor: string = '#000000'
): string {
  const [contrastColor, setContrastColor] = useState(defaultColor);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const computeNextColor = (): string => {
      const rootStyles = getComputedStyle(document.documentElement);
      const bgColor = rootStyles.getPropertyValue(cssVariable).trim();

      if (!bgColor) {
        return defaultColor;
      }

      if (bgColor.includes('hsl')) {
        const match = bgColor.match(/hsl\((\d+),\s*(\d+)%,\s*(\d+)%\)/);
        const lightnessStr = match?.[3];
        if (lightnessStr !== undefined) {
          const lightness = parseInt(lightnessStr, 10);
          return lightness > 50 ? '#000000' : '#FFFFFF';
        }
      } else if (bgColor.startsWith('#')) {
        return getContrastColor(bgColor);
      } else if (bgColor.startsWith('rgb')) {
        const match = bgColor.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
        const rStr = match?.[1];
        const gStr = match?.[2];
        const bStr = match?.[3];
        if (rStr !== undefined && gStr !== undefined && bStr !== undefined) {
          const hex = `#${parseInt(rStr, 10).toString(16).padStart(2, '0')}${parseInt(gStr, 10).toString(16).padStart(2, '0')}${parseInt(bStr, 10).toString(16).padStart(2, '0')}`;
          return getContrastColor(hex);
        }
      }

      return defaultColor;
    };

    const nextColor = computeNextColor();
    queueMicrotask(() => {
      setContrastColor(nextColor);
    });
  }, [cssVariable, defaultColor]);

  return contrastColor;
}
