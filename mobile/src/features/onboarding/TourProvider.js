import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Dimensions } from 'react-native';
import { router } from 'expo-router';
import { getDatabase } from '../../database/client';
import {
  clampTourStepIndex,
  getNextTourStepIndex,
  getPrevTourStepIndex,
  isLastTourStep,
  isModalTourRoute,
  TOUR_STEPS,
} from '../../domain/onboarding/tourSteps';
import { markWalkthroughCompleted } from './walkthroughState';

const TourContext = createContext(null);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function TourProvider({ children }) {
  const [isActive, setIsActive] = useState(false);
  const [mode, setMode] = useState('onboarding');
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState(null);
  const [isMeasuring, setIsMeasuring] = useState(false);
  const [isNavigatingModal, setIsNavigatingModal] = useState(false);

  const targetsRef = useRef(new Map());
  const scrollViewsRef = useRef(new Map());
  const currentRouteRef = useRef('/(tabs)');
  const transitionIdRef = useRef(0);

  const registerTarget = useCallback((id, entry) => {
    if (!id) {
      return;
    }
    if (entry) {
      targetsRef.current.set(id, entry);
    } else {
      targetsRef.current.delete(id);
    }
  }, []);

  const registerScrollView = useCallback((scrollId, entry) => {
    if (!scrollId) {
      return;
    }
    if (entry) {
      scrollViewsRef.current.set(scrollId, entry);
    } else {
      scrollViewsRef.current.delete(scrollId);
    }
  }, []);

  const navigateForTour = useCallback(async (prevRoute, nextRoute) => {
    if (!nextRoute || prevRoute === nextRoute) {
      return false;
    }

    const prevIsModal = isModalTourRoute(prevRoute);
    const nextIsModal = isModalTourRoute(nextRoute);

    if (prevIsModal && !nextIsModal) {
      setIsNavigatingModal(true);
      if (router.canGoBack()) {
        router.back();
        await sleep(260);
      }
      router.navigate(nextRoute);
      await sleep(120);
      setIsNavigatingModal(false);
    } else if (!prevIsModal && nextIsModal) {
      setIsNavigatingModal(true);
      await sleep(60);
      router.push(nextRoute);
      await sleep(340);
      setIsNavigatingModal(false);
    } else if (prevIsModal && nextIsModal) {
      setIsNavigatingModal(true);
      router.replace(nextRoute);
      await sleep(280);
      setIsNavigatingModal(false);
    } else {
      router.navigate(nextRoute);
    }

    currentRouteRef.current = nextRoute;
    return true;
  }, []);

  const measureTargetById = useCallback((targetId) => {
    return new Promise((resolve) => {
      const entry = targetsRef.current.get(targetId);
      const node = entry?.ref?.current;
      if (!node || typeof node.measureInWindow !== 'function') {
        resolve(null);
        return;
      }
      try {
        node.measureInWindow((x, y, width, height) => {
          if (
            Number.isFinite(x) &&
            Number.isFinite(y) &&
            Number.isFinite(width) &&
            Number.isFinite(height) &&
            width > 0 &&
            height > 0
          ) {
            resolve({ x, y, width, height });
          } else {
            resolve(null);
          }
        });
      } catch {
        resolve(null);
      }
    });
  }, []);

  const scrollTargetIntoView = useCallback(
    async (targetId, scrollId) => {
      if (!targetId || !scrollId) {
        return false;
      }
      const scrollEntry = scrollViewsRef.current.get(scrollId);
      const scrollNode = scrollEntry?.ref?.current;
      if (!scrollNode || typeof scrollNode.scrollTo !== 'function') {
        return false;
      }

      const rect = await measureTargetById(targetId);
      if (!rect) {
        return false;
      }

      const windowH = Dimensions.get('window').height || 800;
      const topSafe = 110;
      const bottomSafe = windowH * 0.62;

      if (rect.y >= topSafe && rect.y + rect.height <= bottomSafe) {
        return false;
      }

      const currentY =
        typeof scrollEntry.getScrollY === 'function'
          ? scrollEntry.getScrollY()
          : 0;
      const desiredTop = 140;
      const nextY = Math.max(0, currentY + (rect.y - desiredTop));

      try {
        scrollNode.scrollTo({ y: nextY, animated: true });
        return true;
      } catch {
        return false;
      }
    },
    [measureTargetById]
  );

  const settleStep = useCallback(
    async (nextIndex, prevRouteOverride = null) => {
      const myRun = ++transitionIdRef.current;
      const safeIndex = clampTourStepIndex(nextIndex, TOUR_STEPS.length);
      const step = TOUR_STEPS[safeIndex];
      const prevRoute = prevRouteOverride ?? currentRouteRef.current;

      setStepIndex(safeIndex);
      setTargetRect(null);
      setIsMeasuring(Boolean(step.targetId));

      const navigated = await navigateForTour(prevRoute, step.route);
      if (transitionIdRef.current !== myRun) {
        return;
      }

      if (!step.targetId) {
        setIsMeasuring(false);
        return;
      }

      // Wait for route transition / modal animation to mount targets.
      await sleep(navigated ? 340 : 90);
      if (transitionIdRef.current !== myRun) {
        return;
      }

      // If target is inside a ScrollView, scroll it cleanly into view using measureInWindow.
      if (step.scrollId) {
        const scrolled = await scrollTargetIntoView(step.targetId, step.scrollId);
        if (scrolled) {
          await sleep(340);
        }
      }
      if (transitionIdRef.current !== myRun) {
        return;
      }

      // Measure with a couple of short retries in case layout is still settling.
      let rect = null;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        rect = await measureTargetById(step.targetId);
        if (rect) {
          break;
        }
        await sleep(140);
        if (transitionIdRef.current !== myRun) {
          return;
        }
      }

      if (transitionIdRef.current !== myRun) {
        return;
      }
      setTargetRect(rect);
      setIsMeasuring(false);
    },
    [measureTargetById, navigateForTour, scrollTargetIntoView]
  );

  const startTour = useCallback(
    ({ mode: nextMode = 'onboarding', startRoute = '/(tabs)' } = {}) => {
      currentRouteRef.current = startRoute;
      setMode(nextMode);
      setIsActive(true);
      settleStep(0, startRoute);
    },
    [settleStep]
  );

  const endTour = useCallback(async ({ returnHome = true } = {}) => {
    transitionIdRef.current += 1;
    const lastRoute = currentRouteRef.current;
    setIsActive(false);
    setTargetRect(null);
    setIsMeasuring(false);
    setIsNavigatingModal(false);

    try {
      await markWalkthroughCompleted(getDatabase());
    } catch {
      // Best-effort persistence.
    }

    if (isModalTourRoute(lastRoute) && router.canGoBack()) {
      router.back();
      await sleep(180);
    }
    if (returnHome) {
      router.navigate('/(tabs)');
      currentRouteRef.current = '/(tabs)';
    }
  }, []);

  const nextStep = useCallback(() => {
    if (!isActive) {
      return;
    }
    if (isLastTourStep(stepIndex, TOUR_STEPS.length)) {
      endTour({ returnHome: mode === 'onboarding' });
      return;
    }
    settleStep(getNextTourStepIndex(stepIndex, TOUR_STEPS.length));
  }, [endTour, isActive, mode, settleStep, stepIndex]);

  const prevStep = useCallback(() => {
    if (!isActive) {
      return;
    }
    settleStep(getPrevTourStepIndex(stepIndex, TOUR_STEPS.length));
  }, [isActive, settleStep, stepIndex]);

  const skipTour = useCallback(() => {
    endTour({ returnHome: true });
  }, [endTour]);

  useEffect(() => {
    return () => {
      transitionIdRef.current += 1;
    };
  }, []);

  const currentStep = TOUR_STEPS[clampTourStepIndex(stepIndex, TOUR_STEPS.length)];

  const value = useMemo(
    () => ({
      isActive,
      mode,
      stepIndex,
      totalSteps: TOUR_STEPS.length,
      currentStep,
      targetRect,
      isMeasuring,
      isNavigatingModal,
      startTour,
      nextStep,
      prevStep,
      skipTour,
      registerTarget,
      registerScrollView,
    }),
    [
      currentStep,
      isActive,
      isMeasuring,
      isNavigatingModal,
      mode,
      nextStep,
      prevStep,
      registerScrollView,
      registerTarget,
      skipTour,
      startTour,
      stepIndex,
      targetRect,
    ]
  );

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}

export function useTour() {
  return useContext(TourContext);
}

/**
 * Registers a ScrollView with TourProvider and tracks its scroll offset
 * without relying on legacy measureLayout.
 */
export function useTourScrollView(scrollId) {
  const tour = useTour();
  const scrollRef = useRef(null);
  const scrollYRef = useRef(0);

  useEffect(() => {
    if (!tour || !scrollId) {
      return undefined;
    }
    tour.registerScrollView(scrollId, {
      ref: scrollRef,
      getScrollY: () => scrollYRef.current,
    });
    return () => {
      tour.registerScrollView(scrollId, null);
    };
  }, [scrollId, tour]);

  const onScroll = useCallback((event) => {
    const y = event?.nativeEvent?.contentOffset?.y;
    if (Number.isFinite(y)) {
      scrollYRef.current = y;
    }
  }, []);

  return {
    ref: scrollRef,
    onScroll,
    scrollEventThrottle: 16,
  };
}
