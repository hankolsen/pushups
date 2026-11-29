<script lang="ts">
  import { asset } from '$app/paths';
</script>

<main class="splash" aria-busy="true">
  <img src={asset('icon.svg')} width="112" height="112" alt="" />
  <h1>Pushups</h1>
  <p>Local-first. Nothing tracked.</p>
  <p class="sr-only" role="status">Opening…</p>
</main>

<style>
  /* Always dark, like the manifest's background_color, whatever the theme. */
  .splash {
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--s3);
    background: #0e1015;
    color: #f2f4f8;
    text-align: center;
  }

  img {
    border-radius: 25px;
    margin-bottom: var(--s3);
  }

  h1 {
    font-size: var(--t-title);
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  p {
    color: #a3acbf;
  }
</style>
