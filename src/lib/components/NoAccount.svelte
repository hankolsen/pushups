<script lang="ts">
  import { createOwnerSecret, NonEmptyTrimmedString100 } from '@evolu/common';
  import { restoreAccount, run, type App } from '#lib/evolu.js';

  let { app }: { app: App } = $props();

  let mnemonic = $state('');
  let message = $state('');

  const create = () => {
    void app.add(createOwnerSecret(run.deps), NonEmptyTrimmedString100.orThrow('My pushups'));
  };

  const restore = async () => {
    const result = await restoreAccount(app, mnemonic);
    message = result.ok ? '' : result.message;
  };
</script>

<main>
  <h1>Pushups</h1>
  <p class="muted">No account is open on this device.</p>
  <button class="btn primary" onclick={create}>Start fresh</button>
  <label class="field">
    Restore from recovery phrase
    <textarea bind:value={mnemonic} rows="3"></textarea>
  </label>
  {#if message}<p class="error" role="alert">{message}</p>{/if}
  <button class="btn" onclick={restore} disabled={!mnemonic.trim()}>Restore</button>
</main>

<style>
  main {
    max-width: 28rem;
    margin: 0 auto;
    padding: 2rem 1rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .error {
    color: var(--bad);
  }
</style>
