<script lang="ts">
  import { t } from '../i18n/index.svelte'
  const { name }: { name: string } = $props()
</script>

<!-- Pendant qu'un document s'ouvre. Il recouvre tout : un clic répété ne doit pas atteindre la page qui arrive. -->
<div class="opening" role="status">
  <div class="sheet" aria-hidden="true"><i class="title"></i><i></i><i></i><i></i><i class="short"></i></div>
  <p class="name">{name}</p>
  <p class="details">{t('Ouverture du document…')}</p>
  <div class="track" aria-hidden="true"><div class="bar"></div></div>
</div>

<style>
  .opening {
    position: absolute;
    inset: 0;
    z-index: 100;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: var(--bg-canvas);
    cursor: progress;
    user-select: none;
    -webkit-user-select: none;
  }
  .sheet {
    display: flex;
    flex-direction: column;
    gap: 7px;
    box-sizing: border-box;
    width: 84px;
    height: 118px;
    padding: 18px 14px;
    background: var(--page);
    box-shadow: var(--shadow-page);
  }
  i {
    height: 3px;
    background: #dadada;
  }
  i.title {
    width: 70%;
    height: 5px;
    margin-bottom: 5px;
    background: #1f1f1f;
  }
  i.short {
    width: 60%;
  }
  p {
    margin: 0;
  }
  .name {
    max-width: 480px;
    margin-top: var(--space-6);
    overflow: hidden;
    font: var(--ui-title);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .details {
    margin-top: var(--space-2);
    color: var(--ink-muted);
    font: var(--ui-body);
  }
  .track {
    width: 200px;
    height: 3px;
    margin-top: var(--space-5);
    overflow: hidden;
    background: var(--line);
  }
  /* Seule `transform` est animée : la barre avance même quand la page occupe tout le processeur. */
  .bar {
    width: 40%;
    height: 100%;
    background: var(--accent);
    animation: slide 1.2s ease-in-out infinite;
    will-change: transform;
  }
  @keyframes slide {
    from {
      transform: translateX(-100%);
    }
    to {
      transform: translateX(250%);
    }
  }
</style>
