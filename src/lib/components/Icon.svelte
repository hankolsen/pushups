<script lang="ts">
  import { asset } from '$app/paths';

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

  // The five tab icons are named after their tab in the sprite.
  const tabs: Partial<Record<Name, string>> = {
    today: 'tab-today',
    progress: 'tab-progress',
    groups: 'tab-groups',
    history: 'tab-history',
    settings: 'tab-settings',
  };
</script>

<svg width={size} height={size} aria-hidden="true">
  <use href="{asset('icons.svg')}#{tabs[name] ?? name}" />
</svg>
