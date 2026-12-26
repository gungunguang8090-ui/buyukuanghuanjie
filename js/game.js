// 捕鱼狂欢节：画布小游戏本体。页面上的按钮和文字由 site.js 负责，两边用 Game 的方法和回调沟通。
import { FISH, HEAD, SEAS, GUNS, SKILLS, RULES } from './data.js'

const TAU = Math.PI * 2
const rand = (a, b) => a + Math.random() * (b - a)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

export class Game {
  // on：{ hud(状态), over(结果), caught(鱼编号), pick(炮) }
  constructor(canvas, path, on) {
    this.canvas = canvas
    this.g = canvas.getContext('2d')
    this.path = path
    this.on = on
    this.pics = {}
    this.gun = 0
    this.running = false
    this.paused = false
    this.sound = null
    this.angle = -Math.PI / 2
    new ResizeObserver(() => this.resize()).observe(canvas)
    this.bindInput()
  }

  /* ---------- 载入与开局 ---------- */

  async load(sea, progress) {
    const names = new Set([sea.bg, sea.king, ...sea.school, ...sea.pool.map(p => p[0]), ...GUNS.map(g => g.img)])
    const need = [...names].filter(n => !this.pics[n])
    let done = 0
    await Promise.all(need.map(n => new Promise((ok, fail) => {
      const pic = new Image()
      pic.onload = () => { this.pics[n] = pic; progress(++done / need.length); ok() }
      pic.onerror = () => fail(new Error(n))
      pic.src = this.path(n)
    })))
  }

  start(sea) {
    Object.assign(this, {
      sea, fish: [], shots: [], nets: [], words: [], bits: [], coins: [], bubbles: [], coin: RULES.coins, shown: RULES.coins,
      left: RULES.seconds, clock: 0, last: 0, wait: 0, cool: 0, kick: 0, flash: 0, shake: 0, combo: 0, comboLeft: 0, best: 0,
      count: 0, fired: 0, landed: 0, heads: 0, snipes: 0, marks: [], tide: 0, king: null, won: false, rage: false, supplied: false, hold: false, banner: null, frozen: 0, locked: 0,
      ready: { freeze: 0, lock: 0, bomb: 0 }, running: true, paused: false
    })
    this.resize()
    for (let i = 0; i < 7; i++) this.spawn(rand(this.W * 0.1, this.W * 0.9))
    this.say(sea.name, `先打小鱼攒金币，${FISH[sea.king].name}马上登场`)
    this.pick(0)
    cancelAnimationFrame(this.frame)
    this.frame = requestAnimationFrame(t => this.loop(t))
  }

  pause(on = !this.paused) {
    if (!this.running) return
    this.paused = on
    this.hold = false
    this.last = 0
    this.sendHud()
  }

  stop() { this.running = false; cancelAnimationFrame(this.frame) }

  resize() {
    const box = this.canvas.getBoundingClientRect()
    if (!box.width) return
    const dpr = Math.min(devicePixelRatio || 1, 2)
    this.W = box.width
    this.H = box.height
    this.Z = clamp(Math.min(this.W / 1100, this.H / 560), 0.52, 1.35)
    this.canvas.width = this.W * dpr
    this.canvas.height = this.H * dpr
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (this.sea) this.draw()
  }

  /* ---------- 鱼 ---------- */

  add(id, more = {}) {
    const f = FISH[id], w = f.w * this.Z, dir = more.dir ?? (Math.random() < 0.5 ? 1 : -1)
    const fish = { id, dir, x: dir > 0 ? -w * 0.6 : this.W + w * 0.6, y: rand(this.H * 0.17, this.H * 0.68), hp: f.hp, full: f.hp, hurt: 0, phase: rand(0, 6), speed: f.speed * rand(0.85, 1.15) * Math.max(this.Z, 0.7), ...more }
    fish.at = fish.y
    this.fish.push(fish)
    return fish
  }

  school(id, x) {
    const dir = Math.random() < 0.5 ? 1 : -1, y = rand(this.H * 0.18, this.H * 0.62), gap = FISH[id].w * 0.8 * this.Z
    for (let i = 0; i < 4; i++) this.add(id, { dir, y: y + (i % 2 ? 24 : -14) * this.Z, speed: FISH[id].speed * Math.max(this.Z, 0.7), x: (x ?? (dir > 0 ? -60 : this.W + 60)) - dir * i * gap })
  }

  spawn(x) {
    if (Math.random() < 0.42) return this.school(this.sea.school[Math.random() * 2 | 0], x)
    let r = Math.random() * this.sea.pool.reduce((n, p) => n + p[1], 0)
    const id = this.sea.pool.find(p => (r -= p[1]) < 0)[0]
    this.add(id, x == null ? {} : { x })
  }

  tideCome() {
    this.tide++
    this.say('鱼潮来了', '左一网，右一网，换大炮捞个爽')
    this.tone(220, 660, 0.7, 'triangle', 0.1)
    const dir = this.tide % 2 ? 1 : -1, [a, b] = this.sea.school
    for (let i = 0; i < 26; i++) {
      this.add(i % 5 === 4 ? this.sea.pool[1][0] : i % 2 ? a : b, { dir, x: (dir > 0 ? -60 : this.W + 60) - dir * i * 42 * this.Z, y: this.H * (0.4 + Math.sin(i * 0.8) * 0.17), speed: 104 * Math.max(this.Z, 0.7) })
    }
  }

  kingCome() {
    const f = FISH[this.sea.king]
    this.king = this.add(this.sea.king, { y: this.H * 0.38, dir: 1 })
    this.say(`鱼王 ${f.name}`, '它不会逃走，打空它的血就赢')
    this.tone(90, 240, 0.9, 'sawtooth', 0.1)
  }

  /* ---------- 开炮与技能 ---------- */

  base() { return [this.W / 2, this.H - 50 * this.Z] }

  aimAt(x, y) {
    const [bx, by] = this.base()
    this.angle = clamp(Math.atan2(Math.min(y, by - 4) - by, x - bx), 0.16 - Math.PI, -0.16)
  }

  // 换到狙击炮要等它装填，不能靠来回换炮跳过冷却
  pick(n) {
    if (GUNS[n].snipe && this.gun !== n && this.running) this.cool = this.loading = Math.max(this.cool, 0.3)
    this.gun = n
    this.on.pick(n)
  }

  fire() {
    if (!this.running || this.paused || this.cool > 0 || this.shots.length > 11) return
    if (this.coin < GUNS[this.gun].cost) {
      if (this.coin < 1) return
      this.pick(GUNS.findLastIndex(g => !g.snipe && g.cost <= this.coin))
    }
    const gun = GUNS[this.gun]
    this.coin -= gun.cost
    this.cool = this.loading = gun.reload
    this.fired++
    this.kick = this.flash = 1
    const [bx, by] = this.base(), len = (gun.snipe ? 138 : 116) * this.Z
    this.shots.push({ x: bx + Math.cos(this.angle) * len, y: by + Math.sin(this.angle) * len, a: this.angle, gun: this.gun })
    if (gun.snipe) { this.tone(900, 50, 0.32, 'sawtooth', 0.13); if (!calm) this.shake = 0.25 } else this.tone(280 - this.gun * 55, 70, 0.14, 'triangle', 0.15)
  }

  skill(id) {
    if (!this.running || this.paused || this.ready[id] > 0) return
    const s = SKILLS[id]
    this.ready[id] = s.cool
    if (id === 'freeze') { this.frozen = s.time; this.tone(1800, 500, 0.5, 'sine', 0.1); this.say('冰冻', `${s.time} 秒内鱼都不动`) }
    if (id === 'lock') { this.locked = s.time; this.tone(500, 1000, 0.3, 'square', 0.05); this.say('锁定', '炮口自动跟住最值钱的鱼') }
    if (id === 'bomb') {
      this.shake = calm ? 0 : 1
      this.tone(160, 40, 0.8, 'sawtooth', 0.14)
      for (let i = 0; i < 7; i++) this.nets.push({ x: this.W * (0.1 + i * 0.133), y: this.H * (0.3 + (i % 2) * 0.26), r: 130 * this.Z, t: 0.7, life: 0.7, color: '#ffc46a', turn: i })
      for (const f of [...this.fish]) if (f.dying == null && f.x > 0 && f.x < this.W) this.damage(f, s.damage)
      this.burst(this.W / 2, this.H * 0.4, 70, '#ffc46a', 520)
    }
    this.sendHud()
  }

  target() {
    const seen = this.fish.filter(f => f.dying == null && f.x > this.W * 0.04 && f.x < this.W * 0.96)
    return seen.sort((a, b) => FISH[b.id].coin - FISH[a.id].coin)[0]
  }

  near(f, x, y, r) {
    const w = FISH[f.id].w * this.Z, off = clamp(x - f.x, -w * 0.34, w * 0.34)
    return Math.hypot(x - f.x - off, y - f.at) < w * 0.14 + r
  }

  isHead(f, x) {
    const [a, b] = FISH[f.id].head ?? HEAD, at = (x - f.x) * f.dir / (FISH[f.id].w * this.Z)
    return at >= a && at <= b
  }

  hit(s, target) {
    const gun = GUNS[s.gun], r = gun.net * this.Z, head = this.isHead(target, s.x)
    // 狙击炮穿透：一发打中线上所有鱼，每条只算一次，命中率也只算一次
    if (gun.snipe) (s.passed ??= new Set()).add(target); else s.gone = true
    if (!s.landed) { s.landed = true; this.landed++ }
    this.marks.push({ x: s.x, y: s.y, t: 0.28, head })
    if (head) {
      this.heads++
      this.words.push({ x: s.x, y: s.y - 26 * this.Z, text: '爆头', t: 0.8, head: true })
      this.tone(1500, 2100, 0.09, 'square', 0.05)
    }
    this.nets.push({ x: s.x, y: s.y, r, t: 0.5, life: 0.5, color: gun.color, turn: rand(0, 1) })
    this.burst(s.x, s.y, 12, gun.color, 170)
    this.tone(420, 150, 0.1, 'sine', 0.07)
    for (const f of this.fish) if (f.dying == null && (f === target || !gun.snipe && this.near(f, s.x, s.y, r * 0.72))) this.damage(f, gun.damage * (head && f === target ? RULES.headshot : 1), gun)
  }

  damage(f, n, gun) {
    f.hp -= n
    f.hurt = 0.12
    if (f.hp > 0) return
    if (gun?.snipe) this.snipes++
    this.kill(f)
  }

  kill(f) {
    const k = FISH[f.id], big = k.coin > 40
    this.count++
    this.combo = this.comboLeft > 0 ? this.combo + 1 : 1
    this.comboLeft = 2.2
    this.best = Math.max(this.best, this.combo)
    const gain = k.coin + (this.combo >= 3 ? Math.min(3, this.combo - 2) : 0)
    f.dying = 0.55
    this.words.push({ x: f.x, y: f.at, text: `+${gain}`, t: 1.1, big })
    const n = Math.min(k.king ? 40 : 14, 2 + Math.ceil(gain / 6))
    for (let i = 0; i < n; i++) this.coins.push({ x: f.x, y: f.at, vx: rand(-190, 190), vy: rand(-240, -20), age: 0, delay: i * 0.025, worth: i ? 0 : gain })
    this.burst(f.x, f.at, big ? 60 : 16, '#ffe08a', big ? 340 : 170)
    if (k.king) for (const c of ['#ff5a45', '#ffd27a', '#7ff0e0']) this.burst(f.x, f.at, 50, c, 560)
    if (big && !calm) this.shake = k.king ? 1 : 0.4
    this.tone(700, 1250, 0.16)
    if (big) this.tone(180, 60, 0.5, 'sawtooth', 0.1)
    if (k.king) { this.won = true; this.king = null; this.say(`捕到${k.name}`, '一网，一网，又一网，鱼王见你都发慌') }
    this.on.caught(f.id)
  }

  burst(x, y, n, color, force) {
    if (this.bits.length > 420) return
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), v = rand(0.25, 1) * force
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: rand(0.3, 0.9), r: rand(1.2, 3.8) * this.Z, color })
    }
  }

  say(text, small) { this.banner = { text, small, t: 2.4 } }

  /* ---------- 每一帧 ---------- */

  loop(now) {
    if (!this.running) return
    const d = Math.min(0.04, this.last ? (now - this.last) / 1000 : 0)
    this.last = now
    if (!this.paused) this.step(d)
    if (this.running) { this.draw(); this.frame = requestAnimationFrame(t => this.loop(t)) }
  }

  step(d) {
    const fade = (k, v) => { this[k] = Math.max(0, this[k] - d * v) }
    this.clock += d; this.left -= d; this.wait -= d; this.cool -= d; this.comboLeft -= d
    fade('kick', 7); fade('flash', 11); fade('shake', 2); fade('frozen', 1); fade('locked', 1)
    for (const k in this.ready) this.ready[k] = Math.max(0, this.ready[k] - d)
    if (this.comboLeft <= 0) this.combo = 0
    if (this.locked > 0) { const t = this.target(); if (t) this.aimAt(t.x, t.at) }
    if (this.hold) this.fire()
    if (this.wait < 0 && this.fish.length < 26) { this.spawn(); this.wait = 0.95 }
    if (!this.king && !this.won && this.left < RULES.kingAt) this.kingCome()
    if (this.tide < 2 && this.left < RULES.tides[this.tide]) this.tideCome()
    if (this.king && !this.rage && this.king.hp < this.king.full / 2) {
      this.rage = true; this.king.speed *= 1.8; this.say('它急了', '游得更快，炮口多提前一点'); this.tone(160, 60, 0.7, 'sawtooth', 0.1)
    }
    this.moveFish(d); this.moveShots(d); this.moveCoins(d)
    for (const p of this.bits) { p.t -= d; p.x += p.vx * d; p.y += p.vy * d; p.vx *= 0.96; p.vy *= 0.96 }
    for (const list of ['bits', 'nets', 'words', 'marks']) { if (list !== 'bits') for (const o of this[list]) o.t -= d; this[list] = this[list].filter(o => o.t > 0) }
    if (this.banner && (this.banner.t -= d) < 0) this.banner = null
    this.shown += (this.coin - this.shown) * Math.min(1, d * 14)
    const quiet = !this.shots.length && !this.coins.length && !this.fish.some(f => f.dying > 0)
    if (this.coin < 1 && quiet && !this.supplied && !this.won) { this.supplied = true; this.coin = RULES.supply; this.say('补给到了', `送你 ${RULES.supply} 枚金币，每局一次`) }
    this.sendHud()
    if ((this.won && quiet) || this.left <= 0 || (this.coin < 1 && quiet)) this.finish()
  }

  moveFish(d) {
    for (const f of this.fish) {
      f.hurt -= d
      if (f.dying != null) { f.dying -= d; continue }
      if (this.frozen > 0) continue
      f.x += f.dir * f.speed * d
      f.at = f.y + Math.sin(this.clock * 1.1 + f.phase) * 10 * this.Z
      if (FISH[f.id].king && (f.dir > 0 ? f.x > this.W * 0.84 : f.x < this.W * 0.16)) { f.dir *= -1; f.y = rand(this.H * 0.26, this.H * 0.5) }
    }
    this.fish = this.fish.filter(f => {
      if (f.dying != null) return f.dying > 0
      const w = FISH[f.id].w * this.Z * 0.7
      return f.dir > 0 ? f.x < this.W + w : f.x > -w
    })
  }

  moveShots(d) {
    // 每一小步不超过约 7 像素，子弹再快也不会穿过鱼
    for (const s of this.shots) for (let n = Math.ceil(GUNS[s.gun].speed * d / 7), v = GUNS[s.gun].speed * Math.max(this.Z, 0.75) * d / n; n > 0 && !s.gone; n--) {
      s.x += Math.cos(s.a) * v
      s.y += Math.sin(s.a) * v
      const f = this.fish.find(f => f.dying == null && !s.passed?.has(f) && this.near(f, s.x, s.y, 3))
      if (f) this.hit(s, f)
    }
    this.shots = this.shots.filter(s => !s.gone && s.y > -30 && s.x > -30 && s.x < this.W + 30)
  }

  moveCoins(d) {
    const tx = 44, ty = 38
    for (const c of this.coins) {
      c.delay -= d
      if (c.delay > 0) continue
      c.age += d
      if (c.age < 0.42) { c.x += c.vx * d; c.y += c.vy * d; c.vy += 420 * d; continue }
      const k = Math.min(1, d * (5 + c.age * 9))
      c.x += (tx - c.x) * k
      c.y += (ty - c.y) * k
      if (Math.hypot(c.x - tx, c.y - ty) < 18 || c.age > 1.6) { c.done = true; this.coin += c.worth; if (c.worth) this.tone(1300, 1750, 0.08, 'sine', 0.06) }
    }
    this.coins = this.coins.filter(c => !c.done)
  }

  sendHud() {
    const k = this.king
    this.on.hud({ coin: Math.round(this.shown), left: Math.max(0, Math.ceil(this.left)), king: this.won ? 0 : k ? Math.max(0, k.hp / k.full) : 1, ready: this.ready, active: { freeze: this.frozen > 0, lock: this.locked > 0 }, paused: this.paused })
  }

  finish() {
    this.running = false
    this.coin += this.coins.reduce((n, c) => n + c.worth, 0)
    const left = Math.max(0, Math.ceil(this.left))
    const rank = !this.won ? 'C' : left >= 50 ? 'S' : left >= 25 ? 'A' : 'B'
    this.tone(this.won ? 520 : 300, this.won ? 1300 : 120, 0.6, 'triangle', 0.12)
    this.on.over({ won: this.won, rank, left, coin: this.coin, count: this.count, combo: this.best, heads: this.heads, snipes: this.snipes, aim: this.fired ? Math.min(100, Math.round(this.landed / this.fired * 100)) : 0, headRate: this.landed ? Math.round(this.heads / this.landed * 100) : 0, score: this.coin + this.heads * RULES.headScore + (this.won ? left * RULES.timeScore : 0) })
  }

  /* ---------- 画面 ---------- */

  dot(x, y, r, fill) { const g = this.g; g.fillStyle = fill; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill() }

  shade(x0, y0, x1, y1, ...stops) { const q = this.g.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => q.addColorStop(i / (stops.length - 1), c)); return q }

  glow(x, y, r, color, alpha) {
    const g = this.g, q = g.createRadialGradient(x, y, 0, x, y, r)
    q.addColorStop(0, '#fff'); q.addColorStop(0.3, color); q.addColorStop(1, 'transparent')
    g.globalAlpha = alpha; this.dot(x, y, r, q); g.globalAlpha = 1
  }

  write(text, x, y, px, color) {
    const g = this.g
    g.font = `900 ${px}px Huanjie, "PingFang SC", "Microsoft YaHei", sans-serif`
    g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = px * 0.2
    g.strokeStyle = '#3a0f08'; g.strokeText(text, x, y)
    g.fillStyle = this.shade(0, y - px, 0, y, '#fffbe0', color); g.fillText(text, x, y)
  }

  draw() {
    const g = this.g
    g.save()
    if (this.shake > 0) g.translate(rand(-9, 9) * this.shake, rand(-9, 9) * this.shake)
    this.drawSea()
    for (const f of [...this.fish].sort((a, b) => FISH[b.id].w - FISH[a.id].w)) this.drawFish(f)
    if (this.frozen > 0) { g.globalAlpha = Math.min(0.22, this.frozen * 0.2); g.fillStyle = '#bfeaff'; g.fillRect(0, 0, this.W, this.H); g.globalAlpha = 1 }
    this.nets.forEach(n => this.drawNet(n))
    g.globalCompositeOperation = 'lighter'
    this.shots.forEach(s => this.drawShot(s))
    for (const p of this.bits) { g.globalAlpha = Math.min(1, p.t * 2.4); this.dot(p.x, p.y, p.r, p.color) }
    g.globalAlpha = 1
    g.globalCompositeOperation = 'source-over'
    if (this.locked > 0) this.drawLock()
    this.drawSight()
    this.marks.forEach(m => this.drawMark(m))
    this.drawGun()
    this.coins.forEach(c => c.delay > 0 || this.drawCoin(c))
    for (const w of this.words) { g.globalAlpha = Math.min(1, w.t * 2); this.write(w.text, w.x, w.y - (1.1 - w.t) * 54, (w.big ? 48 : w.head ? 30 : 26) * Math.max(this.Z, 0.72), w.head ? '#ff4a32' : '#ffb11f') }
    g.globalAlpha = 1
    if (this.combo >= 3) this.write(`连中 ${this.combo}`, this.W - 88 * Math.max(this.Z, 0.8), this.H * 0.44, 34 * Math.max(this.Z, 0.72), '#ff7a3b')
    g.restore()
    this.drawBanner()
  }

  drawSea() {
    const g = this.g, pic = this.pics[this.sea.bg]
    if (!pic) return
    const k = Math.max(this.W / pic.width, this.H / pic.height) * 1.04, w = pic.width * k, h = pic.height * k
    g.drawImage(pic, (this.W - w) / 2 + (calm ? 0 : Math.sin(this.clock * 0.18) * w * 0.012), this.H - h * 0.985, w, h)
    g.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 5; i++) {
      const x = this.W * (0.02 + i * 0.2) + Math.sin(this.clock * 0.3 + i * 2) * this.W * 0.05
      g.fillStyle = this.shade(0, 0, 0, this.H * 0.85, `rgba(255,225,170,${0.05 + 0.025 * Math.sin(this.clock * 0.7 + i * 1.7)})`, 'transparent')
      g.beginPath(); g.moveTo(x, -5); g.lineTo(x + this.W * 0.07, -5); g.lineTo(x + this.W * 0.24, this.H); g.lineTo(x + this.W * 0.1, this.H); g.fill()
    }
    g.globalCompositeOperation = 'source-over'
    while (this.bubbles.length < 26) this.bubbles.push({ x: rand(0, this.W), y: rand(0, this.H), r: rand(1.5, 5) * this.Z, v: rand(18, 50) })
    for (const b of this.bubbles) {
      if (!this.paused) b.y -= b.v * 0.016
      if (b.y < -8) { b.y = this.H; b.x = rand(0, this.W) }
      const x = b.x + Math.sin(this.clock * 1.6 + b.v) * 5
      g.strokeStyle = '#ffffff70'; g.lineWidth = 1; g.beginPath(); g.arc(x, b.y, b.r, 0, TAU); g.stroke()
    }
  }

  // 把鱼切成竖条分别上下移动，尾巴就摆起来了
  drawFish(f) {
    const g = this.g, k = FISH[f.id], pic = this.pics[f.id], w = k.w * this.Z, h = w * pic.height / pic.width
    const n = Math.round(clamp(w / 9, 8, 30)), sw = pic.width / n, dw = w / n
    let turn = Math.cos(this.clock * 1.1 + f.phase) * 0.05, grow = 1, alpha = 1
    if (f.dying != null) { const q = 1 - f.dying / 0.55; turn += Math.sin(q * 34) * 0.35; grow = 1 - q * 0.55; alpha = 1 - q * q }
    if (k.king) { g.globalCompositeOperation = 'lighter'; this.glow(f.x, f.at, w * 0.6, this.rage ? '#ff4a2a66' : '#ff9d2e55', 0.5); g.globalCompositeOperation = 'source-over' }
    g.save()
    g.translate(f.x, f.at); g.scale(f.dir * grow, grow); g.rotate(turn)
    const strips = () => {
      for (let i = 0; i < n; i++) {
        const u = 1 - i / n, y = Math.sin(this.clock * (this.frozen > 0 ? 0 : 3 + k.speed * 0.05) + f.phase - u * 3.4) * u * u * h * 0.13 * k.wag
        g.drawImage(pic, i * sw, 0, Math.min(sw + 1, pic.width - i * sw), pic.height, -w / 2 + i * dw, -h / 2 + y, dw + 0.8, h)
      }
    }
    g.globalAlpha = alpha
    strips()
    if (f.hurt > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha * 0.4; strips() }
    g.restore()
    if (f.full > 3 && f.hp < f.full && f.dying == null && !k.king) {
      const bw = w * 0.5, x = f.x - bw / 2, y = f.at - h / 2 - 12
      g.fillStyle = '#2a0d08b0'; g.beginPath(); g.roundRect(x - 1, y - 1, bw + 2, 7, 4); g.fill()
      g.fillStyle = '#ffd27a'; g.beginPath(); g.roundRect(x, y, Math.max(4, bw * f.hp / f.full), 5, 3); g.fill()
    }
  }

  drawShot(s) {
    const g = this.g, c = GUNS[s.gun].color, len = (52 + s.gun * 12) * this.Z, x = s.x - Math.cos(s.a) * len, y = s.y - Math.sin(s.a) * len
    g.strokeStyle = this.shade(x, y, s.x, s.y, 'transparent', c); g.lineCap = 'round'; g.lineWidth = (7 + s.gun * 2.6) * this.Z
    g.beginPath(); g.moveTo(x, y); g.lineTo(s.x, s.y); g.stroke()
    this.glow(s.x, s.y, (18 + s.gun * 6) * this.Z, c, 0.95)
  }

  drawNet(n) {
    const g = this.g, q = 1 - n.t / n.life, r = n.r * Math.min(1, 0.35 + q * 2.4), alpha = Math.min(1, n.t * 3.4), part = TAU / 12
    this.glow(n.x, n.y, r * 1.1, n.color + '44', alpha * 0.4)
    g.save()
    g.translate(n.x, n.y); g.rotate(n.turn + q * 0.35); g.globalAlpha = alpha; g.strokeStyle = n.color; g.lineWidth = 2.4 * Math.max(this.Z, 0.7)
    for (let j = 1; j < 5; j++) {
      const ring = r * j / 4
      g.beginPath(); g.moveTo(ring, 0)
      for (let i = 1; i <= 12; i++) { const a = i * part, m = a - part / 2; g.quadraticCurveTo(Math.cos(m) * ring * 0.9, Math.sin(m) * ring * 0.9, Math.cos(a) * ring, Math.sin(a) * ring) }
      g.stroke()
    }
    for (let i = 0; i < 12; i++) { const x = Math.cos(i * part) * r, y = Math.sin(i * part) * r; g.beginPath(); g.moveTo(0, 0); g.lineTo(x, y); g.stroke(); this.dot(x, y, 2.4, '#fff') }
    g.restore()
  }

  drawLock() {
    const t = this.target()
    if (!t) return
    const g = this.g, r = Math.max(30, FISH[t.id].w * this.Z * 0.36)
    g.save(); g.translate(t.x, t.at); g.rotate(this.clock * 1.5); g.strokeStyle = '#ff5a45'; g.lineWidth = 3
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0, 0, r, i * TAU / 4 + 0.25, i * TAU / 4 + 1.25); g.stroke() }
    g.restore()
  }

  // 准星；狙击炮多一条瞄准线和装填进度
  drawSight() {
    const g = this.g, gun = GUNS[this.gun], [bx, by] = this.base(), ready = this.cool <= 0
    let [x, y] = this.mouse ?? []
    if (gun.snipe) {
      const cx = Math.cos(this.angle), cy = Math.sin(this.angle), far = Math.hypot(this.W, this.H)
      g.strokeStyle = this.shade(bx, by, bx + cx * far, by + cy * far, ready ? '#ff3b24' : '#ff3b2466', '#ff3b2455'); g.lineWidth = 2.5
      g.beginPath(); g.moveTo(bx + cx * 116 * this.Z, by + cy * 116 * this.Z); g.lineTo(bx + cx * far, by + cy * far); g.stroke()
    }
    if (x == null) return
    const r = gun.snipe ? 24 : 13, gap = gun.snipe ? 7 : 5
    for (const [w, c] of [[4, '#2a0d0899'], [2, gun.snipe ? '#ff5a45' : '#fff6d2']]) {
      g.strokeStyle = c; g.lineWidth = w; g.beginPath()
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + a * gap, y + b * gap); g.lineTo(x + a * r, y + b * r) }
      g.stroke()
      if (gun.snipe) { g.beginPath(); g.arc(x, y, r, -TAU / 4, -TAU / 4 + TAU * (ready ? 1 : 1 - this.cool / this.loading)); g.stroke() }
    }
  }

  drawMark(m) {
    const g = this.g, r = (m.head ? 17 : 11) + (0.28 - m.t) * 30
    g.globalAlpha = Math.min(1, m.t * 6); g.strokeStyle = m.head ? '#ff3b24' : '#fff'; g.lineWidth = m.head ? 4 : 2.5; g.lineCap = 'round'; g.beginPath()
    for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { g.moveTo(m.x + a * 5, m.y + b * 5); g.lineTo(m.x + a * r * 0.8, m.y + b * r * 0.8) }
    g.stroke(); g.globalAlpha = 1
  }

  drawGun() {
    const g = this.g, pic = this.pics[GUNS[this.gun].img], [bx, by] = this.base(), h = (GUNS[this.gun].snipe ? 214 : 158 + this.gun * 10) * this.Z, w = h * pic.width / pic.height, axis = 0.64
    g.fillStyle = '#1a0a0a8c'; g.beginPath(); g.ellipse(bx, this.H - 3, w * 0.62, 13 * this.Z, 0, 0, TAU); g.fill()
    g.save(); g.translate(bx, by); g.rotate(this.angle + Math.PI / 2); g.translate(0, this.kick * 11 * this.Z)
    g.drawImage(pic, 0, 0, pic.width, pic.height * 0.73, -w / 2, -h * axis, w, h * 0.73)
    if (this.flash > 0) { g.globalCompositeOperation = 'lighter'; this.glow(0, -h * axis - 6 * this.Z, (40 + this.gun * 14) * this.Z, GUNS[this.gun].color, this.flash) }
    g.restore()
    g.drawImage(pic, 0, pic.height * 0.7, pic.width, pic.height * 0.3, bx - w / 2, by + h * (0.7 - axis), w, h * 0.3)
  }

  drawCoin(c) {
    const g = this.g, w = Math.abs(Math.cos(c.age * 11 + c.vx)) * 9 * this.Z + 2, r = 11 * this.Z
    g.fillStyle = '#a35c00'; g.beginPath(); g.ellipse(c.x, c.y + 1.5, w + 1, r + 1, 0, 0, TAU); g.fill()
    g.fillStyle = this.shade(c.x - w, c.y - r, c.x + w, c.y + r, '#fff6b8', '#ffc62e', '#e38a00'); g.beginPath(); g.ellipse(c.x, c.y, w, r, 0, 0, TAU); g.fill()
  }

  drawBanner() {
    const b = this.banner, g = this.g
    if (!b) return
    const y = this.H * 0.3, z = Math.max(this.Z, 0.75)
    g.globalAlpha = Math.max(0, Math.min(1, b.t * 2, (2.4 - b.t) * 5))
    g.fillStyle = this.shade(0, 0, this.W, 0, 'transparent', '#5c130dd9', 'transparent'); g.fillRect(0, y - 54 * z, this.W, 98 * z)
    this.write(b.text, this.W / 2, y, 42 * z, '#ffc13d')
    g.font = `600 ${Math.max(14, 17 * this.Z)}px "PingFang SC", "Microsoft YaHei", sans-serif`; g.fillStyle = '#fff1dc'; g.fillText(b.small, this.W / 2, y + 30 * Math.max(this.Z, 0.8))
    g.globalAlpha = 1
  }

  /* ---------- 操作与声音 ---------- */

  bindInput() {
    const c = this.canvas
    const aim = e => { const b = c.getBoundingClientRect(); this.mouse = [e.clientX - b.left, e.clientY - b.top]; if (!(this.locked > 0) && this.running) this.aimAt(e.clientX - b.left, e.clientY - b.top) }
    c.addEventListener('pointermove', aim)
    c.addEventListener('pointerleave', () => { this.mouse = null })
    c.addEventListener('pointerdown', e => { aim(e); this.hold = true; this.fire(); try { c.setPointerCapture(e.pointerId) } catch { /* 旧浏览器没有也能玩 */ } })
    for (const t of ['pointerup', 'pointercancel', 'blur']) c.addEventListener(t, () => { this.hold = false })
    c.addEventListener('keydown', e => {
      if (!this.running) return
      const k = e.key.toLowerCase(), skill = Object.keys(SKILLS).find(s => SKILLS[s].key === k)
      if (k === 'arrowleft') this.angle = Math.max(0.16 - Math.PI, this.angle - 0.08)
      else if (k === 'arrowright') this.angle = Math.min(-0.16, this.angle + 0.08)
      else if (k === ' ') this.fire()
      else if ('1234'.includes(k)) this.pick(k - 1)
      else if (k === 'p') this.pause()
      else if (skill) this.skill(skill)
      else return
      e.preventDefault()
    })
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(true) })
  }

  toggleSound() {
    if (this.sound) { this.sound.close(); this.sound = null } else this.sound = new (window.AudioContext || window.webkitAudioContext)()
    this.tone(700, 1200, 0.15)
    return !!this.sound
  }

  tone(from, to, time, type = 'sine', loud = 0.12) {
    if (!this.sound) return
    const o = this.sound.createOscillator(), v = this.sound.createGain(), t = this.sound.currentTime
    o.type = type
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + time)
    v.gain.setValueAtTime(loud, t); v.gain.exponentialRampToValueAtTime(0.001, t + time)
    o.connect(v).connect(this.sound.destination); o.start(); o.stop(t + time)
  }
}

export { SEAS }
