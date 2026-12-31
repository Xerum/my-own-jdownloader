import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

// Same length as JDownloader's own folder history.
const MAX_FOLDERS = 25

// Download folders chosen while adding links here, per device. JD does not put a folder passed to addLinks into its own
// history, so without this it would never be suggested again.
export class FolderHistory {
  private devices: Record<string, string[]> = {}

  constructor(private readonly file: string) {
    try {
      const saved = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>
      for (const [id, folders] of Object.entries(saved ?? {})) {
        if (Array.isArray(folders)) this.devices[id] = folders.filter((f): f is string => typeof f === 'string')
      }
    } catch {
      // nothing saved yet
    }
  }

  // Newest first, followed by JD's own suggestions.
  merge(deviceId: string, jdFolders: string[]): string[] {
    return [...new Set([...(this.devices[deviceId] ?? []), ...jdFolders])]
  }

  add(deviceId: string, destination: string): void {
    // The package name placeholder comes from the separate subfolder option; only the folder above it is worth keeping.
    const folder = destination.trim().replace(/[/\\]<jd:packagename>[/\\]?$/, '')
    // Absolute paths only (Unix, Windows drive or network share), like JD's history.
    if (!/^(\/|[a-z]:[/\\]|\\\\)/i.test(folder)) return
    this.devices[deviceId] = [folder, ...(this.devices[deviceId] ?? []).filter((f) => f !== folder)].slice(0, MAX_FOLDERS)
    mkdirSync(dirname(this.file), { recursive: true })
    const tmp = `${this.file}.tmp`
    writeFileSync(tmp, JSON.stringify(this.devices, null, 2), { mode: 0o600 })
    renameSync(tmp, this.file)
  }
}
