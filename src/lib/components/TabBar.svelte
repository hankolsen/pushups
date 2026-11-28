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
      <span class="pill"><Icon name={tab.icon} /></span>
      <span class="label">{tab.label}</span>
    </a>
  {/each}
</nav>

<style>
  nav {
    position: fixed;
    inset: auto 0 0 0;
    z-index: 10;
    max-width: var(--content-w);
    margin-inline: auto;
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    padding-bottom: env(safe-area-inset-bottom);
    background: color-mix(in srgb, var(--card) 88%, transparent);
    backdrop-filter: blur(14px);
    border-top: 1px solid var(--line);
  }

  /* Only visible once the bar is narrower than the screen. */
  @media (min-width: 520px) {
    nav {
      border-inline: 1px solid var(--line);
    }
  }

  a {
    height: var(--tabbar);
    min-width: var(--tap);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--s1);
    font-size: var(--t-label);
    font-weight: 600;
    color: var(--mut);
    text-decoration: none;
  }

  .pill {
    width: 56px;
    height: 32px;
    display: grid;
    place-items: center;
    border-radius: var(--r-pill);
    transition: background-color var(--dur-fast);
  }

  a:active .pill {
    background: var(--line);
  }

  a.active {
    color: var(--acc-text);
  }

  a.active .pill {
    background: var(--soft);
  }

  a:focus-visible {
    box-shadow: none;
  }

  a:focus-visible .pill {
    box-shadow: var(--focus);
  }
</style>
