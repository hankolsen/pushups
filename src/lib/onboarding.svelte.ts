const SEEN_KEY = 'pushups:intro-seen';

class Onboarding {
  open = $state(false);
  step = $state(0);

  constructor() {
    if (typeof localStorage === 'undefined') return;
    try {
      this.open = localStorage.getItem(SEEN_KEY) === null;
    } catch {
      // Storage is blocked: skip the intro rather than show it on every visit.
    }
  }

  show() {
    this.step = 0;
    this.open = true;
  }

  next() {
    this.step++;
  }

  /** Forgets that the intro was seen, and shows it to the fresh start that follows an erase. */
  reset() {
    try {
      localStorage.removeItem(SEEN_KEY);
    } catch {
      // Nothing was stored, or storage is blocked.
    }
    this.show();
  }

  finish() {
    this.open = false;
    try {
      localStorage.setItem(SEEN_KEY, '1');
    } catch {
      // Not remembering that it was seen is harmless.
    }
  }
}

export const onboarding = new Onboarding();
