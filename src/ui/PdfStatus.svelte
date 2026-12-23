<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import { pdf, type PdfStatus } from '../state/pdf.svelte'

  const labels: Record<PdfStatus, string> = {
    none: 'PDF pas encore généré',
    compiling: 'Génération du PDF…',
    ready: 'PDF à jour',
    stale: 'PDF à mettre à jour',
    error: 'PDF non généré',
  }
  const incomplete = $derived(pdf.missing.length > 0 && (pdf.status === 'ready' || pdf.status === 'stale'))
  const label = $derived.by(() => {
    if (pdf.exported) return t('Exporté : {name}', { name: pdf.exported })
    return t(incomplete ? 'PDF incomplet' : labels[pdf.status])
  })
</script>

<span class={['status', incomplete ? 'incomplete' : pdf.status]} role="status">{label}</span>

<style>
  .status {
    --signal: var(--line-strong);

    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    white-space: nowrap;
  }
  .status::before {
    flex: none;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--signal);
    content: '';
  }
  .compiling {
    --signal: var(--accent);
  }
  .ready {
    --signal: var(--success);
    color: var(--success-text);
  }
  .incomplete {
    --signal: var(--warning);
    color: var(--warning-text);
  }
  .error {
    --signal: var(--danger);
    color: var(--danger-text);
  }
</style>
