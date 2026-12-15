<script setup lang="ts">
import { ExternalLink, Info } from '@lucide/vue'
import { computed, onMounted, onUnmounted, ref } from 'vue'

const props = defineProps<{ since?: number; jobs: number }>()

const SHOW_AFTER_MS = 60_000
const DOCS = 'https://github.com/bennyborn/my-own-jdownloader/blob/master/docs/LOCAL_DEVICES.md#captchas-never-appear'

const now = ref(Date.now())
let tick: ReturnType<typeof setInterval> | undefined
onMounted(() => (tick = setInterval(() => (now.value = Date.now()), 5000)))
onUnmounted(() => clearInterval(tick))
const visible = computed(() => props.jobs === 0 && !!props.since && now.value - props.since >= SHOW_AFTER_MS)
</script>

<template>
  <div v-if="visible" class="hint" role="note">
    <Info :size="20" />
    <div class="body">
      <strong>No captcha is coming through</strong>
      <p>This JDownloader keeps waiting for a captcha slot. Without a MyJDownloader account it may not hand out captchas at all unless its connect thread is running.</p>
    </div>
    <a class="fix" :href="DOCS" target="_blank" rel="noopener">How to fix this <ExternalLink :size="14" /></a>
  </div>
</template>

<style scoped>
.hint { display: flex; gap: 12px; align-items: center; margin: 0 0 14px; padding: 12px 16px; background: var(--card); border: 1px solid var(--border); border-left: 4px solid var(--accent); border-radius: 8px; }
.hint > svg { flex: none; align-self: flex-start; margin-top: 2px; color: var(--accent); }
.body { flex: 1; min-width: 0; }
.body strong { display: block; margin-bottom: 2px; font-weight: 600; }
.body p { margin: 0; color: var(--muted); font-size: 0.875rem; line-height: 1.45; }
.fix { flex: none; display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border: 1px solid var(--border); border-radius: 6px; color: var(--text); font-size: 0.85rem; text-decoration: none; white-space: nowrap; }
.fix:hover { border-color: var(--accent); color: var(--accent); }
.fix:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
@media (max-width: 600px) { .hint { flex-wrap: wrap; align-items: flex-start; } .body { flex: 1 1 calc(100% - 40px); } .fix { margin-left: 32px; } }
</style>
