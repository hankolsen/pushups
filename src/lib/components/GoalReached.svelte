<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import type { Attachment } from 'svelte/attachments';
  import { celebration } from '#lib/celebration.svelte.js';
  import { formatNumber, formatRange } from '#lib/format.js';
  import { getStore } from '#lib/store.svelte.js';
  import Icon from './Icon.svelte';

  const store = getStore();
  const stats = $derived(store.stats);

  const activeDays = $derived(stats.days.filter((day) => day.count > 0).length);
  const best = $derived(stats.streaks.best);

  // Fixed pieces, so it looks the same every time. They stay out of the text column.
  const COLORS = ['acc', 'blue', 'good', 'warn'];
  const SHAPES = ['circle', 'rect', 'tri'];
  const pieces = (() => {
    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const out: {
      x: number;
      y: number;
      shape: string;
      color: string;
      rot: number;
      delay: number;
    }[] = [];
    while (out.length < 30) {
      const x = 2 + rand() * 96;
      const y = 1 + rand() * 90;
      // The top band, or the side margins above the full-width stats strip and buttons.
      const clear = y < 32 || ((x < 12 || x > 88) && y < 58);
      const onClose = x > 80 && y < 10;
      const rot = Math.round(rand() * 360);
      const delay = Math.round(rand() * 90) / 100;
      if (!clear || onClose) continue;
      out.push({
        x,
        y,
        shape: SHAPES[out.length % SHAPES.length],
        color: COLORS[out.length % COLORS.length],
        rot,
        delay,
      });
    }
    return out;
  })();

  const showModal: Attachment<HTMLDialogElement> = (dialog) => {
    dialog.showModal();
  };

  // Reaching the goal lands you back on Today; reopening it from Progress stays where you are.
  const close = async () => {
    const auto = celebration.auto;
    celebration.close();
    if (auto && page.url.pathname !== resolve('/')) await goto(resolve('/'));
  };

  const go = async (path: '/progress' | '/settings?edit=goal') => {
    celebration.close();
    await goto(resolve(path));
  };
</script>

{#if celebration.open}
  <dialog class="reached" aria-labelledby="reached-title" {@attach showModal} onclose={close}>
    <div class="confetti-field" aria-hidden="true">
      {#each pieces as piece, i (i)}
        <span
          class={['confetti', piece.shape, piece.color]}
          style:left="{piece.x}%"
          style:top="{piece.y}%"
          style:--delay="{piece.delay}s"
          style:--rot="{piece.rot}deg"
        ></span>
      {/each}
    </div>

    <div class="inner">
      <div class="top">
        <button class="close" type="button" aria-label="Close" onclick={close}>
          <Icon name="x" size={24} />
        </button>
      </div>

      <div class="body">
        <svg
          class="ring pop"
          width="200"
          height="200"
          viewBox="0 0 200 200"
          role="img"
          aria-label="Goal complete, {formatNumber(stats.total)} of {formatNumber(stats.goal)}"
        >
          <circle cx="100" cy="100" r="91" />
          <path d="M62 102l28 28 50-58" />
        </svg>

        <span class="pill"><Icon name="flag" size={16} /> Goal complete</span>
        <h2 id="reached-title">You did it!</h2>
        <p class="total">{formatNumber(stats.goal)} pushups</p>
        <p class="muted line">
          {formatRange(store.period)}. Every set counted, one at a time.
        </p>
        <p class="sr-only" role="status">Goal complete</p>

        <ul class="strip">
          <li>
            <strong class="num">{formatNumber(activeDays)}</strong>
            <span>{activeDays === 1 ? 'active day' : 'active days'}</span>
          </li>
          <li>
            <strong class="num">{formatNumber(best)} {best === 1 ? 'day' : 'days'}</strong>
            <span>best streak</span>
          </li>
          <li>
            <strong class="num">{stats.bestDay ? formatNumber(stats.bestDay.count) : '–'}</strong>
            <span>best day</span>
          </li>
        </ul>
      </div>

      <div class="actions">
        <button class="btn primary" type="button" onclick={() => go('/settings?edit=goal')}>
          Set a new goal
        </button>
        <button class="btn" type="button" onclick={() => go('/progress')}>See your year</button>
      </div>
    </div>
  </dialog>
{/if}

<style>
  .reached {
    position: fixed;
    width: 100%;
    max-width: none;
    height: 100dvh;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    overflow: hidden;
    background: var(--bg);
    color: var(--ink);
  }

  .inner {
    position: relative;
    max-width: var(--content-w);
    height: 100%;
    margin-inline: auto;
    padding: calc(var(--s2) + env(safe-area-inset-top)) var(--s4)
      calc(var(--s4) + env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
  }

  .top {
    display: flex;
    justify-content: flex-end;
  }

  .close {
    width: var(--tap);
    height: var(--tap);
    display: grid;
    place-items: center;
    border-radius: var(--r-pill);
  }

  .body {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--s3);
    text-align: center;
  }

  .ring {
    margin-bottom: var(--s2);
  }

  .ring circle {
    fill: none;
    stroke: var(--good);
    stroke-width: 18;
  }

  .ring path {
    fill: none;
    stroke: var(--good);
    stroke-width: 18;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
    padding: 0 var(--s3);
    border: 1.5px solid var(--good);
    border-radius: var(--r-pill);
    color: var(--good);
    font-size: var(--t-small);
    font-weight: 700;
  }

  h2 {
    font-size: 36px;
    font-weight: 800;
    letter-spacing: -0.02em;
    text-transform: none;
    color: var(--ink);
  }

  .total {
    font-size: 24px;
    font-weight: 800;
  }

  .line {
    max-width: 30ch;
    font-size: 1.125rem;
  }

  .strip {
    list-style: none;
    margin: var(--s3) 0 0;
    padding: var(--s3) var(--s4);
    width: 100%;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: var(--s2);
    border: 1px solid var(--line);
    border-radius: var(--r-card);
    background: var(--card);
    box-shadow: var(--shadow-card);
  }

  .strip li {
    display: flex;
    flex-direction: column;
  }

  .strip strong {
    font-size: 24px;
    font-weight: 800;
  }

  .strip span {
    font-size: var(--t-small);
    color: var(--mut);
  }

  .actions {
    display: flex;
    flex-direction: column;
    gap: var(--s3);
  }

  .actions .btn {
    min-height: 56px;
    border-radius: var(--r-quick);
  }

  .confetti-field {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
  }

  .confetti {
    position: absolute;
    background: var(--c);
    transform: rotate(var(--rot));
  }

  .confetti.acc {
    --c: var(--acc);
  }

  .confetti.blue {
    --c: var(--blue);
  }

  .confetti.good {
    --c: var(--good);
  }

  .confetti.warn {
    --c: var(--warn);
  }

  .confetti.circle {
    width: 10px;
    height: 10px;
    border-radius: 50%;
  }

  .confetti.rect {
    width: 12px;
    height: 7px;
    border-radius: 2px;
  }

  .confetti.tri {
    width: 13px;
    height: 13px;
    clip-path: polygon(50% 0, 100% 100%, 0 100%);
  }

  /* Pieces fall once and stay. Under reduced motion everything is simply there. */
  @media (prefers-reduced-motion: no-preference) {
    .confetti {
      animation: fall 2.6s var(--ease) both;
      animation-delay: var(--delay, 0s);
    }

    .pop {
      animation: pop 0.6s var(--ease) both;
    }

    @keyframes fall {
      from {
        transform: translateY(-120px) rotate(0);
        opacity: 0;
      }
      15% {
        opacity: 1;
      }
      to {
        opacity: 1;
      }
    }

    @keyframes pop {
      from {
        transform: scale(0.6);
        opacity: 0;
      }
      to {
        transform: scale(1);
        opacity: 1;
      }
    }
  }
</style>
