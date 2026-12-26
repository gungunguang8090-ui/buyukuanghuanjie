// 页面部分：选海域、抬头信息、技能和炮台按钮、结算、图鉴。
import { FISH, SEAS, GUNS, SKILLS } from './data.js'
import { Game } from './game.js'

const $ = id => document.getElementById(id)
const path = name => window.HUANJIE_FILES?.[name] ?? `img/${name}.webp`
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('huanjie.' + k)) ?? d } catch { return d } },
  set(k, v) { try { localStorage.setItem('huanjie.' + k, JSON.stringify(v)) } catch { /* 无痕模式存不了，不影响玩 */ } }
}
const found = new Set(store.get('found', []))
const best = store.get('best', {})
const home = 'https://buyukuanghuanjie.cn/'
let sea = 0, report = ''

const game = new Game($('sea'), path, {
  pick: n => $('guns').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === n)),
  caught: id => { if (!found.has(id)) { found.add(id); store.set('found', [...found]); drawDex() } },
  hud(s) {
    put('coin', s.coin); put('left', s.left); put('pause', s.paused ? '继续' : '暂停')
    $('kbar').style.width = s.king * 100 + '%'
    for (const b of $('skills').children) {
      b.style.setProperty('--cd', s.ready[b.dataset.id] / SKILLS[b.dataset.id].cool)
      b.classList.toggle('hot', !!s.active[b.dataset.id])
    }
  },
  over(r) {
    const s = SEAS[sea], king = FISH[s.king].name, old = best[s.id] ?? 0
    if (r.score > old) { best[s.id] = r.score; store.set('best', best) }
    $('rank').textContent = r.rank
    $('rank').hidden = false
    $('ct').textContent = r.won ? `捕到${king}` : `${king}溜了`
    $('cp').textContent = `${honor(r)}${r.won ? `，还剩 ${r.left} 秒` : ''}，捕到 ${r.count} 条鱼，手里 ${r.coin} 枚金币。`
    $('stats').innerHTML = [['命中率', r.aim + '%'], ['爆头', r.heads], ['狙杀', r.snipes], ['最高连中', r.combo]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')
    $('stats').hidden = false
    $('go').textContent = '再来一局'
    report = r.won ? `我在捕鱼狂欢节捕到了${king}，爆头 ${r.heads} 次，评级 ${r.rank}，${r.score} 分！鱼王见我都发慌，你来试试：` : `我在捕鱼狂欢节捞了 ${r.count} 条鱼，爆头 ${r.heads} 次，${r.score} 分，差一点就拿下${king}！你来试试：`
    $('share').hidden = false
    $('share').textContent = '复制战绩'
    $('cover').hidden = false
    choose(sea)
    if (r.score > old) $('best').textContent = `新纪录 ${r.score} 分`
    $('go').focus({ preventScroll: true })
  }
})

// 按枪法给个称号
function honor(r) {
  if (r.snipes >= 8 && r.headRate >= 40) return '海底狙神'
  if (r.heads >= 15 && r.headRate >= 35) return '爆头专家'
  if (r.snipes >= 5) return '冷面狙手'
  if (r.aim >= 80) return '百发百中'
  if (r.combo >= 25) return '连捞不停'
  return '下网新兵'
}

function put(id, v) { if ($(id).textContent !== String(v)) $(id).textContent = v }

function choose(n) {
  sea = n
  $('pick').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-checked', i === n))
  const top = best[SEAS[n].id]
  $('best').textContent = top ? `这片海的最好成绩 ${top} 分` : '分数 = 金币 + 爆头 × 2，捕到鱼王后每剩 1 秒加 10 分'
  if (!game.running) $('stage').style.backgroundImage = `url(${path(SEAS[n].bg)})`
}

async function play() {
  const go = $('go'), text = go.textContent
  go.disabled = true
  try { await game.load(SEAS[sea], p => { go.textContent = `正在准备 ${Math.round(p * 100)}%` }) } catch { go.disabled = false; go.textContent = '没加载成功，点这里重试'; return }
  go.disabled = false
  go.textContent = text
  $('kname').textContent = FISH[SEAS[sea].king].name
  $('cover').hidden = true
  $('hud').hidden = false
  game.start(SEAS[sea])
  $('sea').focus({ preventScroll: true })
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true } catch { /* 旧浏览器走下面的老办法 */ }
  const box = document.createElement('textarea')
  box.value = text
  box.style.cssText = 'position:fixed;opacity:0'
  document.body.append(box)
  box.select()
  const ok = document.execCommand('copy')
  box.remove()
  return ok
}

function toStage() { $('stage').scrollIntoView({ block: 'start' }) }

function drawDex() {
  $('found').textContent = `已捕到 ${found.size} / ${Object.keys(FISH).length}`
  const card = ([id, f]) =>
    `<figure class="${found.has(id) ? 'got' : ''}"><div class="pic"><img src="${path(id)}" alt="${f.name}" loading="lazy"></div><h3>${f.name}<span>${f.coin} 金币</span></h3><p>${f.tip}</p></figure>`
  const all = Object.entries(FISH)
  $('dex').innerHTML = all.filter(([, f]) => !f.king).map(card).join('')
  $('kings').innerHTML = all.filter(([, f]) => f.king).map(card).join('')
}

$('pick').innerHTML = SEAS.map(s => `<button role="radio"><img src="${path(s.bg)}" alt="">${s.name}<small>${s.level}，${FISH[s.king].name}</small></button>`).join('')
$('pick').querySelectorAll('button').forEach((b, i) => { b.onclick = () => choose(i) })
$('guns').innerHTML = GUNS.map((g, i) => `<button aria-label="${g.name}，一发 ${g.cost} 金币"><img src="${path(g.img)}" alt="">${g.snipe ? '<i>狙</i>' : ''}${g.cost} 金币</button>`).join('')
$('guns').querySelectorAll('button').forEach((b, i) => { b.onclick = () => game.pick(i) })
$('skills').innerHTML = Object.entries(SKILLS).map(([id, s]) => `<button data-id="${id}">${s.name}<kbd>${s.key.toUpperCase()}</kbd></button>`).join('')
for (const b of $('skills').children) b.onclick = () => game.skill(b.dataset.id)
$('go').onclick = play
$('share').onclick = async () => { $('share').textContent = await copy(report + home) ? '已复制' : '复制失败' }
document.querySelectorAll('#shout button').forEach(b => { b.onclick = async () => { $('copied').textContent = await copy(`${b.textContent} ${home}`) ? '已复制，去粘贴吧' : '没复制上，长按文字手动复制' } })
$('pause').onclick = () => game.pause()
$('sound').onclick = () => { const on = game.toggleSound(); $('sound').textContent = on ? '声音开' : '声音关'; $('sound').setAttribute('aria-pressed', on) }
$('full').onclick = async () => {
  // iPhone 不支持元素全屏，所以同时用样式铺满窗口
  const big = $('stage').classList.toggle('big')
  $('full').textContent = big ? '退出' : '全屏'
  try { if (big) await $('stage').requestFullscreen(); else if (document.fullscreenElement) await document.exitFullscreen() } catch { /* 样式已经铺满 */ }
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) { $('stage').classList.remove('big'); $('full').textContent = '全屏' } })
document.querySelectorAll('[data-play]').forEach(b => { b.onclick = () => { toStage(); if (!game.running) play() } })
document.querySelectorAll('[data-sea]').forEach(b => { b.onclick = () => { game.stop(); choose(+b.dataset.sea); toStage(); play() } })
// 首屏的小鱼：等页面全部显示完再加载，不抢首屏速度；手机只放两条
function swim() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const fish = ['clown', 'tang', 'butterfly', 'clown']
  $('swim').innerHTML = fish.slice(0, innerWidth < 700 ? 2 : 4).map(id => `<span><img src="${path(id)}" alt=""></span>`).join('')
}
if (document.readyState === 'complete') swim(); else addEventListener('load', swim)
choose(0)
drawDex()
