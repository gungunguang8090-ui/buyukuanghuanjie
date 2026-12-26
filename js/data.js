// 游戏数值都在这里：想改难度、换鱼、加海域，只动这个文件。
// hp 是 1 级炮要打中的次数，coin 是捕到后的金币，w 是画面宽度，speed 是游速，wag 是摆尾幅度。
// head 是鱼头的位置：从鱼身中心往前算，占身长的比例；不写就用 HEAD。打中鱼头伤害翻倍。
export const HEAD = [0.3, 0.6]
export const FISH = {
  clown: { name: '小丑鱼', hp: 1, coin: 2, w: 74, speed: 64, wag: 1, tip: '成群出现，开局先打它攒金币。' },
  butterfly: { name: '蝴蝶鱼', hp: 1, coin: 3, w: 80, speed: 58, wag: 0.8, tip: '四条一队，一网常能捞两条。' },
  tang: { name: '蓝吊', hp: 3, coin: 5, w: 88, speed: 76, wag: 1, tip: '游得快，炮口要提前一点。' },
  puffer: { name: '河豚', hp: 6, coin: 10, w: 100, speed: 34, wag: 0.4, tip: '慢吞吞的，最适合练瞄准。' },
  lionfish: { name: '狮子鱼', hp: 8, coin: 13, w: 122, speed: 42, wag: 0.6, tip: '个头大，不容易打空。' },
  goldfish: { name: '锦尾金鱼', hp: 10, coin: 16, w: 132, speed: 40, wag: 0.9, tip: '尾巴很长，瞄头，别瞄尾巴。' },
  jelly: { name: '灯笼水母', hp: 11, coin: 18, w: 128, speed: 26, wag: 0.5, tip: '全场最慢，锁定都不用开。' },
  turtle: { name: '海龟', hp: 15, coin: 24, w: 150, speed: 38, wag: 0.3, tip: '血厚但稳，换 2 级炮打。' },
  lobster: { name: '红甲龙虾', hp: 19, coin: 30, w: 150, speed: 46, wag: 0.3, tip: '钳子硬，换大炮打才划算。' },
  octopus: { name: '章鱼', hp: 23, coin: 36, w: 172, speed: 36, wag: 0.6, head: [-0.5, -0.2], tip: '圆脑袋长在后面，爆头要瞄身后。' },
  mahi: { name: '鬼头刀', hp: 28, coin: 46, w: 190, speed: 84, wag: 1, tip: '又快又硬，锁定时再打。' },
  sword: { name: '剑鱼', hp: 36, coin: 60, w: 236, speed: 92, wag: 0.8, tip: '全场最快，追不上就放它走。' },
  hammer: { name: '双髻鲨', hp: 54, coin: 90, w: 290, speed: 54, wag: 0.8, tip: '普通鱼里最值钱的一条。' },
  king1: { name: '翡翠宝龟', hp: 420, coin: 300, w: 380, speed: 34, wag: 0.4, king: true, tip: '背着一壳金币，走得慢，适合第一次打鱼王。' },
  king2: { name: '赤金狮龙', hp: 900, coin: 500, w: 420, speed: 44, wag: 0.8, king: true, tip: '半血后突然加速，留一个冰冻给它。' },
  king3: { name: '冰晶海龙', hp: 1400, coin: 800, w: 450, speed: 52, wag: 0.9, king: true, tip: '血最厚、游得最快，要靠鱼潮攒够金币。' }
}

// pool：[鱼, 出现的权重]；school：成队出现的小鱼
export const SEAS = [
  { id: 'reef', name: '灯笼珊瑚湾', level: '入门', bg: 'bg1', king: 'king1', school: ['clown', 'butterfly'],
    pool: [['tang', 5], ['puffer', 5], ['lionfish', 4], ['jelly', 3], ['turtle', 3], ['lobster', 1]] },
  { id: 'park', name: '沉没游乐场', level: '进阶', bg: 'bg2', king: 'king2', school: ['butterfly', 'tang'],
    pool: [['puffer', 4], ['goldfish', 5], ['jelly', 3], ['turtle', 3], ['octopus', 3], ['mahi', 2], ['hammer', 1]] },
  { id: 'palace', name: '夜宴龙宫', level: '高手', bg: 'bg3', king: 'king3', school: ['clown', 'tang'],
    pool: [['goldfish', 4], ['lionfish', 3], ['lobster', 4], ['octopus', 3], ['mahi', 3], ['sword', 2], ['hammer', 2]] }
]

// snipe：穿透，瞄准线上的鱼全打中；没有网，带瞄准线
export const GUNS = [
  { img: 'gun1', name: '一级炮', cost: 1, damage: 1, reload: 0.16, speed: 820, net: 48, color: '#ffd27a' },
  { img: 'gun2', name: '二级炮', cost: 2, damage: 2, reload: 0.16, speed: 820, net: 70, color: '#ff9a5a' },
  { img: 'gun3', name: '三级炮', cost: 3, damage: 3, reload: 0.16, speed: 820, net: 98, color: '#7ff0e0' },
  { img: 'gun4', name: '狙击炮', cost: 10, damage: 20, reload: 0.6, speed: 2400, net: 20, color: '#ff5a45', snipe: true }
]

// 技能不花金币，只有冷却时间（秒）
export const SKILLS = {
  freeze: { name: '冰冻', key: 'q', cool: 22, time: 4 },
  lock: { name: '锁定', key: 'w', cool: 26, time: 6 },
  bomb: { name: '灯笼雷', key: 'e', cool: 32, damage: 5 }
}

export const RULES = { seconds: 120, coins: 100, headshot: 2, headScore: 2, timeScore: 10, supply: 40, kingAt: 110, tides: [84, 40] }
