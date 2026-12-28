<script setup lang="ts">
import { BrushCleaning } from '@lucide/vue'
import { computed, ref } from 'vue'
import { askConfirm } from './confirm'
import { devices, withDevice } from './devices'
import { showError } from './toast'
import type { DownloadPackage, DownloadsSnapshot } from './types'

// One click removes all finished packages from the download list; in the overview those of every online device.
const props = defineProps<{ snapshots: Record<string, DownloadsSnapshot>; targets: string[] }>()

// Packages still unpacking (or waiting for it, or failed at it) stay: their archive parts have to remain in the list.
const done = (p: DownloadPackage) => p.finished && (!p.extraction || p.extraction === 'done')
const finished = computed(() =>
  props.targets
    .map((device) => ({ device, ids: (props.snapshots[device]?.packages ?? []).filter(done).map((p) => p.uuid) }))
    .filter((t) => t.ids.length)
)
const count = computed(() => finished.value.reduce((sum, t) => sum + t.ids.length, 0))
const label = computed(() => `Remove ${count.value} finished package${count.value === 1 ? '' : 's'}`)

const busy = ref(false)
const clear = async () => {
  // what the question names is what gets removed, even if more finishes while it is open
  const chosen = finished.value
  const names = chosen.map((t) => devices.value.find((d) => d.id === t.device)?.name ?? t.device).join(', ')
  const ok = await askConfirm({
    title: 'Remove finished',
    message: `${label.value}${devices.value.length > 1 ? ` on ${names}` : ''} from the list? The downloaded files stay.`,
    confirmLabel: 'Remove'
  })
  if (!ok) return
  busy.value = true
  try {
    await Promise.all(
      chosen.map(async (t) => {
        const res = await fetch(withDevice('/api/downloads/cleanup', t.device), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ packageIds: t.ids, action: 'DELETE_FINISHED' })
        })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
      })
    )
  } catch (e) {
    showError(`Removing finished packages failed: ${e instanceof Error ? e.message : e}`)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <button v-if="count" type="button" class="clear-finished" :title="label" :aria-label="label" :disabled="busy" @click="clear">
    <BrushCleaning :size="15" />
    <span class="badge" aria-hidden="true">{{ count > 99 ? '99+' : count }}</span>
  </button>
</template>

<style scoped>
.clear-finished { position: relative; display: inline-flex; align-items: center; justify-content: center; flex: none; width: 40px; height: 40px; padding: 0; background: var(--card); border: 1px solid var(--border); border-radius: 12px; color: var(--muted); cursor: pointer; }
.clear-finished:hover:not(:disabled) { color: var(--text); background: var(--hover); }
.clear-finished:disabled { opacity: 0.45; cursor: default; }
.badge { position: absolute; top: -5px; right: -5px; min-width: 16px; box-sizing: border-box; background: var(--accent); color: #fff; border-radius: 8px; padding: 0 4px; font-size: 0.68rem; line-height: 16px; text-align: center; }
</style>
