import { useMemo } from 'react';
import { createStore } from 'redux';

let store;

const initialState = {
  active: false,
  currentPreview: 'nextjs',
  lastUpdate: new Date(),
  time: new Date().toLocaleTimeString('en-US', {
    timezone: 'America/New_York',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }),
  light: false,
};

const reducer = (state = initialState, action) => {
  switch (action.type) {
    case 'tick':
      return {
        ...state,
        lastUpdate: action.lastUpdate,
        time: action.time ?? state.time,
        light: !!action.light,
      };
    case 'update':
      return {
        ...state,
        currentPreview: action.name,
      };
    case 'setActive':
      return {
        ...state,
        active: action.active,
        currentPreview: action.currentPreview,
      };
    default:
      return state;
  }
};

const initStore = (preloadedState = initialState) => {
  return createStore(reducer, preloadedState);
};

export const initializeStore = (preloadedState) => {
  let _store = store ?? initStore(preloadedState);

  // Merge page-provided state during client navigation without losing current state.
  if (preloadedState && store) {
    _store = initStore({
      ...store.getState(),
      ...preloadedState,
    });
    store = undefined;
  }

  // Server rendering needs an isolated store for each request.
  if (typeof window === 'undefined') return _store;
  // Reuse one store across client-side navigation.
  if (!store) store = _store;

  return _store;
};

export const useStore = (initialState) => {
  const store = useMemo(() => initializeStore(initialState), [initialState]);
  return store;
};
