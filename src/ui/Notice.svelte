<script lang="ts">
  import { notice } from '../state/notice.svelte'
  import Icon from './icons/Icon.svelte'
  import IconButton from './IconButton.svelte'
</script>

<!-- La zone reste en place : un lecteur d'écran n'annonce que ce qui y change. -->
<div class="place" role="status">
  {#if notice.text}
    <div class="notice">
      <span>{notice.text}</span>
      <IconButton label="Fermer" onclick={notice.close}><Icon name="x" size={14} /></IconButton>
    </div>
  {/if}
</div>

<style>
  .place {
    position: fixed;
    bottom: 40px;
    left: 50%;
    z-index: 30;
    max-width: calc(100vw - 32px);
    transform: translateX(-50%);
  }
  .notice {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    padding: 10px var(--space-4) 10px var(--space-5);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--bg-raised);
    box-shadow: var(--shadow-popover);
  }
  span {
    overflow-wrap: anywhere;
  }
</style>
