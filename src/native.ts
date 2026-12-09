import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { Clipboard } from '@capacitor/clipboard'
import { Browser } from '@capacitor/browser'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

export const native = Capacitor.isNativePlatform()
export const android = Capacitor.getPlatform() === 'android'

export async function copyText(text: string) {
  if (native) await Clipboard.write({ string: text })
  else await navigator.clipboard.writeText(text)
}

export function openSource(url: string) {
  return Browser.open({ url })
}

export async function shareFile(name: string, contents: Blob) {
  const file = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.readAsDataURL(contents)
  })
  const result = await Filesystem.writeFile({
    path: 'academy-exports/' + name,
    data: file,
    directory: Directory.Cache,
    recursive: true,
  })
  await Share.share({ files: [result.uri], dialogTitle: 'Dosyayı kaydet veya paylaş' })
}

export function styleSystemBars(dark: boolean) {
  if (native) void SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => undefined)
}

export async function clearExports() {
  if (!native) return
  try {
    await Filesystem.rmdir({ path: 'academy-exports', directory: Directory.Cache, recursive: true })
  } catch (error) {
    if (!error || typeof error !== 'object' || !('code' in error) || error.code !== 'OS-PLUG-FILE-0008') throw error
  }
}
