<script lang="ts">
  import { frameBarText, type ProcessView } from '../process';
  import { STAGES, STAGE_NAMES, type Frame, type Stage, type Versioned } from '../types';

  let {
    view,
    stage,
    frames,
    onstage,
  }: { view: ProcessView; stage: Stage; frames: Versioned<Frame>[]; onstage: (stage: Stage) => void } = $props();

  let asking = $state(false);

  const current = $derived(STAGES.indexOf(stage));
  const frameName = (hash: string) => frames.find((f) => f.originalHash === hash)?.entry.name ?? '';

  function confirmNext() {
    asking = false;
    if (view.next) onstage(view.next);
  }
</script>

<section class="process">
  <div class="row steps">
    <ol aria-label="Round steps">
      {#each STAGES as s, i (s)}
        <li class:past={i < current} class:current={i === current} class:later={i > current} aria-current={i === current ? 'step' : undefined}>
          {#if i < current}<sl-icon name="check2" label="Done"></sl-icon>{/if}
          {STAGE_NAMES[s]}
        </li>
      {/each}
    </ol>
    <strong class="label">{view.label}</strong>
    {#if view.back || view.next}
      <span class="actions">
        {#if view.back}
          {@const back = view.back}
          <sl-button size="small" onclick={() => onstage(back)}>Back</sl-button>
        {/if}
        {#if view.next}
          <sl-button size="small" variant="primary" onclick={() => (asking = true)}>Next</sl-button>
        {/if}
      </span>
    {/if}
  </div>

  <div class="row status">
    <span>{view.groupLine}</span>
    {#if view.bar !== null}
      <sl-progress-bar class="bar" value={view.bar * 100} label={view.groupLine} aria-label={view.groupLine}></sl-progress-bar>
    {/if}
    {#if view.personalLine}
      <span class="personal">{view.personalLine}</span>
    {/if}
  </div>

  {#if view.frameBars.length > 0}
    <ul class="row frames">
      {#each view.frameBars as bar (bar.frameHash)}
        {@const text = frameBarText(frameName(bar.frameHash), bar)}
        <li class:unscored={bar.unscored}>
          <span class="name">{frameName(bar.frameHash)}</span>
          <sl-progress-bar value={bar.of > 0 ? (bar.complete / bar.of) * 100 : 0} label={text} aria-label={text}></sl-progress-bar>
          {#if bar.unscored}<span class="flag">Nobody yet</span>{/if}
        </li>
      {/each}
    </ul>
  {/if}
</section>

<sl-dialog
  label="Move to the next step?"
  open={asking}
  onsl-after-hide={(e: Event) => {
    if (e.target === e.currentTarget) asking = false;
  }}
>
  {view.nextQuestion}
  <div slot="footer" class="dialog-actions">
    <sl-button onclick={() => (asking = false)}>Cancel</sl-button>
    <sl-button variant="primary" onclick={confirmNext}>Yes</sl-button>
  </div>
</sl-dialog>

<style>
  .process {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0.75rem 1rem;
    margin-bottom: 1rem;
    border: 1px solid var(--sl-color-neutral-300);
    border-radius: var(--sl-border-radius-medium);
    background: var(--sl-color-neutral-50);
  }
  .row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
  }
  ol {
    display: flex;
    gap: 0.25rem;
    list-style: none;
    padding: 0;
    margin: 0;
  }
  ol li {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.125rem 0.5rem;
    border-radius: var(--sl-border-radius-pill);
    font-size: 0.85rem;
  }
  li.past {
    color: var(--sl-color-success-700);
  }
  li.current {
    background: var(--sl-color-primary-600);
    color: var(--sl-color-neutral-0);
    font-weight: 600;
  }
  li.later {
    color: var(--sl-color-neutral-400);
  }
  .actions {
    margin-left: auto;
    display: flex;
    gap: 0.5rem;
  }
  .bar {
    flex: 1 1 8rem;
    --height: 8px;
  }
  .personal {
    color: var(--sl-color-primary-700);
  }
  .frames {
    list-style: none;
    padding: 0;
    margin: 0;
  }
  .frames li {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    font-size: 0.8rem;
  }
  .frames sl-progress-bar {
    width: 4rem;
    --height: 6px;
  }
  .frames li.unscored .name,
  .flag {
    color: var(--sl-color-warning-700);
    font-weight: 600;
  }
  .dialog-actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
  }
</style>
