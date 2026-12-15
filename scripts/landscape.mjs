// Original panorama. Regenerate with node scripts/landscape.mjs using local Chrome.
import { chromium } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  const data = await page.evaluate(() => {
    const sheet = document.createElement('canvas'),
      W = 1600,
      H = 272,
      scale = 2
    sheet.width = W * scale
    sheet.height = H * scale
    const ctx = sheet.getContext('2d')
    ctx.scale(scale, scale)
    let seed = 99
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
    const gradient = (vertical, stops) => {
      const g = ctx.createLinearGradient(0, 0, vertical ? 0 : W, vertical ? H : 0)
      for (const [pos, c] of stops) g.addColorStop(pos, c)
      return g
    }
    const fill = (c) => {
      ctx.fillStyle = c
      ctx.fillRect(0, 0, W, H)
    }
    const ellipse = (x, y, w, h, c) => {
      ctx.fillStyle = c
      ctx.beginPath()
      ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    fill(
      gradient(true, [
        [0, '#e3eee8'],
        [0.55, '#fbf3d8'],
        [1, '#dcdfbb'],
      ]),
    )
    const glow = ctx.createRadialGradient(1150, 93, 36, 1150, 93, 335)
    glow.addColorStop(0, '#fff2cc')
    glow.addColorStop(1, '#fff3da00')
    fill(glow)
    ellipse(1150, 94, 50, 50, '#f8bc68')
    for (let i = 0; i < 46; i++) {
      const x = 500 + rand() * 1150,
        y = rand() * 106,
        w = 8 + rand() * 82
      ellipse(x, y, w, rand() * 1.6, '#fffced67')
    }
    function pine(x, y, h, c) {
      ctx.fillStyle = c
      ctx.fillRect(x - h * 0.012, y - h, h * 0.024, h)
      ctx.beginPath()
      for (const d of [1, -1]) {
        ctx.moveTo(x, y - h)
        for (let k = 1; k < 22; k++) {
          const width = h * (0.012 + (k / 22) * (0.1 + rand() * 0.12))
          const yy = y - h + (k / 22) * h * 0.92
          ctx.lineTo(x + d * width, yy)
          ctx.lineTo(x + d * width * 0.33, yy - h * (rand() * 0.045 + 0.02))
        }
        ctx.lineTo(x, y)
        ctx.closePath()
      }
      ctx.fill()
    }
    function ridge(points, color, jagged, trees = 0) {
      let i = 1,
        offset = 0
      const h = []
      for (let x = 0; x <= W; x++) {
        if (points[i][0] < x) i++
        const [a, b] = points[i - 1],
          [m, n] = points[i]
        offset = offset * 0.92 + (rand() - 0.5) * jagged
        h.push(
          b +
            ((x - a) / (m - a)) * (n - b) +
            offset +
            (Math.sin(x * 0.08) + Math.sin(x * 0.19)) * 0.6 * jagged,
        )
      }
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(0, H)
      h.forEach((y, x) => ctx.lineTo(x, y))
      ctx.lineTo(W, H)
      ctx.fill()
      if (trees)
        for (let x = 0; x <= W; x += Math.ceil(1 + (rand() * trees) / 5))
          pine(x, h[x] + 3, trees * (0.25 + rand() * 0.85), color)
      return h
    }
    ridge(
      [
        [0, 210],
        [520, 125],
        [640, 143],
        [744, 91],
        [787, 103],
        [901, 58],
        [930, 77],
        [947, 73],
        [1040, 116],
        [1150, 127],
        [1270, 92],
        [1340, 120],
        [1550, 34],
        [1600, 59],
      ],
      '#c4d7c7',
      1.7,
    )
    ridge(
      [
        [0, 205],
        [520, 125],
        [790, 123],
        [857, 145],
        [975, 107],
        [1015, 119],
        [1070, 107],
        [1160, 144],
        [1260, 125],
        [1420, 72],
        [1600, 132],
      ],
      '#a3c4b7',
      1.4,
    )
    ridge(
      [
        [0, 240],
        [390, 145],
        [600, 167],
        [710, 130],
        [742, 125],
        [816, 145],
        [906, 142],
        [1030, 174],
        [1210, 153],
        [1288, 122],
        [1314, 129],
        [1440, 98],
        [1600, 77],
      ],
      '#79a69b',
      1.15,
      5,
    )
    ridge(
      [
        [0, 180],
        [566, 172],
        [638, 141],
        [710, 155],
        [830, 163],
        [900, 182],
        [971, 188],
        [1050, 209],
        [1140, 194],
        [1230, 174],
        [1390, 148],
        [1470, 123],
        [1600, 98],
      ],
      '#528b81',
      1.1,
      9,
    )
    ctx.fillStyle = gradient(true, [
      [0, '#cbe1cc'],
      [0.66, '#cde0cb'],
      [1, '#92bcb0'],
    ])
    ctx.fillRect(0, 186, W, 100)
    for (let i = 0; i < 650; i++)
      ellipse(
        370 + rand() * 1220,
        187 + rand() * 86,
        rand() * 25,
        0.2 + rand() * 0.52,
        rand() > 0.5 ? '#edf3d796' : '#64978545',
      )
    for (let i = 0; i < 35; i++)
      ellipse(1150 + (rand() - 0.5) * 110, 187 + rand() * 41, rand() * 27, 0.5, '#fff2b99f')
    function promontory(x, y, dx, dy, depth, c, size) {
      ctx.fillStyle = c
      ctx.beginPath()
      ctx.moveTo(x, y)
      const points = []
      for (let i = 0; i <= Math.abs(dx); i++) {
        const a = i / Math.abs(dx)
        const X = x + Math.sign(dx) * i,
          Y = y + dy * a - depth * Math.sin(a * 3.14) + Math.sin(i / 7) * 1.1 + Math.sin(i / 22) * 1.7
        ctx.lineTo(X, Y)
        points.push([X, Y])
      }
      ctx.lineTo(x + dx, H + 40)
      ctx.lineTo(x + dx * 0.56, y + 5)
      ctx.lineTo(x, y)
      ctx.fill()
      points.forEach(([x, y], i) => {
        if (i % 3 === 0) pine(x, y + 2, size * (i / points.length) ** 0.5 * (0.2 + rand() * 0.9), c)
      })
    }
    promontory(1028, 201, -640, -43, 8, '#417f75', 22)
    promontory(1170, 207, 440, -78, 4, '#316b60', 21)
    promontory(947, 228, -510, -37, 13, '#26675b', 50)
    promontory(1260, 235, 350, -80, 4, '#21554b', 50)
    ridge(
      [
        [0, 250],
        [650, 188],
        [770, 218],
        [930, 252],
        [1050, 275],
        [1170, 274],
        [1300, 248],
        [1450, 213],
        [1600, 172],
      ],
      '#163f37',
      1,
      16,
    )
    for (let i = 0; i < 55; i++) {
      const x = 1310 + rand() * 300,
        h = (x - 1300) / 300
      pine(x, 255 - 65 * h, 16 + rand() * 78 * h, '#163f37')
    }
    for (const [x, y, w] of [
      [989, 66, 10],
      [1020, 48, 8],
      [1047, 61, 6],
      [958, 48, 5],
      [1031, 78, 4],
    ]) {
      ctx.beginPath()
      ctx.moveTo(x - w, y - 2)
      ctx.quadraticCurveTo(x - w * 0.3, y - 2, x, y + 3)
      ctx.quadraticCurveTo(x + w * 0.35, y - 4, x + w, y - 4)
      ctx.quadraticCurveTo(x + w * 0.4, y - 2, x, y + 5)
      ctx.closePath()
      ctx.fillStyle = '#285247'
      ctx.fill()
    }
    fill(
      gradient(false, [
        [0, '#edf3ea'],
        [0.26, '#edf3ea'],
        [0.39, '#edf3eaef'],
        [0.51, '#edf3ea94'],
        [0.62, '#edf3ea12'],
        [0.79, '#edf3ea00'],
      ]),
    )
    const pixels = ctx.getImageData(0, 0, sheet.width, sheet.height)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const x = ((i / 4) % sheet.width) / sheet.width
      const a = (rand() + rand() - 1) * (6 + 22 * x)
      for (let j = 0; j < 3; j++) pixels.data[i + j] += a
    }
    ctx.putImageData(pixels, 0, 0)
    return sheet.toDataURL('image/webp', 0.94).split(',')[1]
  })
  await writeFile('web/public/landscape.webp', Buffer.from(data, 'base64'))
} finally {
  await browser.close()
}
