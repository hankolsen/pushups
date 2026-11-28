const SEEN_PREFIX = 'pushups:goal-reached:';

class Celebration {
  open = $state(false);
  /** Opened by reaching the goal, not by the button on Progress. */
  auto = false;

  show(auto = false) {
    this.auto = auto;
    this.open = true;
  }

  close() {
    this.open = false;
  }

  /** True the first time `key` is seen on this device, and never again. */
  firstTime(key: string): boolean {
    try {
      if (localStorage.getItem(SEEN_PREFIX + key) !== null) return false;
      localStorage.setItem(SEEN_PREFIX + key, '1');
      return true;
    } catch {
      // Storage is blocked: skip the surprise; Progress can still open it.
      return false;
    }
  }

  /** Forgets every goal that was celebrated, for a fresh start. */
  reset() {
    try {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith(SEEN_PREFIX)) localStorage.removeItem(key);
      }
    } catch {
      // Nothing was stored, or storage is blocked.
    }
  }
}

export const celebration = new Celebration();
