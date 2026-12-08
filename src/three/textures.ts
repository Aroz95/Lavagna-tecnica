import * as THREE from 'three'
import type { KitPattern } from '../model/types'

const cache = new Map<string, THREE.Texture>()

function canvasTex(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): THREE.Texture {
  const hit = cache.get(key)
  if (hit) return hit
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!, w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  cache.set(key, t)
  return t
}

/** Tessuto della maglia avvolto sul busto (u = giro attorno al corpo, v = altezza). */
export function shirtTexture(color: string, pattern: KitPattern, secondary: string): THREE.Texture {
  return canvasTex(`shirt:${color}:${pattern}:${secondary}`, 128, 64, (ctx, w, h) => {
    ctx.fillStyle = color
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = secondary
    switch (pattern) {
      case 'stripes':
        for (let x = 0; x < w; x += 16) ctx.fillRect(x, 0, 7, h)
        break
      case 'hoops':
        for (let y = 4; y < h; y += 16) ctx.fillRect(0, y, w, 7)
        break
      case 'halves':
        ctx.fillRect(0, 0, w / 2, h)
        break
      case 'sash':
        ctx.beginPath()
        ctx.moveTo(w * 0.1, 0); ctx.lineTo(w * 0.3, 0); ctx.lineTo(w * 0.5, h); ctx.lineTo(w * 0.3, h)
        ctx.fill()
        break
      case 'chevron':
        ctx.beginPath()
        ctx.moveTo(0, h * 0.2); ctx.lineTo(w * 0.25, h * 0.6); ctx.lineTo(w * 0.5, h * 0.2); ctx.lineTo(w * 0.5, h * 0.45); ctx.lineTo(w * 0.25, h * 0.85); ctx.lineTo(0, h * 0.45)
        ctx.fill()
        break
      default:
        break
    }
  })
}

/** Etichetta con numero e nome sopra la testa del giocatore. */
export function labelTexture(num: string, name: string, color: string): THREE.Texture {
  return canvasTex(`label:${num}:${name}:${color}`, 256, 160, (ctx, w) => {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    if (num) {
      ctx.font = 'bold 84px system-ui, sans-serif'
      ctx.lineWidth = 14
      ctx.strokeStyle = 'rgba(0,0,0,0.75)'
      ctx.strokeText(num, w / 2, 56)
      ctx.fillStyle = '#ffffff'
      ctx.fillText(num, w / 2, 56)
      ctx.fillStyle = color
      ctx.fillRect(w / 2 - 30, 104, 60, 6)
    }
    if (name) {
      ctx.font = 'bold 34px system-ui, sans-serif'
      ctx.lineWidth = 8
      ctx.strokeStyle = 'rgba(0,0,0,0.75)'
      ctx.strokeText(name, w / 2, 136, w - 8)
      ctx.fillStyle = '#ffffff'
      ctx.fillText(name, w / 2, 136, w - 8)
    }
  })
}

/** Pallone da calcio: pannelli scuri su bianco. */
export function soccerBallTexture(): THREE.Texture {
  return canvasTex('ball:soccer', 128, 64, (ctx, w, h) => {
    ctx.fillStyle = '#fafafa'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#1a1a1a'
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 3; j++) {
        const x = (i + (j % 2) * 0.5) * (w / 6) + 6
        const y = j * (h / 3) + 10
        ctx.beginPath()
        for (let k = 0; k < 5; k++) {
          const a = (k * 72 - 90) * (Math.PI / 180)
          const px = x + Math.cos(a) * 6, py = y + Math.sin(a) * 6
          if (k) ctx.lineTo(px, py)
          else ctx.moveTo(px, py)
        }
        ctx.fill()
      }
    }
  })
}

export function netTexture(): THREE.Texture {
  const t = canvasTex('net', 64, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    ctx.lineWidth = 3
    for (let i = 0; i <= w; i += 16) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke()
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

export function imageTexture(src: string): THREE.Texture {
  const hit = cache.get('img:' + src.length + ':' + src.slice(-64))
  if (hit) return hit
  const t = new THREE.TextureLoader().load(src)
  t.colorSpace = THREE.SRGBColorSpace
  cache.set('img:' + src.length + ':' + src.slice(-64), t)
  return t
}
