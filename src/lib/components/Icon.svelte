<script lang="ts">
  type Name =
    | 'today'
    | 'progress'
    | 'groups'
    | 'history'
    | 'settings'
    | 'flame'
    | 'check'
    | 'arrow-up'
    | 'arrow-down'
    | 'flag'
    | 'x'
    | 'lock'
    | 'moon'
    | 'offline'
    | 'warning'
    | 'chevron-right';

  let { name, size = 24 }: { name: Name; size?: number } = $props();

  const paths: Record<Name, string> = {
    today: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v5l3 2',
    progress: 'M4 19V9m6 10V5m6 14v-7m4 7H2',
    groups:
      'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6.5 9v-1a5.5 5.5 0 0 1 11 0v1M16 4.2a3.5 3.5 0 0 1 0 6.6m2 3.3a5.5 5.5 0 0 1 3.5 5.1v.8',
    history: 'M4 6h16M4 12h16M4 18h10',
    settings:
      'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14.5 3h-4l-.4 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z',
    flame:
      'M12 22c4 0 7-2.8 7-6.8 0-3.2-2-5.4-3.6-7.2-.6 1.4-1.4 2.2-2.4 2.6.4-3-.8-6-3.8-8.6.2 3.4-1.6 5.2-3 7C4.8 10.8 5 13 5 15.2 5 19.2 8 22 12 22Z',
    check: 'm5 12.5 4.5 4.5L19 7.5',
    'arrow-up': 'M12 19V9M7 13l5-5 5 5',
    'arrow-down': 'M12 5v10M7 11l5 5 5-5',
    flag: 'M5 21V4M5 4h12l-2 4 2 4H5',
    x: 'M6 6l12 12M18 6L6 18',
    lock: 'M7 11h10a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2ZM8 11V8a4 4 0 0 1 8 0v3',
    'chevron-right': 'm9 6 6 6-6 6',
    moon: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10Z',
    offline: 'M3 3l18 18M9 5a6 6 0 0 1 9 3 4 4 0 0 1 3 5M5 9a5 5 0 0 0-1 9h11',
    warning: 'M12 3l10 18H2ZM12 10v5M12 18h.01',
  };
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={paths[name]} />
</svg>
