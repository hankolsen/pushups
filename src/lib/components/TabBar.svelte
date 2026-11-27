<script lang="ts">
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import Icon from './Icon.svelte';

  const tabs = [
    { href: '/', label: 'Today', icon: 'today' },
    { href: '/progress', label: 'Progress', icon: 'progress' },
    { href: '/groups', label: 'Groups', icon: 'groups' },
    { href: '/history', label: 'History', icon: 'history' },
    { href: '/settings', label: 'Settings', icon: 'settings' },
  ] as const;
</script>

<nav aria-label="Main">
  {#each tabs as tab (tab.href)}
    {@const active =
      page.url.pathname === tab.href ||
      (tab.href !== '/' && page.url.pathname.startsWith(`${tab.href}/`))}
    <a href={resolve(tab.href)} aria-current={active ? 'page' : undefined} class={{ active }}>
      <Icon name={tab.icon} />
      <span>{tab.label}</span>
    </a>
  {/each}
</nav>

<style>
  nav {
    position: fixed;
    inset: auto 0 0 0;
    z-index: 10;
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    padding-bottom: env(safe-area-inset-bottom);
    background: color-mix(in srgb, var(--surface) 88%, transparent);
    backdrop-filter: blur(14px);
    border-top: 1px solid var(--border);
  }

  a {
    height: var(--tabbar-height);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    font-size: 0.7rem;
    font-weight: 600;
    color: var(--muted);
    text-decoration: none;
  }

  a.active {
    color: var(--accent);
  }
</style>
