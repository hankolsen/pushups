interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

// iPadOS reports itself as a Mac, so tell it apart by its touch screen.
const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);

class Pwa {
  installed = $state(false);
  ios = $state(false);
  #prompt = $state<BeforeInstallPromptEvent | null>(null);

  // Only Chromium fires an install event. Safari on iOS has to be walked through the share sheet.
  canPrompt = $derived(this.#prompt !== null);
  canInstall = $derived(!this.installed && (this.canPrompt || this.ios));

  constructor() {
    if (typeof window === 'undefined') return;

    this.installed = isStandalone();
    this.ios = isIos();

    // The event can fire before any page that wants it has mounted, so listen from the start.
    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.#prompt = event as BeforeInstallPromptEvent;
    });
    window.addEventListener('appinstalled', () => {
      this.installed = true;
      this.#prompt = null;
    });
    window.matchMedia('(display-mode: standalone)').addEventListener('change', (event) => {
      this.installed = event.matches;
    });
  }

  async install() {
    const prompt = this.#prompt;
    if (!prompt) return;
    // A prompt event can only be used once.
    this.#prompt = null;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === 'accepted') this.installed = true;
  }

  // Without this the browser may evict the local database when storage runs low.
  async keepData() {
    if (!navigator.storage?.persist) return;
    if (await navigator.storage.persisted()) return;
    await navigator.storage.persist();
  }
}

export const pwa = new Pwa();
