<script setup lang="ts">
import { computed } from 'vue'
import type { Component } from 'vue'
import { entriesOf, matchesActiveFilters } from './plugins'

// A named block outside any package, e.g. a toolbar row above a list. Unlike PackageSlot, there is no per-item
// data to fetch: a plugin's component gets the scope it was mounted for and, if it declares an `items` prop, the
// entries of the list that pass the filters of all other plugins.
const props = defineProps<{ name: string; scope?: string; items?: { name: string }[] }>()
defineOptions({ inheritAttrs: false })

const entries = computed(() => entriesOf(props.name))
const before = computed(() => entries.value.filter((e) => e.mode === 'prepend'))
const after = computed(() => entries.value.filter((e) => e.mode === 'append'))
const replacing = computed(() => entries.value.filter((e) => e.mode === 'replace').at(-1))
// only for components that ask for it: an undeclared prop would end up as an attribute in their markup
const itemsFor = (e: { pluginId: string; component: Component }) =>
  'items' in ((e.component as { props?: object }).props ?? {}) ? { items: (props.items ?? []).filter((i) => matchesActiveFilters(props.scope ?? '', i, e.pluginId)) } : {}
</script>

<template>
  <component :is="e.component" v-for="e in before" :key="`b${e.pluginId}`" :scope="scope" v-bind="itemsFor(e)" />
  <component :is="replacing.component" v-if="replacing" :scope="scope" v-bind="itemsFor(replacing)"><slot /></component>
  <slot v-else />
  <component :is="e.component" v-for="e in after" :key="`a${e.pluginId}`" :scope="scope" v-bind="itemsFor(e)" />
</template>
