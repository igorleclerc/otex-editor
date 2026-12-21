<script lang="ts">
  const menus = ['Fichier', 'Édition', 'Affichage', 'Insertion', 'Format', 'Références', 'Outils', 'Aide']
</script>

<nav aria-label="Menus">
  {#each menus as menu (menu)}
    <button type="button">{menu}</button>
  {/each}
</nav>

<style>
  nav {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-1);
    height: var(--size-menubar);
    padding: 0 var(--space-2);
    border-bottom: 1px solid var(--line);
  }
  button {
    height: var(--size-control);
    padding: 0 6px;
  }
  button:hover {
    background: var(--bg-hover);
  }
</style>
