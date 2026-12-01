import { FFmpeg } from '@ffmpeg/ffmpeg'
import { fetchFile, toBlobURL } from '@ffmpeg/util'

let instance
let loading
export async function getFFmpeg(onProgress=()=>{}) {
  if (!instance) instance = new FFmpeg()
  if (!instance.loaded) {
    if (!loading) loading = (async () => {
      const base = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd'
      await instance.load({
        coreURL: await toBlobURL(`${base}/ffmpeg-core.js`, 'text/javascript'),
        wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, 'application/wasm')
      })
    })()
    await loading
  }
  instance.on('progress', ({progress}) => onProgress(Math.max(0, Math.min(100, Math.round(progress*100)))))
  return instance
}
export { fetchFile }
