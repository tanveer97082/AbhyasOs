export function createPortalContext(shared, mode) {
  const state = {};
  const fn = {};
  return {
    shared,
    MODE: mode,
    state,
    fn,
    bindState(descriptorsObj) {
      Object.defineProperties(state, Object.getOwnPropertyDescriptors(descriptorsObj));
    },
    registerFn(fnMap) {
      Object.assign(fn, fnMap);
    },
  };
}
