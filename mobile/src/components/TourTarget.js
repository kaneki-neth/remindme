import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { useTour } from '../features/onboarding/TourProvider';

/**
 * Wraps any real UI button, card, or input field so the interactive TourOverlay
 * can measure its on-screen bounds and highlight it with a spotlight cutout.
 */
export function TourTarget({ id, style, children }) {
  const viewRef = useRef(null);
  const tour = useTour();

  useEffect(() => {
    if (!tour || !id) {
      return undefined;
    }
    tour.registerTarget(id, { ref: viewRef });
    return () => {
      tour.registerTarget(id, null);
    };
  }, [id, tour]);

  return (
    <View ref={viewRef} collapsable={false} style={style}>
      {children}
    </View>
  );
}
