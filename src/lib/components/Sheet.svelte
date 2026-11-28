<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Icon from './Icon.svelte';

  let {
    open,
    title,
    onclose,
    danger = false,
    showClose = true,
    locked = false,
    children,
  }: {
    open: boolean;
    title: string;
    /** Called once the sheet has closed, however it was dismissed. */
    onclose: () => void;
    danger?: boolean;
    showClose?: boolean;
    /** Blocks every way of dismissing the sheet, for example while a save is running. */
    locked?: boolean;
    children: Snippet;
  } = $props();

  const titleId = $props.id();

  let dragStart: number | null = null;
  let dragY = $state(0);

  // A native dialog gives the focus trap, Escape, and focus returning to the row that opened it.
  const sync: Attachment<HTMLDialogElement> = (dialog) => {
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  };

  // Dragging on the sheet or the dimmed area pans the page behind it, and with the keyboard up iOS
  // pans the sheet along with it. Only the sheet's own content may scroll, and only if it overflows.
  // A gesture scrolls whatever is under the finger where it starts, so that is what is judged:
  // a touch in the strip between the sheet and the keyboard is not on the sheet, even if the
  // finger then slides onto it.
  const holdStill: Attachment<HTMLDialogElement> = (dialog) => {
    let scrollsSheet = false;
    const onTouchStart = (event: TouchEvent) => {
      const box = dialog.getBoundingClientRect();
      const { clientX, clientY } = event.touches[0];
      const insideSheet =
        clientX >= box.left && clientX <= box.right && clientY >= box.top && clientY <= box.bottom;
      scrollsSheet = dialog.open && insideSheet && dialog.scrollHeight > dialog.clientHeight;
    };
    const onTouchMove = (event: TouchEvent) => {
      if (!dialog.open) return;
      if (event.touches.length > 1) return; // a pinch zoom
      if (event.target instanceof HTMLInputElement) return; // moving the caret
      if (!scrollsSheet) event.preventDefault();
    };
    // On the document, so a touch that lands outside the dialog element is held still too.
    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchmove', onTouchMove);
    };
  };

  const backdropClose = (event: MouseEvent & { currentTarget: HTMLDialogElement }) => {
    // Pressing Enter or Space on a button sends it a click at (0, 0); only a click on the
    // dialog itself, outside its box, is the dimmed backdrop.
    if (event.target !== event.currentTarget) return;
    const box = event.currentTarget.getBoundingClientRect();
    const outside =
      event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom;
    if (outside && !locked) onclose();
  };

  const startDrag = (event: PointerEvent & { currentTarget: HTMLElement }) => {
    dragStart = event.clientY;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const drag = (event: PointerEvent) => {
    if (dragStart !== null) dragY = Math.max(0, event.clientY - dragStart);
  };

  const endDrag = () => {
    if (dragStart === null) return;
    dragStart = null;
    const dismissed = dragY > 80 && !locked;
    dragY = 0;
    if (dismissed) onclose();
  };
</script>

<dialog
  class="sheet"
  aria-labelledby={titleId}
  style:transform={dragY > 0 ? `translateY(${dragY}px)` : undefined}
  {@attach sync}
  {@attach holdStill}
  {onclose}
  onclick={backdropClose}
  oncancel={(event) => locked && event.preventDefault()}
>
  {#if open}
    <!-- Dragging is a shortcut; Escape and the close button do the same for everyone else. -->
    <div
      class="grip"
      role="presentation"
      onpointerdown={startDrag}
      onpointermove={drag}
      onpointerup={endDrag}
      onpointercancel={endDrag}
    >
      <span></span>
    </div>
    <header>
      <h2 id={titleId} class={{ danger }}>{title}</h2>
      {#if showClose}
        <button class="close" type="button" aria-label="Close" onclick={onclose} disabled={locked}>
          <Icon name="x" size={24} />
        </button>
      {/if}
    </header>
    {@render children()}
  {/if}
</dialog>

<style>
  .sheet {
    width: 100%;
    max-width: var(--content-w);
    max-height: calc(90dvh - var(--kb, 0px));
    margin: auto auto var(--kb, 0px);
    overscroll-behavior: contain;
    padding: 0 var(--s4) calc(var(--s4) + env(safe-area-inset-bottom));
    border: 0;
    border-radius: var(--r-sheet) var(--r-sheet) 0 0;
    background: var(--card);
    color: var(--ink);
    box-shadow: var(--shadow-dock);
    overflow-y: auto;
  }

  .sheet[open] {
    display: flex;
    flex-direction: column;
    gap: var(--s3);
    animation: rise var(--dur) var(--ease);
  }

  /* With the keyboard up there is little room, so spend less of it on spacing. */
  :global(html[data-keyboard]) .sheet {
    gap: var(--s2);
  }

  :global(html[data-keyboard]) .sheet .grip {
    padding-block: var(--s2);
  }

  .sheet::backdrop {
    background: var(--scrim);
  }

  @keyframes rise {
    from {
      transform: translateY(100%);
    }
  }

  /* A centred dialog on wider screens. */
  @media (min-width: 520px) {
    .sheet {
      max-width: 420px;
      margin: auto;
      border-radius: var(--r-sheet);
    }
  }

  .grip {
    display: grid;
    place-items: center;
    padding: var(--s3) 0;
    touch-action: none;
  }

  .grip span {
    width: 40px;
    height: 4px;
    border-radius: 2px;
    background: var(--line);
  }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--s3);
  }

  h2 {
    font-size: var(--t-h2);
    font-weight: 800;
    letter-spacing: -0.02em;
    text-transform: none;
    color: var(--ink);
  }

  h2.danger {
    color: var(--bad);
  }

  .close {
    flex-shrink: 0;
    width: var(--tap);
    height: var(--tap);
    display: grid;
    place-items: center;
    border-radius: var(--r-pill);
  }
</style>
