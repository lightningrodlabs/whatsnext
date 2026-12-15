<script lang="ts">
  import { ABOUT_LEAD, ABOUT_LIMIT, CHOICES, COLOPHON } from '../about';
  import { ROUND_ICON } from '../icons';

  let { open = $bindable(false) }: { open: boolean } = $props();

  // Guarded: a dev server started before the build setting existed does not define it.
  const version = typeof __WHATSNEXT_VERSION__ === 'undefined' ? 'dev' : __WHATSNEXT_VERSION__;
</script>

<sl-dialog
  label="About WhatsNext"
  {open}
  style="--width: 46rem"
  onsl-after-hide={(e: Event) => {
    if (e.target === e.currentTarget) open = false;
  }}
>
  <div class="head">
    <img src={ROUND_ICON} alt="" width="64" height="64" />
    <div>
      <div class="name">WhatsNext</div>
      <div class="tagline">Decide together what comes next</div>
    </div>
  </div>
  <dl class="facts">
    <dt>Version</dt>
    <dd>whatsnext {version}</dd>
  </dl>

  <h2>Why it works this way</h2>
  <p>{ABOUT_LEAD}</p>
  {#each CHOICES as c (c.title)}
    <section>
      <h3>{c.title}</h3>
      <p><strong>What the tool does.</strong> {c.what}</p>
      <p><strong>Why.</strong> {c.why}</p>
      <ul>
        {#each c.sources as s (s.text)}
          <li>
            {#if s.url}<a href={s.url} target="_blank" rel="noopener noreferrer">{s.text}</a>{:else}{s.text}{/if}
          </li>
        {/each}
      </ul>
    </section>
  {/each}
  <p class="limit">{ABOUT_LIMIT}</p>
  <footer class="colophon">
    <span>&copy; {COLOPHON.year} <a href={COLOPHON.makerUrl} target="_blank" rel="noopener noreferrer">{COLOPHON.maker}</a></span>
    <a href={COLOPHON.repoUrl} target="_blank" rel="noopener noreferrer">{COLOPHON.repoUrl.replace('https://', '')}</a>
  </footer>
  <sl-button slot="footer" variant="primary" onclick={() => (open = false)}>Close</sl-button>
</sl-dialog>

<style>
  .head {
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-bottom: 1rem;
  }
  .head img {
    border-radius: 14px;
  }
  .name {
    font-size: 1.4rem;
    font-weight: 600;
  }
  .tagline {
    color: var(--sl-color-neutral-600);
  }
  .facts {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: 0.3rem 1rem;
    margin: 0 0 1rem;
    font-size: 0.9rem;
  }
  dt {
    color: var(--sl-color-neutral-600);
  }
  dd {
    margin: 0;
  }
  h2 {
    font-size: 1.1rem;
    margin: 1.25rem 0 0.5rem;
    padding-top: 1rem;
    border-top: 1px solid var(--sl-color-neutral-200);
  }
  .colophon {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    margin-top: 1rem;
    font-size: 0.85rem;
    color: var(--sl-color-neutral-600);
  }
  h3 {
    font-size: 1rem;
    margin: 1.25rem 0 0.25rem;
  }
  p {
    margin: 0 0 0.5rem;
    line-height: 1.45;
  }
  ul {
    margin: 0;
    padding-left: 1.25rem;
    font-size: 0.85rem;
    color: var(--sl-color-neutral-700);
  }
  .limit {
    margin-top: 1.25rem;
    padding-top: 0.75rem;
    border-top: 1px solid var(--sl-color-neutral-200);
    font-size: 0.9rem;
  }
</style>
