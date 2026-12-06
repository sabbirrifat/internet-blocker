// Renders resources/icon.svg to resources/icon.png (512x512, transparent) with Electron.
// Usage: npx electron scripts/make-icon.cjs
const { app, BrowserWindow } = require('electron')
const fs = require('node:fs')
const path = require('node:path')

const root = path.join(__dirname, '..')
const svg = fs.readFileSync(path.join(root, 'resources', 'icon.svg'), 'utf8')
const html = `<!doctype html><html><body style="margin:0;background:transparent">${svg.replace(
  '<svg ',
  '<svg style="display:block;width:512px;height:512px" '
)}</body></html>`

app.disableHardwareAcceleration()
app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 512,
    height: 512,
    show: false,
    transparent: true,
    frame: false,
    useContentSize: true,
    webPreferences: { offscreen: true }
  })
  await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
  await new Promise((r) => setTimeout(r, 500))
  const image = await win.webContents.capturePage({ x: 0, y: 0, width: 512, height: 512 })
  const out = path.join(root, 'resources', 'icon.png')
  fs.writeFileSync(out, image.resize({ width: 512, height: 512 }).toPNG())
  console.log(`Wrote ${out} (${image.getSize().width}x${image.getSize().height})`)
  app.quit()
})
