// The web UI part of the plugin: chips above the download list that show only packages in a certain state and / or
// of certain hosters. The host loads this module in the browser and calls the default export once.

const STATES = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'downloading', label: 'Active', test: (p) => p.running || p.speed > 0 },
  { id: 'open', label: 'Open', test: (p) => !p.finished },
  { id: 'finished', label: 'Finished', test: (p) => p.finished }
]

export default function register({ Vue, block, registerListFilter }) {
  const { defineComponent, h, reactive } = Vue

  const chosen = reactive({ state: 'all', hosts: [] })
  const stateMatches = (p) => STATES.find((s) => s.id === chosen.state).test(p)
  // A package of several hosters is shown for each of them.
  const hostMatches = (p) => !chosen.hosts.length || (p.hosts ?? []).some((x) => chosen.hosts.includes(x))
  registerListFilter('downloads', (name, pkg) => stateMatches(pkg) && hostMatches(pkg))

  // A switch for the state (one of them), chips for the hosters (any number). On phones the switch spans the width
  // and the chips stay in one line that scrolls sideways.
  const CSS = `
.dlf { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.dlf button { display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 6px; font: inherit; font-size: 0.8rem; white-space: nowrap; cursor: pointer; }
.dlf .n { opacity: 0.65; font-variant-numeric: tabular-nums; }
.dlf-states { display: flex; align-self: flex-start; gap: 2px; padding: 3px; background: var(--card); border: 1px solid var(--border); border-radius: 10px; }
.dlf-states button { padding: 5px 14px; background: none; color: var(--muted); border: 0; border-radius: 7px; }
.dlf-states button[aria-pressed='true'] { background: var(--accent); color: #fff; }
.dlf-hosts { display: flex; flex-wrap: wrap; gap: 8px; }
.dlf-hosts button { padding: 4px 12px; background: var(--card); color: var(--text); border: 1px solid var(--border); border-radius: 999px; }
.dlf-hosts button[aria-pressed='true'] { background: var(--accent); color: #fff; border-color: var(--accent); }
.dlf-hosts img { border-radius: 2px; }
@media (max-width: 640px) {
  .dlf { gap: 8px; }
  .dlf-states { align-self: stretch; }
  .dlf-states button { flex: 1 1 auto; padding: 5px 4px; }
  /* The line runs to the screen edges and fades out there. The padding is as wide as the fade (or wider), so the first
     and the last chip are fully visible when scrolled to either end. */
  .dlf-hosts { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin: 0 -16px; padding: 0 32px 0 16px; -webkit-mask-image: linear-gradient(90deg, transparent, #000 16px, #000 calc(100% - 32px), transparent); mask-image: linear-gradient(90deg, transparent, #000 16px, #000 calc(100% - 32px), transparent); }
}`
  const button = (on, label, count, onClick, icon) => h('button', { type: 'button', 'aria-pressed': String(on), onClick }, [icon, label, h('span', { class: 'n' }, count)])

  const FilterBar = defineComponent({
    // items: the packages of the list that pass the filters of all other plugins
    props: { scope: String, items: Array },
    setup(props) {
      return () => {
        const items = props.items ?? []
        if (!items.length && chosen.state === 'all' && !chosen.hosts.length) return null
        // Each row counts what the other row lets through.
        const forState = items.filter(hostMatches)
        const forHost = items.filter(stateMatches)
        const hosts = [...new Set([...items.flatMap((p) => p.hosts ?? []), ...chosen.hosts])].sort((a, b) => a.localeCompare(b))
        const toggle = (host) => (chosen.hosts = chosen.hosts.includes(host) ? chosen.hosts.filter((x) => x !== host) : [...chosen.hosts, host])
        return h('div', { class: 'dlf' }, [
          h('style', CSS),
          h('div', { class: 'dlf-states', role: 'group', 'aria-label': 'Status' }, STATES.map((s) => button(chosen.state === s.id, s.label, forState.filter(s.test).length, () => (chosen.state = s.id)))),
          hosts.length > 1 || chosen.hosts.length
            ? h(
                'div',
                { class: 'dlf-hosts', role: 'group', 'aria-label': 'Hoster' },
                hosts.map((host) =>
                  button(
                    chosen.hosts.includes(host),
                    host,
                    forHost.filter((p) => (p.hosts ?? []).includes(host)).length,
                    () => toggle(host),
                    h('img', { src: `/api/icons/${host}`, alt: '', width: 14, height: 14, onError: (e) => (e.target.style.display = 'none') })
                  )
                )
              )
            : null
        ])
      }
    }
  })

  block('downloads-toolbar', FilterBar)
}
