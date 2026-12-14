// Static game data: species roster, variant rules and hint-skill definitions.
// Species ids and rarities must match the server's gacha table.

import taituanImg from "../assets/pets/pet-taituan.webp";
import dianerImg from "../assets/pets/pet-dianer.webp";
import moyuImg from "../assets/pets/pet-moyu.webp";
import yanhuImg from "../assets/pets/pet-yanhu.webp";
import shuangyuImg from "../assets/pets/pet-shuangyu.webp";
import paopaoImg from "../assets/pets/pet-paopao.webp";
import leitingImg from "../assets/pets/pet-leiting.webp";
import xingchenImg from "../assets/pets/pet-xingchen.webp";
import rongyanImg from "../assets/pets/pet-rongyan.webp";
import yueguangImg from "../assets/pets/pet-yueguang.webp";
import tuantuanImg from "../assets/pets/pet-tuantuan.webp";
import lazhuImg from "../assets/pets/pet-lazhu.webp";
import xueqieImg from "../assets/pets/pet-xueqie.webp";
import zhuxiongImg from "../assets/pets/pet-zhuxiong.webp";
import yingmaoImg from "../assets/pets/pet-yingmao.webp";
import leiyunImg from "../assets/pets/pet-leiyun.webp";
import xingheImg from "../assets/pets/pet-xinghe.webp";
import shiguangImg from "../assets/pets/pet-shiguang.webp";

export type Rarity = "common" | "rare" | "epic" | "legendary";
export type Mode = "listening" | "speed" | "dialogue" | "review";

export const RARITY_LABEL: Record<Rarity, string> = {
  common: "普通",
  rare: "稀有",
  epic: "史诗",
  legendary: "传说",
};
export const RARITY_COLOR: Record<Rarity, string> = {
  common: "#8b93b8",
  rare: "#4da3ff",
  epic: "#b06bff",
  legendary: "#ffc93d",
};
export const VARIANT_LABEL = ["普通", "异色", "闪光"] as const;

export type SkillKind =
  | "gloss"
  | "replay"
  | "firstletter"
  | "time"
  | "elim"
  | "slow"
  | "star"
  | "rescue"
  | "reveal";

export interface SkillTier {
  charges: number; // uses per battle
  power: number; // effect strength (seconds / options eliminated / letters shown / free plays)
  note: string; // short human description of this tier
}

export interface Species {
  id: string;
  name: string;
  rarity: Rarity;
  element: string;
  attack: number;
  img: string;
  hueAlt: number; // CSS hue-rotate degrees for the 异色 palette swap
  hueShiny: number; // CSS hue-rotate degrees for the 闪光 palette swap
  blurb: string;
  skill: {
    kind: SkillKind;
    name: string;
    tiers: [SkillTier, SkillTier, SkillTier]; // by variant: 普通 / 异色 / 闪光
  };
}

export const SPECIES: Species[] = [
  {
    id: "taituan",
    name: "苔团子",
    rarity: "common",
    element: "草",
    attack: 16,
    img: taituanImg,
    hueAlt: 80,
    hueShiny: 185,
    blurb: "慢吞吞的苔藓史莱姆，肚子里装着一本小词典。",
    skill: {
      kind: "gloss",
      name: "释义之触",
      tiers: [
        { charges: 2, power: 1, note: "每场 2 次，显示本题中文释义" },
        { charges: 3, power: 1, note: "每场 3 次，显示本题中文释义" },
        { charges: 4, power: 1, note: "每场 4 次，显示本题中文释义" },
      ],
    },
  },
  {
    id: "dianer",
    name: "电耳兔",
    rarity: "common",
    element: "电",
    attack: 16,
    img: dianerImg,
    hueAlt: -55,
    hueShiny: 150,
    blurb: "耳朵能捕捉最含糊的连读，听过一遍就忘不掉。",
    skill: {
      kind: "replay",
      name: "顺风耳",
      tiers: [
        { charges: 3, power: 1, note: "每场 3 次，重听不扣伤害" },
        { charges: 4, power: 1, note: "每场 4 次，重听不扣伤害" },
        { charges: 6, power: 1, note: "每场 6 次，重听不扣伤害" },
      ],
    },
  },
  {
    id: "moyu",
    name: "墨水鱿",
    rarity: "common",
    element: "水",
    attack: 16,
    img: moyuImg,
    hueAlt: 120,
    hueShiny: -70,
    blurb: "喷出的墨汁会自己排成字母，就是有点费墨。",
    skill: {
      kind: "firstletter",
      name: "墨迹提示",
      tiers: [
        { charges: 3, power: 1, note: "每场 3 次，显示答案首字母" },
        { charges: 4, power: 1, note: "每场 4 次，显示答案首字母" },
        { charges: 5, power: 2, note: "每场 5 次，显示答案前两个字母" },
      ],
    },
  },
  {
    id: "yanhu",
    name: "焰尾狸",
    rarity: "rare",
    element: "火",
    attack: 20,
    img: yanhuImg,
    hueAlt: 170,
    hueShiny: 255,
    blurb: "尾巴上的火苗烧得越旺，时间流得越慢。",
    skill: {
      kind: "time",
      name: "时焰",
      tiers: [
        { charges: 2, power: 12, note: "每场 2 次，抢答时间 +12 秒" },
        { charges: 3, power: 18, note: "每场 3 次，抢答时间 +18 秒" },
        { charges: 3, power: 24, note: "每场 3 次，抢答时间 +24 秒" },
      ],
    },
  },
  {
    id: "shuangyu",
    name: "霜羽鸮",
    rarity: "rare",
    element: "冰",
    attack: 20,
    img: shuangyuImg,
    hueAlt: 95,
    hueShiny: 205,
    blurb: "一眼就能看穿哪个选项在装模作样。",
    skill: {
      kind: "elim",
      name: "慧眼",
      tiers: [
        { charges: 2, power: 1, note: "每场 2 次，排除 1 个错误选项" },
        { charges: 3, power: 1, note: "每场 3 次，排除 1 个错误选项" },
        { charges: 3, power: 2, note: "每场 3 次，排除 2 个错误选项" },
      ],
    },
  },
  {
    id: "paopao",
    name: "泡泡鲸",
    rarity: "rare",
    element: "水",
    attack: 20,
    img: paopaoImg,
    hueAlt: -95,
    hueShiny: 140,
    blurb: "把声音装进泡泡里慢慢放，连读也无处可逃。",
    skill: {
      kind: "slow",
      name: "回声泡",
      tiers: [
        { charges: 2, power: 1, note: "每场 2 次，0.75 倍速重播不扣伤害" },
        { charges: 3, power: 1, note: "每场 3 次，0.75 倍速重播不扣伤害" },
        { charges: 4, power: 1, note: "每场 4 次，0.75 倍速重播不扣伤害" },
      ],
    },
  },
  {
    id: "leiting",
    name: "雷霆豹",
    rarity: "epic",
    element: "雷",
    attack: 25,
    img: leitingImg,
    hueAlt: 60,
    hueShiny: 180,
    blurb: "判断快如闪电，错误选项在它眼里无所遁形。",
    skill: {
      kind: "elim",
      name: "双重慧眼",
      tiers: [
        { charges: 2, power: 2, note: "每场 2 次，排除 2 个错误选项" },
        { charges: 2, power: 2, note: "每场 2 次，排除 2 个错误选项" },
        { charges: 3, power: 2, note: "每场 3 次，排除 2 个错误选项" },
      ],
    },
  },
  {
    id: "xingchen",
    name: "星尘鹿",
    rarity: "epic",
    element: "星",
    attack: 25,
    img: xingchenImg,
    hueAlt: 120,
    hueShiny: -85,
    blurb: "角上的星图同时写着答案的开头和意思。",
    skill: {
      kind: "star",
      name: "星图指引",
      tiers: [
        { charges: 2, power: 1, note: "每场 2 次，首字母 + 中文释义一起显示" },
        { charges: 2, power: 2, note: "每场 2 次，前两字母 + 中文释义一起显示" },
        { charges: 3, power: 2, note: "每场 3 次，前两字母 + 中文释义一起显示" },
      ],
    },
  },
  {
    id: "rongyan",
    name: "熔岩龙崽",
    rarity: "legendary",
    element: "熔",
    attack: 30,
    img: rongyanImg,
    hueAlt: 160,
    hueShiny: 275,
    blurb: "逆鳞护主：答错的那一下，它替你扛。",
    skill: {
      kind: "rescue",
      name: "逆鳞",
      tiers: [
        { charges: 1, power: 1, note: "每场 1 次，答错不受伤并显示解析" },
        { charges: 1, power: 1, note: "每场 1 次，答错不受伤并显示解析" },
        { charges: 2, power: 1, note: "每场 2 次，答错不受伤并显示解析" },
      ],
    },
  },
  {
    id: "yueguang",
    name: "月光凤凰",
    rarity: "legendary",
    element: "月",
    attack: 30,
    img: yueguangImg,
    hueAlt: 40,
    hueShiny: 200,
    blurb: "月光所照之处，答案无所遁形——但它很少出手。",
    skill: {
      kind: "reveal",
      name: "天启",
      tiers: [
        { charges: 1, power: 1, note: "每场 1 次，直接揭示本题答案" },
        { charges: 1, power: 1, note: "每场 1 次，直接揭示本题答案" },
        { charges: 2, power: 1, note: "每场 2 次，直接揭示本题答案" },
      ],
    },
  },
  {
    id: "tuantuan",
    name: "团团菇",
    rarity: "common",
    element: "菇",
    attack: 16,
    img: tuantuanImg,
    hueAlt: 110,
    hueShiny: 220,
    blurb: "帽子比身体还大，抖一抖就掉一地孢子，错误选项全被迷晕。",
    skill: {
      kind: "elim",
      name: "孢子迷雾",
      tiers: [
        { charges: 1, power: 1, note: "每场 1 次，排除 1 个错误选项" },
        { charges: 2, power: 1, note: "每场 2 次，排除 1 个错误选项" },
        { charges: 2, power: 2, note: "每场 2 次，排除 2 个错误选项" },
      ],
    },
  },
  {
    id: "lazhu",
    name: "蜡烛精",
    rarity: "common",
    element: "光",
    attack: 16,
    img: lazhuImg,
    hueAlt: -80,
    hueShiny: 160,
    blurb: "头顶的火苗凑到答案边上，第一个字母就被照亮了。",
    skill: {
      kind: "firstletter",
      name: "烛光字母",
      tiers: [
        { charges: 3, power: 1, note: "每场 3 次，显示答案首字母" },
        { charges: 3, power: 1, note: "每场 3 次，显示答案首字母" },
        { charges: 4, power: 2, note: "每场 4 次，显示答案前两个字母" },
      ],
    },
  },
  {
    id: "xueqie",
    name: "雪团企鹅",
    rarity: "rare",
    element: "冰",
    attack: 20,
    img: xueqieImg,
    hueAlt: 130,
    hueShiny: -60,
    blurb: "把声音冻在冰块里慢慢化，再快的连读也得一格一格放。",
    skill: {
      kind: "slow",
      name: "冰封回声",
      tiers: [
        { charges: 3, power: 1, note: "每场 3 次，0.75 倍速重播不扣伤害" },
        { charges: 3, power: 1, note: "每场 3 次，0.75 倍速重播不扣伤害" },
        { charges: 4, power: 1, note: "每场 4 次，0.75 倍速重播不扣伤害" },
      ],
    },
  },
  {
    id: "zhuxiong",
    name: "竹叶熊猫",
    rarity: "rare",
    element: "竹",
    attack: 20,
    img: zhuxiongImg,
    hueAlt: 90,
    hueShiny: 200,
    blurb: "竹香一散，心就静了，抢答的倒计时都走得慢些。",
    skill: {
      kind: "time",
      name: "竹香凝神",
      tiers: [
        { charges: 2, power: 9, note: "每场 2 次，抢答时间 +9 秒" },
        { charges: 2, power: 15, note: "每场 2 次，抢答时间 +15 秒" },
        { charges: 3, power: 18, note: "每场 3 次，抢答时间 +18 秒" },
      ],
    },
  },
  {
    id: "yingmao",
    name: "影月猫",
    rarity: "epic",
    element: "影",
    attack: 25,
    img: yingmaoImg,
    hueAlt: 70,
    hueShiny: -120,
    blurb: "额头的月亮亮起来时，答案的开头和意思一起浮现。",
    skill: {
      kind: "star",
      name: "夜幕星图",
      tiers: [
        { charges: 2, power: 1, note: "每场 2 次，首字母 + 中文释义一起显示" },
        { charges: 3, power: 2, note: "每场 3 次，前两字母 + 中文释义一起显示" },
        { charges: 3, power: 2, note: "每场 3 次，前两字母 + 中文释义一起显示" },
      ],
    },
  },
  {
    id: "leiyun",
    name: "雷云水母",
    rarity: "epic",
    element: "雷",
    attack: 25,
    img: leiyunImg,
    hueAlt: -100,
    hueShiny: 90,
    blurb: "伞盖里蓄着一整片雷云，时间在它身边都粘稠了。",
    skill: {
      kind: "time",
      name: "雷云凝滞",
      tiers: [
        { charges: 2, power: 18, note: "每场 2 次，抢答时间 +18 秒" },
        { charges: 2, power: 24, note: "每场 2 次，抢答时间 +24 秒" },
        { charges: 3, power: 30, note: "每场 3 次，抢答时间 +30 秒" },
      ],
    },
  },
  {
    id: "xinghe",
    name: "星河鲲",
    rarity: "legendary",
    element: "星",
    attack: 30,
    img: xingheImg,
    hueAlt: 55,
    hueShiny: 175,
    blurb: "身上的星河会张开成盾，答错的那一下被整片银河接住。",
    skill: {
      kind: "rescue",
      name: "星河护盾",
      tiers: [
        { charges: 1, power: 1, note: "每场 1 次，答错不受伤并显示解析" },
        { charges: 2, power: 1, note: "每场 2 次，答错不受伤并显示解析" },
        { charges: 2, power: 1, note: "每场 2 次，答错不受伤并显示解析" },
      ],
    },
  },
  {
    id: "shiguang",
    name: "时光麒麟",
    rarity: "legendary",
    element: "时",
    attack: 30,
    img: shiguangImg,
    hueAlt: 140,
    hueShiny: -90,
    blurb: "角上的沙漏倒转一瞬，它能看见这道题的答案。",
    skill: {
      kind: "reveal",
      name: "时光回溯",
      tiers: [
        { charges: 1, power: 1, note: "每场 1 次，直接揭示本题答案" },
        { charges: 1, power: 1, note: "每场 1 次，直接揭示本题答案" },
        { charges: 2, power: 1, note: "每场 2 次，直接揭示本题答案" },
      ],
    },
  },
];

export const SPECIES_BY_ID: Record<string, Species> = Object.fromEntries(
  SPECIES.map((s) => [s.id, s]),
);

export interface OwnedPet {
  id: number;
  speciesId: string;
  variant: number;
  level: number;
  exp: number;
  isLead: boolean;
  wornStage: number | null; // worn speech achievement (stage index), null = none
  nickname: string | null;
  personality: string; // personality id, modifies two stats
  stats: Record<StatKey, number>; // rolled base stats, inside species ranges
  favSnack: string; // snack id this individual loves most
  affection: number; // 0-100, grows when fed / taught
  words: string[]; // English vocabulary it learned from the player
  staleWords: string[]; // subset not seen for 3+ days: it stutters on these
  phrases: string[]; // whole sentences it can parrot
}

// Words the pet can currently say fluently (learned minus stale).
export function fluentWords(pet: OwnedPet): Set<string> {
  const stale = new Set(pet.staleWords);
  return new Set(pet.words.filter((w) => !stale.has(w)));
}

// Attack power in battle: the individual's rolled attack after personality,
// level growth and variant bonus.
export function petAttack(pet: OwnedPet): number {
  return effectiveStats(pet).atk;
}

export function skillTier(pet: OwnedPet) {
  const sp = SPECIES_BY_ID[pet.speciesId];
  if (!sp) return null;
  return sp.skill.tiers[pet.variant] ?? sp.skill.tiers[0] ?? null;
}

// CSS filter that produces the variant palette swap for a species image.
export function variantFilter(species: Species, variant: number): string {
  if (variant === 1) return `hue-rotate(${species.hueAlt}deg) saturate(1.25)`;
  if (variant >= 2) return `hue-rotate(${species.hueShiny}deg) saturate(1.45) brightness(1.06)`;
  return "none";
}

export const EVOLVE_COST = [15, 40];
export const EGG_COST = 150;
export const PITY = { species: 20, alt: 30, shiny: 80 };
export const MAX_LEVEL = 20;
export const EXP_PER_LEVEL = 30;

// ================= individuality: stats, personality, food =================
// Every individual pet rolls its own five base stats inside its species'
// ranges, a random personality (which raises one stat and lowers another)
// and a favorite snack picked from what its species likes. Carnivore
// species additionally have a favorite prey species they love to eat.

export type StatKey = "hp" | "atk" | "def" | "spd" | "cha";
export const STAT_KEYS: StatKey[] = ["hp", "atk", "def", "spd", "cha"];
export const STAT_LABEL: Record<StatKey, string> = {
  hp: "生命",
  atk: "攻击",
  def: "防御",
  spd: "速度",
  cha: "魅力",
};
export const STAT_DESC: Record<StatKey, string> = {
  hp: "战斗中的生命值",
  atk: "答对一题的伤害",
  def: "减少答错时受到的反击",
  spd: "暴击率，抢答时还多给时间",
  cha: "收服野生宠物时更容易成功",
};

export interface SpeciesMeta {
  diet: string;
  carnivore?: boolean;
  prey?: string; // favorite prey species id (carnivores)
  likes: string[]; // snack ids
  dislikes: string[]; // snack ids
  stats: Record<StatKey, [number, number]>; // roll range per stat
}

export const SPECIES_META: Record<string, SpeciesMeta> = {
  taituan: { diet: "食草", likes: ["grass", "mushroom"], dislikes: ["spicy"], stats: { hp: [95, 120], atk: [12, 17], def: [8, 13], spd: [4, 8], cha: [10, 16] } },
  dianer: { diet: "食草", likes: ["honey", "grass"], dislikes: ["fish"], stats: { hp: [75, 95], atk: [14, 19], def: [4, 8], spd: [16, 23], cha: [12, 18] } },
  moyu: { diet: "杂食", likes: ["ink", "fish"], dislikes: ["honey"], stats: { hp: [80, 100], atk: [13, 18], def: [5, 9], spd: [10, 16], cha: [8, 14] } },
  tuantuan: { diet: "食草", likes: ["mushroom", "grass"], dislikes: ["meat"], stats: { hp: [90, 115], atk: [11, 16], def: [9, 14], spd: [4, 7], cha: [9, 15] } },
  lazhu: { diet: "食光", likes: ["honey", "stardust"], dislikes: ["fish"], stats: { hp: [70, 90], atk: [15, 20], def: [3, 7], spd: [8, 13], cha: [11, 17] } },
  yanhu: { diet: "食肉", carnivore: true, prey: "dianer", likes: ["meat", "spicy"], dislikes: ["grass"], stats: { hp: [85, 110], atk: [18, 24], def: [6, 10], spd: [13, 19], cha: [10, 16] } },
  shuangyu: { diet: "食肉", carnivore: true, prey: "tuantuan", likes: ["fish", "meat"], dislikes: ["spicy"], stats: { hp: [85, 105], atk: [17, 23], def: [7, 11], spd: [12, 18], cha: [9, 15] } },
  paopao: { diet: "食浮游", likes: ["stardust", "moon"], dislikes: ["meat"], stats: { hp: [115, 145], atk: [16, 22], def: [8, 12], spd: [6, 10], cha: [14, 20] } },
  xueqie: { diet: "食肉", carnivore: true, prey: "moyu", likes: ["fish", "pudding"], dislikes: ["spicy"], stats: { hp: [95, 120], atk: [15, 20], def: [9, 13], spd: [7, 11], cha: [15, 21] } },
  zhuxiong: { diet: "食草", likes: ["bamboo", "pudding"], dislikes: ["spicy"], stats: { hp: [110, 140], atk: [15, 20], def: [11, 15], spd: [5, 9], cha: [16, 22] } },
  leiting: { diet: "食肉", carnivore: true, prey: "dianer", likes: ["meat", "thunder"], dislikes: ["grass", "bamboo"], stats: { hp: [95, 125], atk: [24, 31], def: [7, 11], spd: [18, 25], cha: [10, 16] } },
  xingchen: { diet: "食星尘", likes: ["stardust", "honey"], dislikes: ["meat"], stats: { hp: [100, 130], atk: [20, 26], def: [9, 13], spd: [14, 20], cha: [18, 25] } },
  yingmao: { diet: "食肉", carnivore: true, prey: "moyu", likes: ["fish", "meat"], dislikes: ["grass"], stats: { hp: [90, 115], atk: [22, 29], def: [6, 10], spd: [17, 24], cha: [13, 19] } },
  leiyun: { diet: "食雷", likes: ["thunder", "ink"], dislikes: ["pudding"], stats: { hp: [85, 110], atk: [21, 27], def: [5, 9], spd: [11, 17], cha: [12, 18] } },
  rongyan: { diet: "食肉", carnivore: true, prey: "yanhu", likes: ["meat", "spicy"], dislikes: ["moon", "fish"], stats: { hp: [120, 155], atk: [27, 35], def: [11, 16], spd: [10, 16], cha: [12, 18] } },
  yueguang: { diet: "食光", likes: ["moon", "honey"], dislikes: ["meat"], stats: { hp: [105, 135], atk: [24, 31], def: [10, 14], spd: [15, 21], cha: [20, 27] } },
  xinghe: { diet: "食星尘", likes: ["stardust", "moon"], dislikes: ["spicy"], stats: { hp: [130, 165], atk: [23, 30], def: [12, 16], spd: [8, 13], cha: [19, 26] } },
  shiguang: { diet: "食草", likes: ["grass", "bamboo", "moon"], dislikes: ["meat"], stats: { hp: [115, 145], atk: [25, 32], def: [12, 17], spd: [13, 19], cha: [21, 28] } },
};

export interface Personality {
  id: string;
  label: string;
  desc: string;
  up: StatKey;
  down: StatKey;
}

export const PERSONALITIES: Personality[] = [
  { id: "brave", label: "勇敢", desc: "冲在最前面，什么都不怕", up: "atk", down: "spd" },
  { id: "stubborn", label: "固执", desc: "认准的事十头鲸都拉不回来", up: "atk", down: "cha" },
  { id: "naughty", label: "淘气", desc: "上蹿下跳，闲不下来", up: "spd", down: "def" },
  { id: "calm", label: "冷静", desc: "天塌下来也先眨眨眼", up: "def", down: "spd" },
  { id: "gentle", label: "温柔", desc: "说话轻声细语，抱起来软乎乎", up: "cha", down: "atk" },
  { id: "timid", label: "胆小", desc: "风吹草动就躲到你身后", up: "spd", down: "atk" },
  { id: "greedy", label: "贪吃", desc: "看见吃的就走不动路", up: "hp", down: "spd" },
  { id: "curious", label: "好奇", desc: "什么都想凑过去闻一闻", up: "cha", down: "def" },
  { id: "tsundere", label: "傲娇", desc: "嘴上说不要，尾巴摇个不停", up: "atk", down: "hp" },
  { id: "lazy", label: "慵懒", desc: "能躺着绝不坐着", up: "hp", down: "cha" },
  { id: "serious", label: "认真", desc: "做事一板一眼，靠谱", up: "def", down: "cha" },
  { id: "cheerful", label: "乐观", desc: "摔一跤也能笑出声", up: "cha", down: "hp" },
];
export const PERSONALITY_BY_ID: Record<string, Personality> = Object.fromEntries(
  PERSONALITIES.map((p) => [p.id, p]),
);

export interface Snack {
  id: string;
  name: string;
  desc: string;
  price: number; // stardust
}

export const SNACKS: Snack[] = [
  { id: "grass", name: "青草团子", desc: "清晨露水拌的嫩草，食草宠物的心头好", price: 15 },
  { id: "bamboo", name: "竹笋脆片", desc: "咔嚓咔嚓，竹香四溢", price: 18 },
  { id: "mushroom", name: "蘑菇汤", desc: "咕嘟咕嘟熬了一整天，鲜掉眉毛", price: 18 },
  { id: "honey", name: "蜂蜜星糖", desc: "甜得眼睛都会眯起来", price: 20 },
  { id: "pudding", name: "奶香布丁", desc: "duang duang 的，入口即化", price: 20 },
  { id: "fish", name: "冰镇鱼干", desc: "冰冰凉凉，腥香扑鼻，猫科最爱", price: 22 },
  { id: "spicy", name: "辣椒小鱼干", desc: "辣得直哈气，越辣越上头", price: 22 },
  { id: "ink", name: "墨鱼汁软糖", desc: "黑乎乎的，吃完舌头会变色", price: 22 },
  { id: "meat", name: "烤肉串", desc: "滋滋冒油，食肉宠物闻到就流口水", price: 26 },
  { id: "thunder", name: "雷电跳跳糖", desc: "在嘴里噼里啪啦放小闪电", price: 26 },
  { id: "stardust", name: "星尘棉花糖", desc: "用星尘做的，入口像吃了一朵云", price: 30 },
  { id: "moon", name: "月光果冻", desc: "在月光下凝固的果冻，微微发光", price: 30 },
];
export const SNACK_BY_ID: Record<string, Snack> = Object.fromEntries(
  SNACKS.map((s) => [s.id, s]),
);
export const BALL_PRICE = 40;
export const SNACK_EXP = 10; // base exp for a neutral snack

export type SnackReaction = "fav" | "like" | "neutral" | "dislike";

// How a pet feels about a snack: its personal favorite beats species likes.
export function snackReaction(
  speciesId: string,
  snackId: string,
  favSnack: string | null,
): SnackReaction {
  if (favSnack && snackId === favSnack) return "fav";
  const meta = SPECIES_META[speciesId];
  if (!meta) return "neutral";
  if (meta.likes.includes(snackId)) return "like";
  if (meta.dislikes.includes(snackId)) return "dislike";
  return "neutral";
}

// Effective battle stats: rolled base, personality ±10%, level growth,
// variant bonus （异色攻击 +5%, 闪光攻击 +15% / 生命 +10%).
export function effectiveStats(pet: OwnedPet): Record<StatKey, number> {
  const pers = pet.personality ? PERSONALITY_BY_ID[pet.personality] : undefined;
  const out = {} as Record<StatKey, number>;
  for (const k of STAT_KEYS) {
    let v = pet.stats[k];
    if (pers?.up === k) v *= 1.1;
    if (pers?.down === k) v *= 0.9;
    const growth = k === "hp" || k === "atk" ? 0.05 : 0.02;
    v *= 1 + (pet.level - 1) * growth;
    if (k === "atk") v *= pet.variant >= 2 ? 1.15 : pet.variant === 1 ? 1.05 : 1;
    if (k === "hp" && pet.variant >= 2) v *= 1.1;
    out[k] = Math.round(v);
  }
  return out;
}

// Overall roll quality: where this individual's stats sit inside its
// species' ranges, averaged. The label is the fun part.
export function statQuality(pet: OwnedPet): { score: number; label: string } {
  const meta = SPECIES_META[pet.speciesId];
  if (!meta) return { score: 0.5, label: "不错" };
  let sum = 0;
  for (const k of STAT_KEYS) {
    const [lo, hi] = meta.stats[k];
    sum += hi > lo ? (pet.stats[k] - lo) / (hi - lo) : 0.5;
  }
  const score = sum / STAT_KEYS.length;
  const label =
    score >= 0.85 ? "极品" : score >= 0.65 ? "优秀" : score >= 0.4 ? "不错" : "平平无奇";
  return { score, label };
}

export function petName(pet: OwnedPet): string {
  return pet.nickname?.trim() || SPECIES_BY_ID[pet.speciesId]?.name || "宠物";
}

// Evolution shards a pet converts into when released (mirrors the server):
// variant base （普通 3 / 异色 8 / 闪光 20) times the rarity multiplier.
export function releaseShardValue(pet: OwnedPet): number {
  const rarity = SPECIES_BY_ID[pet.speciesId]?.rarity ?? "common";
  const mult = { common: 1, rare: 2, epic: 4, legendary: 8 }[rarity];
  const base = pet.variant >= 2 ? 20 : pet.variant === 1 ? 8 : 3;
  return base * mult;
}

// Capture odds shown to the player (the server rolls with the same rules):
// rarity base, variant rarity, how cleanly you won, lead pet's charm and
// the lure snack's appeal.
export function captureRate(opts: {
  rarity: Rarity;
  variant: number;
  correctCount: number;
  leadCha: number;
  lure: SnackReaction | null;
}): number {
  const base = { common: 65, rare: 45, epic: 25, legendary: 12 }[opts.rarity];
  let rate = base;
  if (opts.variant === 1) rate -= 5;
  if (opts.variant >= 2) rate -= 10;
  rate += Math.min(12, opts.correctCount * 1.5);
  rate += Math.min(8, opts.leadCha / 3);
  if (opts.lure === "fav") rate += 20;
  else if (opts.lure === "like") rate += 10;
  else if (opts.lure === "neutral") rate += 4;
  else if (opts.lure === "dislike") rate -= 10;
  return Math.max(5, Math.min(95, Math.round(rate)));
}

// ================= adaptive danger =================
// The stronger the lead pet (level, stats, vocabulary), the higher the
// danger tier: wild enemies are stronger and rarer, questions get
// harder (faster listening, shorter speed timers, no scene hints at the
// top), and rewards grow. Getting stronger unlocks harder content
// instead of making the same content trivial. Mirrors the server.
export interface DangerTier {
  tier: number; // 0..4
  rank: string;
  name: string;
  power: number;
  rewardMult: number;
  playbackRate: number; // listening/dialogue audio speed
  speedCut: number; // seconds removed from speed-mode timers
  enemyLevelBonus: number;
}

const DANGER_NAMES: [string, string][] = [
  ["D", "平静草原"],
  ["C", "微风丘陵"],
  ["B", "危险丛林"],
  ["A", "高危峡谷"],
  ["S", "传说之巅"],
];
const DANGER_THRESHOLDS = [80, 120, 170, 230];

export function dangerPower(pet: OwnedPet): number {
  const eff = effectiveStats(pet);
  return Math.round(
    (pet.level - 1) * 6 +
      eff.atk * 1.2 +
      eff.def * 1.5 +
      eff.spd +
      eff.cha * 0.5 +
      eff.hp / 8 +
      Math.min(pet.words.length, 100) * 0.35 +
      pet.variant * 8,
  );
}

export function computeDanger(pet: OwnedPet): DangerTier {
  const power = dangerPower(pet);
  let tier = 0;
  for (const t of DANGER_THRESHOLDS) if (power >= t) tier++;
  const [rank, name] = DANGER_NAMES[tier] ?? DANGER_NAMES[0]!;
  return {
    tier,
    rank,
    name,
    power,
    rewardMult: 1 + tier * 0.25,
    playbackRate: 1 + tier * 0.07,
    speedCut: tier * 2.5,
    enemyLevelBonus: tier * 2,
  };
}

// Kid-paced answering: speed questions allow 60-90 seconds, so the
// countdown reads as m:ss instead of a bare second count.
export function formatCountdown(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function dangerTierInfo(tier: number): { rank: string; name: string } {
  const [rank, name] = DANGER_NAMES[Math.max(0, Math.min(4, tier))] ?? DANGER_NAMES[0]!;
  return { rank, name };
}

// Arena rank （段位） from rating points.
export function arenaRank(rating: number): string {
  if (rating >= 1700) return "王者";
  if (rating >= 1500) return "钻石";
  if (rating >= 1300) return "铂金";
  if (rating >= 1100) return "黄金";
  if (rating >= 900) return "白银";
  return "青铜";
}
