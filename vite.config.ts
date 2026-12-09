import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

function offlinePackage(): Plugin {
  return {
    name: 'agent-academy-offline',
    apply: 'build',
    writeBundle(options) {
      const directory = options.dir!
      const paths = readdirSync(directory, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile() && entry.name !== 'sw.js')
        .map(entry => relative(directory, join(entry.parentPath, entry.name)).split(sep).join('/'))
        .sort()
      const worker = readFileSync(new URL('./scripts/service-worker.js', import.meta.url), 'utf8')
      const digest = createHash('sha256').update(worker)
      const assets = paths.map(path => {
        const integrity = 'sha256-' + createHash('sha256').update(readFileSync(join(directory, path))).digest('base64')
        digest.update(path).update(integrity)
        return [path, integrity]
      })
      const constants = 'const RELEASE = ' + JSON.stringify(digest.digest('hex').slice(0, 16)) + '\nconst ASSETS = ' + JSON.stringify(assets) + '\n'
      writeFileSync(join(directory, 'sw.js'), constants + worker)
    },
  }
}

export default defineConfig({ base: './', plugins: [offlinePackage()] })
