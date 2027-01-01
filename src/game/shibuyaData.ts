// Generated from data/shibuya_gomi_bunbetsu.csv
// Source: 東京都渋谷区 (2026/6/30 更新)
import type { TrashKind } from './types';

export interface ShibuyaCatalogItem {
  id: string;
  name: string;
  officialCategory: string;
  notes: string;
}

export const SHIBUYA_META = {
  "municipality": "東京都渋谷区",
  "sourceUrl": "https://www.city.shibuya.tokyo.jp/kurashi/gomi/kateigomi/gomi_hinmoku.html",
  "sourceUpdated": "2026/6/30",
  "checkedDate": "2026/11/8",
  "totalItems": 221,
  "playableCount": 120,
  "burnCount": 61,
  "resCount": 59,
  "nonburnCount": 50,
  "otherCount": 51
} as const;

export const SHIBUYA_TRASH_KINDS: TrashKind[] = [
  {
    "id": "sb_burn_1",
    "modelId": "pet",
    "name": "油の容器（プラスチック製）",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "汚れたびん・カン・ペットボトルは資…",
    "tip": "[可燃ごみ] 汚れたびん・カン・ペットボトルは資源になりません"
  },
  {
    "id": "sb_burn_2",
    "modelId": "utensil",
    "name": "鉛筆",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_3",
    "modelId": "foodbag",
    "name": "落ち葉",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "多量の場合は清掃事務所へ相談",
    "tip": "[可燃ごみ] 多量の場合は清掃事務所へ相談"
  },
  {
    "id": "sb_burn_4",
    "modelId": "bag",
    "name": "おむつ",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "汚物を取り除く",
    "tip": "[可燃ごみ] 汚物を取り除く"
  },
  {
    "id": "sb_burn_5",
    "modelId": "paper",
    "name": "カード（紙製）",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "プラスチック製のものは資源",
    "tip": "[可燃ごみ] 公式表記「カード（紙・プラスチック製）」。プラスチック製のものは資源"
  },
  {
    "id": "sb_burn_6",
    "modelId": "paper",
    "name": "カーボン紙",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "資源になりません",
    "tip": "[可燃ごみ] 資源になりません"
  },
  {
    "id": "sb_burn_7",
    "modelId": "foodbag",
    "name": "貝殻",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_8",
    "modelId": "papercup",
    "name": "カップめん容器（紙製・汚れあり）",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "プラ製できれいなものは資源",
    "tip": "[可燃ごみ] 公式表記「カップめん容器（紙・プラスチック製）」。プラスチック製は資源、汚れが落ちなければ可燃ごみ"
  },
  {
    "id": "sb_burn_9",
    "modelId": "bag",
    "name": "紙おむつ",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "汚物を取り除く",
    "tip": "[可燃ごみ] 汚物を取り除く"
  },
  {
    "id": "sb_burn_10",
    "modelId": "paper",
    "name": "紙くず",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_11",
    "modelId": "tray",
    "name": "紙皿",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_12",
    "modelId": "papercup",
    "name": "紙コップ",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_13",
    "modelId": "disc",
    "name": "ガムテープ",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_14",
    "modelId": "clothes",
    "name": "革製品",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "30cm角以上は粗大ごみ",
    "tip": "[可燃ごみ] 30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_burn_15",
    "modelId": "bag",
    "name": "乾燥剤",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_16",
    "modelId": "paper",
    "name": "感熱紙",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_17",
    "modelId": "utensil",
    "name": "木の枝、木くず",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "太さ10cm・長さ50cm以下",
    "tip": "[可燃ごみ] 太さ10cm・長さ50cm以下。多量は清掃事務所へ"
  },
  {
    "id": "sb_burn_18",
    "modelId": "paper",
    "name": "救急ばんそうこう",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_19",
    "modelId": "paper",
    "name": "金色・銀色の紙",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_20",
    "modelId": "tray",
    "name": "薬のシート",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "プラスチック製のものは資源",
    "tip": "[可燃ごみ] プラスチック製のものは資源"
  },
  {
    "id": "sb_burn_21",
    "modelId": "shoe",
    "name": "靴",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_22",
    "modelId": "clothes",
    "name": "靴下",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_23",
    "modelId": "clothes",
    "name": "クッション",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "30cm角以上は粗大ごみ",
    "tip": "[可燃ごみ] 30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_burn_24",
    "modelId": "bag",
    "name": "ゴム製品",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_25",
    "modelId": "papercup",
    "name": "コルク栓",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_26",
    "modelId": "milk",
    "name": "酒パック",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_27",
    "modelId": "paper",
    "name": "写真",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_28",
    "modelId": "disc",
    "name": "写真フィルム（ネガ）",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_29",
    "modelId": "shoe",
    "name": "スキー靴",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "30cm角以上は粗大ごみ",
    "tip": "[可燃ごみ] 30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_burn_30",
    "modelId": "clothes",
    "name": "ストッキング",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_31",
    "modelId": "utensil",
    "name": "ストロー",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "プラスチック製は資源",
    "tip": "[可燃ごみ] プラスチック製は資源"
  },
  {
    "id": "sb_burn_32",
    "modelId": "bag",
    "name": "生理用品",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_33",
    "modelId": "clothes",
    "name": "ぞうきん",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_34",
    "modelId": "newspaper",
    "name": "ダイレクトメール",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_35",
    "modelId": "utensil",
    "name": "竹串",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "折るか紙に包み「キケン」と表示",
    "tip": "[可燃ごみ] 折るか紙に包み「キケン」と表示"
  },
  {
    "id": "sb_burn_36",
    "modelId": "papercup",
    "name": "脱臭剤",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_37",
    "modelId": "foodbag",
    "name": "卵の殻",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_38",
    "modelId": "paper",
    "name": "ティッシュペーパー",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_39",
    "modelId": "paper",
    "name": "トランプ（紙・プラスチック製）",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "プラスチック製は資源",
    "tip": "[可燃ごみ] プラスチック製は資源"
  },
  {
    "id": "sb_burn_40",
    "modelId": "shoe",
    "name": "長靴",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_41",
    "modelId": "foodbag",
    "name": "生ごみ",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_42",
    "modelId": "clothes",
    "name": "ぬいぐるみ",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "30cm角以上は粗大ごみ",
    "tip": "[可燃ごみ] 30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_burn_43",
    "modelId": "foodbag",
    "name": "粘土",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_44",
    "modelId": "paper",
    "name": "ノンカーボン紙",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "資源になりません",
    "tip": "[可燃ごみ] 資源になりません"
  },
  {
    "id": "sb_burn_45",
    "modelId": "paper",
    "name": "はがき",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_46",
    "modelId": "utensil",
    "name": "花火（使用済み）",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "水にぬらして出す",
    "tip": "[可燃ごみ] 水にぬらして出す"
  },
  {
    "id": "sb_burn_47",
    "modelId": "utensil",
    "name": "歯ブラシ",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_48",
    "modelId": "utensil",
    "name": "ハンガー（木製・プラスチック製）",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "プラスチック製は資源",
    "tip": "[可燃ごみ] プラスチック製は資源"
  },
  {
    "id": "sb_burn_49",
    "modelId": "bag",
    "name": "ビーズ（クッション）",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "30cm超は粗大ごみ",
    "tip": "[可燃ごみ] 30cm超は粗大ごみ。小さいもの・中身のみは他のごみと混ぜる"
  },
  {
    "id": "sb_burn_50",
    "modelId": "paper",
    "name": "ビニールコート紙",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_51",
    "modelId": "bag",
    "name": "フィルム",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_52",
    "modelId": "paper",
    "name": "プリペイドカード",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_53",
    "modelId": "bento",
    "name": "弁当容器",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "プラスチック製は資源",
    "tip": "[可燃ごみ] プラスチック製は資源。汚れが落ちなければ可燃ごみ"
  },
  {
    "id": "sb_burn_54",
    "modelId": "bag",
    "name": "保冷剤",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_55",
    "modelId": "clothes",
    "name": "枕",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "30cm角以上は粗大ごみ",
    "tip": "[可燃ごみ] 30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_burn_56",
    "modelId": "disc",
    "name": "輪ゴム",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_57",
    "modelId": "utensil",
    "name": "割り箸",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_58",
    "modelId": "pet",
    "name": "油（食用）",
    "category": "burn",
    "officialCategory": "拠点回収または可燃ごみ",
    "shortDesc": "拠点回収あり",
    "tip": "[拠点回収または可燃ごみ] 拠点回収あり。集積所では布などにしみこませるか固めて可燃ごみ"
  },
  {
    "id": "sb_burn_59",
    "modelId": "clothes",
    "name": "衣類",
    "category": "burn",
    "officialCategory": "拠点回収または可燃ごみ",
    "shortDesc": "拠点回収あり",
    "tip": "[拠点回収または可燃ごみ] 拠点回収あり。集積所では可燃ごみ"
  },
  {
    "id": "sb_burn_60",
    "modelId": "milk",
    "name": "紙パック",
    "category": "burn",
    "officialCategory": "拠点回収または可燃ごみ",
    "shortDesc": "拠点回収あり",
    "tip": "[拠点回収または可燃ごみ] 拠点回収あり。集積所では可燃ごみ"
  },
  {
    "id": "sb_burn_61",
    "modelId": "milk",
    "name": "牛乳パック",
    "category": "burn",
    "officialCategory": "拠点回収または可燃ごみ",
    "shortDesc": "拠点回収あり",
    "tip": "[拠点回収または可燃ごみ] 拠点回収あり。集積所では可燃ごみ"
  },
  {
    "id": "sb_res_1",
    "modelId": "tray",
    "name": "発泡スチロールトレイ",
    "category": "res",
    "officialCategory": "拠点回収または資源",
    "shortDesc": "拠点回収あり",
    "tip": "[拠点回収または資源] 拠点回収あり。集積所では資源。汚れが落ちなければ可燃ごみ"
  },
  {
    "id": "sb_res_2",
    "modelId": "cardboard",
    "name": "空き箱（紙製）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "のり付けされていたものやビニールコ…",
    "tip": "[資源] のり付けされていたものやビニールコート紙、化粧品の箱は可燃ごみ"
  },
  {
    "id": "sb_res_3",
    "modelId": "can",
    "name": "アルミ缶（飲食料用）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_4",
    "modelId": "papercup",
    "name": "植木鉢（プラスチック製）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "植物・土・砂利を除く",
    "tip": "[資源] 植物・土・砂利を除く。30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_res_5",
    "modelId": "bento",
    "name": "ウレタン",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "30cm角以上は粗大ごみ",
    "tip": "[資源] 30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_res_6",
    "modelId": "disc",
    "name": "MD",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_7",
    "modelId": "newspaper",
    "name": "OA用紙",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる。感熱紙は可燃ごみ"
  },
  {
    "id": "sb_res_8",
    "modelId": "can",
    "name": "お菓子・お茶の缶",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_9",
    "modelId": "bento",
    "name": "カセットテープ",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_10",
    "modelId": "spray",
    "name": "カセットボンベ",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "使い切り、びん・缶とは別袋",
    "tip": "[資源] 使い切り、びん・缶とは別袋。残量ありは表示して別袋"
  },
  {
    "id": "sb_res_11",
    "modelId": "book",
    "name": "カタログ類",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる。サンプル帳は可燃ごみ"
  },
  {
    "id": "sb_res_12",
    "modelId": "glass",
    "name": "ガラスびん（飲食料用）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_13",
    "modelId": "can",
    "name": "缶（飲食料用）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "びんと缶は別袋",
    "tip": "[資源] びんと缶は別袋。スプレー缶・カセットボンベとも分ける"
  },
  {
    "id": "sb_res_14",
    "modelId": "can",
    "name": "缶詰（中身のないきれいなもの）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "油缶・汚れた缶は不燃ごみ",
    "tip": "[資源] 油缶・汚れた缶は不燃ごみ"
  },
  {
    "id": "sb_res_15",
    "modelId": "disc",
    "name": "キャップ（プラスチック製）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_16",
    "modelId": "book",
    "name": "教科書",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる"
  },
  {
    "id": "sb_res_17",
    "modelId": "tube",
    "name": "蛍光管",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "割れないよう購入時のケースなどに入…",
    "tip": "[資源] 割れないよう購入時のケースなどに入れる。割れたもの・LEDは不燃ごみ"
  },
  {
    "id": "sb_res_18",
    "modelId": "newspaper",
    "name": "雑紙類（包装紙・紙袋・コピー用紙）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる"
  },
  {
    "id": "sb_res_19",
    "modelId": "disc",
    "name": "CD",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_20",
    "modelId": "book",
    "name": "辞書・辞典",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる"
  },
  {
    "id": "sb_res_21",
    "modelId": "utensil",
    "name": "シャープペンシル（プラスチック製）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_22",
    "modelId": "papercup",
    "name": "除湿剤",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "中の水を捨てる",
    "tip": "[資源] 中の水を捨てる"
  },
  {
    "id": "sb_res_23",
    "modelId": "book",
    "name": "書籍",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる"
  },
  {
    "id": "sb_res_24",
    "modelId": "tray",
    "name": "食器（プラスチック製）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "汚れが落ちなければ可燃ごみ",
    "tip": "[資源] 汚れが落ちなければ可燃ごみ"
  },
  {
    "id": "sb_res_25",
    "modelId": "newspaper",
    "name": "新聞",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_26",
    "modelId": "spray",
    "name": "スプレー缶",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "使い切り、びん・缶とは別袋",
    "tip": "[資源] 使い切り、びん・缶とは別袋。残量ありは表示して別袋"
  },
  {
    "id": "sb_res_27",
    "modelId": "tray",
    "name": "卵パック（プラスチック製）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_28",
    "modelId": "book",
    "name": "単行本",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる"
  },
  {
    "id": "sb_res_29",
    "modelId": "cardboard",
    "name": "ダンボール",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "ダンボールのみで束ねる",
    "tip": "[資源] ダンボールのみで束ねる"
  },
  {
    "id": "sb_res_30",
    "modelId": "newspaper",
    "name": "ちらし（新聞折込）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "新聞と一緒に束ねる",
    "tip": "[資源] 新聞と一緒に束ねる"
  },
  {
    "id": "sb_res_31",
    "modelId": "disc",
    "name": "DVD",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_32",
    "modelId": "book",
    "name": "電話帳",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_33",
    "modelId": "tray",
    "name": "納豆の容器",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "汚れが落ちなければ可燃ごみ",
    "tip": "[資源] 汚れが落ちなければ可燃ごみ"
  },
  {
    "id": "sb_res_34",
    "modelId": "book",
    "name": "ノート",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる"
  },
  {
    "id": "sb_res_35",
    "modelId": "can",
    "name": "海苔の缶",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "びん・缶は別袋",
    "tip": "[資源] びん・缶は別袋"
  },
  {
    "id": "sb_res_36",
    "modelId": "bento",
    "name": "発泡スチロール",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_37",
    "modelId": "book",
    "name": "パンフレット",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる"
  },
  {
    "id": "sb_res_38",
    "modelId": "bento",
    "name": "ビデオテープ",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_39",
    "modelId": "bag",
    "name": "ビニール袋",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_40",
    "modelId": "glass",
    "name": "びん（酒類）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "びんと缶は別袋",
    "tip": "[資源] びんと缶は別袋"
  },
  {
    "id": "sb_res_41",
    "modelId": "glass",
    "name": "びん（飲食料用）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "びんと缶は別袋",
    "tip": "[資源] びんと缶は別袋"
  },
  {
    "id": "sb_res_42",
    "modelId": "newspaper",
    "name": "封筒（紙製）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる"
  },
  {
    "id": "sb_res_43",
    "modelId": "newspaper",
    "name": "封筒（窓付き）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "窓のプラスチック部分を切り取る",
    "tip": "[資源] 窓のプラスチック部分を切り取る"
  },
  {
    "id": "sb_res_44",
    "modelId": "bag",
    "name": "プラスチック類",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_45",
    "modelId": "disc",
    "name": "フロッピーディスク",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_46",
    "modelId": "pet",
    "name": "ペットボトル",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "中をすすいでつぶす",
    "tip": "[資源] 中をすすいでつぶす"
  },
  {
    "id": "sb_res_47",
    "modelId": "disc",
    "name": "ペットボトルのキャップ・ラベル",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_48",
    "modelId": "newspaper",
    "name": "包装紙",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる"
  },
  {
    "id": "sb_res_49",
    "modelId": "cardboard",
    "name": "ボール紙",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる。ロウ引きは可燃ごみ"
  },
  {
    "id": "sb_res_50",
    "modelId": "utensil",
    "name": "ボールペン（プラスチック製）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_51",
    "modelId": "bag",
    "name": "ポリ袋",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_52",
    "modelId": "book",
    "name": "本",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる"
  },
  {
    "id": "sb_res_53",
    "modelId": "pet",
    "name": "マヨネーズの容器",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "汚れが落ちなければ可燃ごみ",
    "tip": "[資源] 汚れが落ちなければ可燃ごみ"
  },
  {
    "id": "sb_res_54",
    "modelId": "paper",
    "name": "メモ用紙",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_55",
    "modelId": "bag",
    "name": "ラップ類",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_56",
    "modelId": "disc",
    "name": "レーザーディスク",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_57",
    "modelId": "disc",
    "name": "レコード",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_58",
    "modelId": "bag",
    "name": "レジ袋",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_59",
    "modelId": "bag",
    "name": "レトルト食品のパック",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "汚れが落ちなければ可燃ごみ",
    "tip": "[資源] 汚れが落ちなければ可燃ごみ"
  }
];

export const SHIBUYA_HARD_TRASH_KINDS: TrashKind[] = [
  {
    "id": "sb_burn_1",
    "modelId": "pet",
    "name": "油の容器（プラスチック製）",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "汚れたびん・カン・ペットボトルは資…",
    "tip": "[可燃ごみ] 汚れたびん・カン・ペットボトルは資源になりません"
  },
  {
    "id": "sb_burn_2",
    "modelId": "utensil",
    "name": "鉛筆",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_3",
    "modelId": "foodbag",
    "name": "落ち葉",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "多量の場合は清掃事務所へ相談",
    "tip": "[可燃ごみ] 多量の場合は清掃事務所へ相談"
  },
  {
    "id": "sb_burn_4",
    "modelId": "bag",
    "name": "おむつ",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "汚物を取り除く",
    "tip": "[可燃ごみ] 汚物を取り除く"
  },
  {
    "id": "sb_burn_5",
    "modelId": "paper",
    "name": "カード（紙製）",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "プラスチック製のものは資源",
    "tip": "[可燃ごみ] 公式表記「カード（紙・プラスチック製）」。プラスチック製のものは資源"
  },
  {
    "id": "sb_burn_6",
    "modelId": "paper",
    "name": "カーボン紙",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "資源になりません",
    "tip": "[可燃ごみ] 資源になりません"
  },
  {
    "id": "sb_burn_7",
    "modelId": "foodbag",
    "name": "貝殻",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_8",
    "modelId": "papercup",
    "name": "カップめん容器（紙製・汚れあり）",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "プラ製できれいなものは資源",
    "tip": "[可燃ごみ] 公式表記「カップめん容器（紙・プラスチック製）」。プラスチック製は資源、汚れが落ちなければ可燃ごみ"
  },
  {
    "id": "sb_burn_9",
    "modelId": "bag",
    "name": "紙おむつ",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "汚物を取り除く",
    "tip": "[可燃ごみ] 汚物を取り除く"
  },
  {
    "id": "sb_burn_10",
    "modelId": "paper",
    "name": "紙くず",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_11",
    "modelId": "tray",
    "name": "紙皿",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_12",
    "modelId": "papercup",
    "name": "紙コップ",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_13",
    "modelId": "disc",
    "name": "ガムテープ",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_14",
    "modelId": "clothes",
    "name": "革製品",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "30cm角以上は粗大ごみ",
    "tip": "[可燃ごみ] 30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_burn_15",
    "modelId": "bag",
    "name": "乾燥剤",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_16",
    "modelId": "paper",
    "name": "感熱紙",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_17",
    "modelId": "utensil",
    "name": "木の枝、木くず",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "太さ10cm・長さ50cm以下",
    "tip": "[可燃ごみ] 太さ10cm・長さ50cm以下。多量は清掃事務所へ"
  },
  {
    "id": "sb_burn_18",
    "modelId": "paper",
    "name": "救急ばんそうこう",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_19",
    "modelId": "paper",
    "name": "金色・銀色の紙",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_20",
    "modelId": "tray",
    "name": "薬のシート",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "プラスチック製のものは資源",
    "tip": "[可燃ごみ] プラスチック製のものは資源"
  },
  {
    "id": "sb_burn_21",
    "modelId": "shoe",
    "name": "靴",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_22",
    "modelId": "clothes",
    "name": "靴下",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_23",
    "modelId": "clothes",
    "name": "クッション",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "30cm角以上は粗大ごみ",
    "tip": "[可燃ごみ] 30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_burn_24",
    "modelId": "bag",
    "name": "ゴム製品",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_25",
    "modelId": "papercup",
    "name": "コルク栓",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_26",
    "modelId": "milk",
    "name": "酒パック",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_27",
    "modelId": "paper",
    "name": "写真",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_28",
    "modelId": "disc",
    "name": "写真フィルム（ネガ）",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_29",
    "modelId": "shoe",
    "name": "スキー靴",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "30cm角以上は粗大ごみ",
    "tip": "[可燃ごみ] 30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_burn_30",
    "modelId": "clothes",
    "name": "ストッキング",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_31",
    "modelId": "utensil",
    "name": "ストロー",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "プラスチック製は資源",
    "tip": "[可燃ごみ] プラスチック製は資源"
  },
  {
    "id": "sb_burn_32",
    "modelId": "bag",
    "name": "生理用品",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_33",
    "modelId": "clothes",
    "name": "ぞうきん",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_34",
    "modelId": "newspaper",
    "name": "ダイレクトメール",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_35",
    "modelId": "utensil",
    "name": "竹串",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "折るか紙に包み「キケン」と表示",
    "tip": "[可燃ごみ] 折るか紙に包み「キケン」と表示"
  },
  {
    "id": "sb_burn_36",
    "modelId": "papercup",
    "name": "脱臭剤",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_37",
    "modelId": "foodbag",
    "name": "卵の殻",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_38",
    "modelId": "paper",
    "name": "ティッシュペーパー",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_39",
    "modelId": "paper",
    "name": "トランプ（紙・プラスチック製）",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "プラスチック製は資源",
    "tip": "[可燃ごみ] プラスチック製は資源"
  },
  {
    "id": "sb_burn_40",
    "modelId": "shoe",
    "name": "長靴",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_41",
    "modelId": "foodbag",
    "name": "生ごみ",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_42",
    "modelId": "clothes",
    "name": "ぬいぐるみ",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "30cm角以上は粗大ごみ",
    "tip": "[可燃ごみ] 30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_burn_43",
    "modelId": "foodbag",
    "name": "粘土",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_44",
    "modelId": "paper",
    "name": "ノンカーボン紙",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "資源になりません",
    "tip": "[可燃ごみ] 資源になりません"
  },
  {
    "id": "sb_burn_45",
    "modelId": "paper",
    "name": "はがき",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_46",
    "modelId": "utensil",
    "name": "花火（使用済み）",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "水にぬらして出す",
    "tip": "[可燃ごみ] 水にぬらして出す"
  },
  {
    "id": "sb_burn_47",
    "modelId": "utensil",
    "name": "歯ブラシ",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_48",
    "modelId": "utensil",
    "name": "ハンガー（木製・プラスチック製）",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "プラスチック製は資源",
    "tip": "[可燃ごみ] プラスチック製は資源"
  },
  {
    "id": "sb_burn_49",
    "modelId": "bag",
    "name": "ビーズ（クッション）",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "30cm超は粗大ごみ",
    "tip": "[可燃ごみ] 30cm超は粗大ごみ。小さいもの・中身のみは他のごみと混ぜる"
  },
  {
    "id": "sb_burn_50",
    "modelId": "paper",
    "name": "ビニールコート紙",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_51",
    "modelId": "bag",
    "name": "フィルム",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_52",
    "modelId": "paper",
    "name": "プリペイドカード",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_53",
    "modelId": "bento",
    "name": "弁当容器",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "プラスチック製は資源",
    "tip": "[可燃ごみ] プラスチック製は資源。汚れが落ちなければ可燃ごみ"
  },
  {
    "id": "sb_burn_54",
    "modelId": "bag",
    "name": "保冷剤",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_55",
    "modelId": "clothes",
    "name": "枕",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "30cm角以上は粗大ごみ",
    "tip": "[可燃ごみ] 30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_burn_56",
    "modelId": "disc",
    "name": "輪ゴム",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_burn_57",
    "modelId": "utensil",
    "name": "割り箸",
    "category": "burn",
    "officialCategory": "可燃ごみ",
    "shortDesc": "渋谷区: 可燃ごみ",
    "tip": "渋谷区公式区分: 可燃ごみ"
  },
  {
    "id": "sb_other_1",
    "modelId": "spray",
    "name": "小型充電式電池",
    "category": "other",
    "officialCategory": "拠点回収",
    "shortDesc": "メーカー・販売店または区回収拠点へ",
    "tip": "[拠点回収] メーカー・販売店または区回収拠点へ。膨張・破損品も回収"
  },
  {
    "id": "sb_other_2",
    "modelId": "cardboard",
    "name": "自転車（まだ乗れるもの）",
    "category": "other",
    "officialCategory": "拠点回収",
    "shortDesc": "自転車集積所で拠点回収",
    "tip": "[拠点回収] 自転車集積所で拠点回収"
  },
  {
    "id": "sb_other_3",
    "modelId": "bento",
    "name": "電動自転車のバッテリー",
    "category": "other",
    "officialCategory": "拠点回収",
    "shortDesc": "メーカー・販売店または区回収拠点へ",
    "tip": "[拠点回収] メーカー・販売店または区回収拠点へ"
  },
  {
    "id": "sb_other_4",
    "modelId": "bento",
    "name": "モバイルバッテリー",
    "category": "other",
    "officialCategory": "拠点回収",
    "shortDesc": "メーカー・販売店または区回収拠点へ",
    "tip": "[拠点回収] メーカー・販売店または区回収拠点へ。膨張・変形・破損品も回収"
  },
  {
    "id": "sb_burn_58",
    "modelId": "pet",
    "name": "油（食用）",
    "category": "burn",
    "officialCategory": "拠点回収または可燃ごみ",
    "shortDesc": "拠点回収あり",
    "tip": "[拠点回収または可燃ごみ] 拠点回収あり。集積所では布などにしみこませるか固めて可燃ごみ"
  },
  {
    "id": "sb_burn_59",
    "modelId": "clothes",
    "name": "衣類",
    "category": "burn",
    "officialCategory": "拠点回収または可燃ごみ",
    "shortDesc": "拠点回収あり",
    "tip": "[拠点回収または可燃ごみ] 拠点回収あり。集積所では可燃ごみ"
  },
  {
    "id": "sb_burn_60",
    "modelId": "milk",
    "name": "紙パック",
    "category": "burn",
    "officialCategory": "拠点回収または可燃ごみ",
    "shortDesc": "拠点回収あり",
    "tip": "[拠点回収または可燃ごみ] 拠点回収あり。集積所では可燃ごみ"
  },
  {
    "id": "sb_burn_61",
    "modelId": "milk",
    "name": "牛乳パック",
    "category": "burn",
    "officialCategory": "拠点回収または可燃ごみ",
    "shortDesc": "拠点回収あり",
    "tip": "[拠点回収または可燃ごみ] 拠点回収あり。集積所では可燃ごみ"
  },
  {
    "id": "sb_res_1",
    "modelId": "tray",
    "name": "発泡スチロールトレイ",
    "category": "res",
    "officialCategory": "拠点回収または資源",
    "shortDesc": "拠点回収あり",
    "tip": "[拠点回収または資源] 拠点回収あり。集積所では資源。汚れが落ちなければ可燃ごみ"
  },
  {
    "id": "sb_nonburn_1",
    "modelId": "can",
    "name": "ACアダプター",
    "category": "nonburn",
    "officialCategory": "拠点回収または不燃ごみ",
    "shortDesc": "小型家電拠点回収あり",
    "tip": "[拠点回収または不燃ごみ] 小型家電拠点回収あり。集積所では不燃ごみ"
  },
  {
    "id": "sb_nonburn_2",
    "modelId": "can",
    "name": "カーナビ（ポータブル型）",
    "category": "nonburn",
    "officialCategory": "拠点回収または不燃ごみ",
    "shortDesc": "小型家電拠点回収あり",
    "tip": "[拠点回収または不燃ごみ] 小型家電拠点回収あり。集積所では不燃ごみ"
  },
  {
    "id": "sb_nonburn_3",
    "modelId": "bento",
    "name": "携帯音楽プレーヤー",
    "category": "nonburn",
    "officialCategory": "拠点回収または不燃ごみ",
    "shortDesc": "小型家電拠点回収あり",
    "tip": "[拠点回収または不燃ごみ] 小型家電拠点回収あり。集積所では不燃ごみ"
  },
  {
    "id": "sb_nonburn_4",
    "modelId": "bento",
    "name": "携帯ゲーム機器",
    "category": "nonburn",
    "officialCategory": "拠点回収または不燃ごみ",
    "shortDesc": "小型家電拠点回収あり",
    "tip": "[拠点回収または不燃ごみ] 小型家電拠点回収あり。集積所では不燃ごみ"
  },
  {
    "id": "sb_nonburn_5",
    "modelId": "bento",
    "name": "携帯電話",
    "category": "nonburn",
    "officialCategory": "拠点回収または不燃ごみ",
    "shortDesc": "小型家電拠点回収あり",
    "tip": "[拠点回収または不燃ごみ] 小型家電拠点回収あり。集積所では不燃ごみ"
  },
  {
    "id": "sb_nonburn_6",
    "modelId": "can",
    "name": "スマートフォン",
    "category": "nonburn",
    "officialCategory": "拠点回収または不燃ごみ",
    "shortDesc": "小型家電拠点回収あり",
    "tip": "[拠点回収または不燃ごみ] 小型家電拠点回収あり。集積所では不燃ごみ"
  },
  {
    "id": "sb_nonburn_7",
    "modelId": "bento",
    "name": "デジタルカメラ",
    "category": "nonburn",
    "officialCategory": "拠点回収または不燃ごみ",
    "shortDesc": "電池類を外す",
    "tip": "[拠点回収または不燃ごみ] 電池類を外す。小型家電拠点回収あり"
  },
  {
    "id": "sb_nonburn_8",
    "modelId": "can",
    "name": "電子辞書",
    "category": "nonburn",
    "officialCategory": "拠点回収または不燃ごみ",
    "shortDesc": "小型家電拠点回収あり",
    "tip": "[拠点回収または不燃ごみ] 小型家電拠点回収あり。集積所では不燃ごみ"
  },
  {
    "id": "sb_nonburn_9",
    "modelId": "can",
    "name": "電卓（卓上計算機）",
    "category": "nonburn",
    "officialCategory": "拠点回収または不燃ごみ",
    "shortDesc": "小型家電拠点回収あり",
    "tip": "[拠点回収または不燃ごみ] 小型家電拠点回収あり。集積所では不燃ごみ"
  },
  {
    "id": "sb_nonburn_10",
    "modelId": "bento",
    "name": "ビデオカメラ（ポータブル型）",
    "category": "nonburn",
    "officialCategory": "拠点回収または不燃ごみ",
    "shortDesc": "小型家電拠点回収あり",
    "tip": "[拠点回収または不燃ごみ] 小型家電拠点回収あり。集積所では不燃ごみ"
  },
  {
    "id": "sb_other_5",
    "modelId": "cardboard",
    "name": "衣類乾燥機",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "家電リサイクル対象",
    "tip": "[区では収集しません] 家電リサイクル対象"
  },
  {
    "id": "sb_other_6",
    "modelId": "cardboard",
    "name": "エアコン",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "家電リサイクル対象",
    "tip": "[区では収集しません] 家電リサイクル対象"
  },
  {
    "id": "sb_other_7",
    "modelId": "cardboard",
    "name": "エンジンオイル",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "販売店や専門業者へ",
    "tip": "[区では収集しません] 販売店や専門業者へ"
  },
  {
    "id": "sb_other_8",
    "modelId": "cardboard",
    "name": "オートバイ",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "販売店や専門業者へ",
    "tip": "[区では収集しません] 販売店や専門業者へ"
  },
  {
    "id": "sb_other_9",
    "modelId": "cardboard",
    "name": "ガソリン",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "販売店や専門業者へ",
    "tip": "[区では収集しません] 販売店や専門業者へ"
  },
  {
    "id": "sb_other_10",
    "modelId": "cardboard",
    "name": "金庫（耐火金庫）",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "専門業者へ",
    "tip": "[区では収集しません] 専門業者へ"
  },
  {
    "id": "sb_other_11",
    "modelId": "cardboard",
    "name": "自動車",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "販売店や専門業者へ",
    "tip": "[区では収集しません] 販売店や専門業者へ"
  },
  {
    "id": "sb_other_12",
    "modelId": "spray",
    "name": "消火器",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "専門業者へ",
    "tip": "[区では収集しません] 専門業者へ"
  },
  {
    "id": "sb_other_13",
    "modelId": "cardboard",
    "name": "シンナー",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "専門業者へ",
    "tip": "[区では収集しません] 専門業者へ"
  },
  {
    "id": "sb_other_14",
    "modelId": "cardboard",
    "name": "砂",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "販売店や清掃事務所へ相談",
    "tip": "[区では収集しません] 販売店や清掃事務所へ相談"
  },
  {
    "id": "sb_other_15",
    "modelId": "cardboard",
    "name": "石油",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "販売店や専門業者へ",
    "tip": "[区では収集しません] 販売店や専門業者へ"
  },
  {
    "id": "sb_other_16",
    "modelId": "cardboard",
    "name": "洗濯機",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "家電リサイクル対象",
    "tip": "[区では収集しません] 家電リサイクル対象"
  },
  {
    "id": "sb_other_17",
    "modelId": "disc",
    "name": "タイヤ",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "販売店や専門業者へ",
    "tip": "[区では収集しません] 販売店や専門業者へ"
  },
  {
    "id": "sb_other_18",
    "modelId": "cardboard",
    "name": "土",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "販売元または清掃事務所へ相談",
    "tip": "[区では収集しません] 販売元または清掃事務所へ相談"
  },
  {
    "id": "sb_other_19",
    "modelId": "cardboard",
    "name": "テレビ",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "家電リサイクル対象",
    "tip": "[区では収集しません] 家電リサイクル対象"
  },
  {
    "id": "sb_other_20",
    "modelId": "spray",
    "name": "電池（充電式・ボタン電池）",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "販売店回収ボックスへ",
    "tip": "[区では収集しません] 販売店回収ボックスへ"
  },
  {
    "id": "sb_other_21",
    "modelId": "cardboard",
    "name": "灯油",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "販売元や専門業者へ",
    "tip": "[区では収集しません] 販売元や専門業者へ"
  },
  {
    "id": "sb_other_22",
    "modelId": "cardboard",
    "name": "塗料",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "販売元や専門業者へ",
    "tip": "[区では収集しません] 販売元や専門業者へ"
  },
  {
    "id": "sb_other_23",
    "modelId": "cardboard",
    "name": "バイク",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "販売店や専門業者へ",
    "tip": "[区では収集しません] 販売店や専門業者へ"
  },
  {
    "id": "sb_other_24",
    "modelId": "cardboard",
    "name": "パソコン",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "パソコンリサイクルへ",
    "tip": "[区では収集しません] パソコンリサイクルへ"
  },
  {
    "id": "sb_other_25",
    "modelId": "cardboard",
    "name": "ピアノ",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "販売店や専門業者へ",
    "tip": "[区では収集しません] 販売店や専門業者へ"
  },
  {
    "id": "sb_other_26",
    "modelId": "cardboard",
    "name": "ブロック",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "販売店や専門業者へ",
    "tip": "[区では収集しません] 販売店や専門業者へ"
  },
  {
    "id": "sb_other_27",
    "modelId": "spray",
    "name": "プロパンガスボンベ",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "販売店や専門業者へ",
    "tip": "[区では収集しません] 販売店や専門業者へ"
  },
  {
    "id": "sb_other_28",
    "modelId": "cardboard",
    "name": "ペットのふん",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "トイレに流す",
    "tip": "[区では収集しません] トイレに流す"
  },
  {
    "id": "sb_other_29",
    "modelId": "cardboard",
    "name": "ベンジン",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "販売店や専門業者へ",
    "tip": "[区では収集しません] 販売店や専門業者へ"
  },
  {
    "id": "sb_other_30",
    "modelId": "spray",
    "name": "ボタン電池",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "販売店回収ボックスへ",
    "tip": "[区では収集しません] 販売店回収ボックスへ"
  },
  {
    "id": "sb_other_31",
    "modelId": "glass",
    "name": "薬品（工業用）",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "販売店や専門業者へ",
    "tip": "[区では収集しません] 販売店や専門業者へ"
  },
  {
    "id": "sb_other_32",
    "modelId": "cardboard",
    "name": "冷蔵庫",
    "category": "other",
    "officialCategory": "区では収集しません",
    "shortDesc": "家電リサイクル対象",
    "tip": "[区では収集しません] 家電リサイクル対象"
  },
  {
    "id": "sb_other_33",
    "modelId": "bento",
    "name": "自動車やバイクのバッテリー",
    "category": "other",
    "officialCategory": "区で収集できないもの",
    "shortDesc": "メーカー・販売店へ",
    "tip": "[区で収集できないもの] メーカー・販売店へ"
  },
  {
    "id": "sb_other_34",
    "modelId": "cardboard",
    "name": "ポータブル電源",
    "category": "other",
    "officialCategory": "区で収集できないもの",
    "shortDesc": "メーカーや販売店へ",
    "tip": "[区で収集できないもの] メーカーや販売店へ"
  },
  {
    "id": "sb_other_35",
    "modelId": "cardboard",
    "name": "血圧計（水銀使用のもの）",
    "category": "other",
    "officialCategory": "個別",
    "shortDesc": "清掃事務所に連絡",
    "tip": "[個別] 清掃事務所に連絡"
  },
  {
    "id": "sb_other_36",
    "modelId": "cardboard",
    "name": "体温計（水銀使用のもの）",
    "category": "other",
    "officialCategory": "個別",
    "shortDesc": "清掃事務所に連絡",
    "tip": "[個別] 清掃事務所に連絡"
  },
  {
    "id": "sb_res_2",
    "modelId": "cardboard",
    "name": "空き箱（紙製）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "のり付けされていたものやビニールコ…",
    "tip": "[資源] のり付けされていたものやビニールコート紙、化粧品の箱は可燃ごみ"
  },
  {
    "id": "sb_res_3",
    "modelId": "can",
    "name": "アルミ缶（飲食料用）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_4",
    "modelId": "papercup",
    "name": "植木鉢（プラスチック製）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "植物・土・砂利を除く",
    "tip": "[資源] 植物・土・砂利を除く。30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_res_5",
    "modelId": "bento",
    "name": "ウレタン",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "30cm角以上は粗大ごみ",
    "tip": "[資源] 30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_res_6",
    "modelId": "disc",
    "name": "MD",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_7",
    "modelId": "newspaper",
    "name": "OA用紙",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる。感熱紙は可燃ごみ"
  },
  {
    "id": "sb_res_8",
    "modelId": "can",
    "name": "お菓子・お茶の缶",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_9",
    "modelId": "bento",
    "name": "カセットテープ",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_10",
    "modelId": "spray",
    "name": "カセットボンベ",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "使い切り、びん・缶とは別袋",
    "tip": "[資源] 使い切り、びん・缶とは別袋。残量ありは表示して別袋"
  },
  {
    "id": "sb_res_11",
    "modelId": "book",
    "name": "カタログ類",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる。サンプル帳は可燃ごみ"
  },
  {
    "id": "sb_res_12",
    "modelId": "glass",
    "name": "ガラスびん（飲食料用）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_13",
    "modelId": "can",
    "name": "缶（飲食料用）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "びんと缶は別袋",
    "tip": "[資源] びんと缶は別袋。スプレー缶・カセットボンベとも分ける"
  },
  {
    "id": "sb_res_14",
    "modelId": "can",
    "name": "缶詰（中身のないきれいなもの）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "油缶・汚れた缶は不燃ごみ",
    "tip": "[資源] 油缶・汚れた缶は不燃ごみ"
  },
  {
    "id": "sb_res_15",
    "modelId": "disc",
    "name": "キャップ（プラスチック製）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_16",
    "modelId": "book",
    "name": "教科書",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる"
  },
  {
    "id": "sb_res_17",
    "modelId": "tube",
    "name": "蛍光管",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "割れないよう購入時のケースなどに入…",
    "tip": "[資源] 割れないよう購入時のケースなどに入れる。割れたもの・LEDは不燃ごみ"
  },
  {
    "id": "sb_res_18",
    "modelId": "newspaper",
    "name": "雑紙類（包装紙・紙袋・コピー用紙）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる"
  },
  {
    "id": "sb_res_19",
    "modelId": "disc",
    "name": "CD",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_20",
    "modelId": "book",
    "name": "辞書・辞典",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる"
  },
  {
    "id": "sb_res_21",
    "modelId": "utensil",
    "name": "シャープペンシル（プラスチック製）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_22",
    "modelId": "papercup",
    "name": "除湿剤",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "中の水を捨てる",
    "tip": "[資源] 中の水を捨てる"
  },
  {
    "id": "sb_res_23",
    "modelId": "book",
    "name": "書籍",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる"
  },
  {
    "id": "sb_res_24",
    "modelId": "tray",
    "name": "食器（プラスチック製）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "汚れが落ちなければ可燃ごみ",
    "tip": "[資源] 汚れが落ちなければ可燃ごみ"
  },
  {
    "id": "sb_res_25",
    "modelId": "newspaper",
    "name": "新聞",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_26",
    "modelId": "spray",
    "name": "スプレー缶",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "使い切り、びん・缶とは別袋",
    "tip": "[資源] 使い切り、びん・缶とは別袋。残量ありは表示して別袋"
  },
  {
    "id": "sb_res_27",
    "modelId": "tray",
    "name": "卵パック（プラスチック製）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_28",
    "modelId": "book",
    "name": "単行本",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる"
  },
  {
    "id": "sb_res_29",
    "modelId": "cardboard",
    "name": "ダンボール",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "ダンボールのみで束ねる",
    "tip": "[資源] ダンボールのみで束ねる"
  },
  {
    "id": "sb_res_30",
    "modelId": "newspaper",
    "name": "ちらし（新聞折込）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "新聞と一緒に束ねる",
    "tip": "[資源] 新聞と一緒に束ねる"
  },
  {
    "id": "sb_res_31",
    "modelId": "disc",
    "name": "DVD",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_32",
    "modelId": "book",
    "name": "電話帳",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_33",
    "modelId": "tray",
    "name": "納豆の容器",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "汚れが落ちなければ可燃ごみ",
    "tip": "[資源] 汚れが落ちなければ可燃ごみ"
  },
  {
    "id": "sb_res_34",
    "modelId": "book",
    "name": "ノート",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる"
  },
  {
    "id": "sb_res_35",
    "modelId": "can",
    "name": "海苔の缶",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "びん・缶は別袋",
    "tip": "[資源] びん・缶は別袋"
  },
  {
    "id": "sb_res_36",
    "modelId": "bento",
    "name": "発泡スチロール",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_37",
    "modelId": "book",
    "name": "パンフレット",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる"
  },
  {
    "id": "sb_res_38",
    "modelId": "bento",
    "name": "ビデオテープ",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_39",
    "modelId": "bag",
    "name": "ビニール袋",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_40",
    "modelId": "glass",
    "name": "びん（酒類）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "びんと缶は別袋",
    "tip": "[資源] びんと缶は別袋"
  },
  {
    "id": "sb_res_41",
    "modelId": "glass",
    "name": "びん（飲食料用）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "びんと缶は別袋",
    "tip": "[資源] びんと缶は別袋"
  },
  {
    "id": "sb_res_42",
    "modelId": "newspaper",
    "name": "封筒（紙製）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる"
  },
  {
    "id": "sb_res_43",
    "modelId": "newspaper",
    "name": "封筒（窓付き）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "窓のプラスチック部分を切り取る",
    "tip": "[資源] 窓のプラスチック部分を切り取る"
  },
  {
    "id": "sb_res_44",
    "modelId": "bag",
    "name": "プラスチック類",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_45",
    "modelId": "disc",
    "name": "フロッピーディスク",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_46",
    "modelId": "pet",
    "name": "ペットボトル",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "中をすすいでつぶす",
    "tip": "[資源] 中をすすいでつぶす"
  },
  {
    "id": "sb_res_47",
    "modelId": "disc",
    "name": "ペットボトルのキャップ・ラベル",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_48",
    "modelId": "newspaper",
    "name": "包装紙",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる"
  },
  {
    "id": "sb_res_49",
    "modelId": "cardboard",
    "name": "ボール紙",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる。ロウ引きは可燃ごみ"
  },
  {
    "id": "sb_res_50",
    "modelId": "utensil",
    "name": "ボールペン（プラスチック製）",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_51",
    "modelId": "bag",
    "name": "ポリ袋",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_52",
    "modelId": "book",
    "name": "本",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "雑誌と一緒に束ねる",
    "tip": "[資源] 雑誌と一緒に束ねる"
  },
  {
    "id": "sb_res_53",
    "modelId": "pet",
    "name": "マヨネーズの容器",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "汚れが落ちなければ可燃ごみ",
    "tip": "[資源] 汚れが落ちなければ可燃ごみ"
  },
  {
    "id": "sb_res_54",
    "modelId": "paper",
    "name": "メモ用紙",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_55",
    "modelId": "bag",
    "name": "ラップ類",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_56",
    "modelId": "disc",
    "name": "レーザーディスク",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_57",
    "modelId": "disc",
    "name": "レコード",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_58",
    "modelId": "bag",
    "name": "レジ袋",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "渋谷区: 資源",
    "tip": "渋谷区公式区分: 資源"
  },
  {
    "id": "sb_res_59",
    "modelId": "bag",
    "name": "レトルト食品のパック",
    "category": "res",
    "officialCategory": "資源",
    "shortDesc": "汚れが落ちなければ可燃ごみ",
    "tip": "[資源] 汚れが落ちなければ可燃ごみ"
  },
  {
    "id": "sb_other_37",
    "modelId": "cardboard",
    "name": "衣装ケース",
    "category": "other",
    "officialCategory": "粗大ごみ",
    "shortDesc": "渋谷区: 粗大ごみ",
    "tip": "渋谷区公式区分: 粗大ごみ"
  },
  {
    "id": "sb_other_38",
    "modelId": "clothes",
    "name": "カーペット",
    "category": "other",
    "officialCategory": "粗大ごみ",
    "shortDesc": "渋谷区: 粗大ごみ",
    "tip": "渋谷区公式区分: 粗大ごみ"
  },
  {
    "id": "sb_other_39",
    "modelId": "cardboard",
    "name": "家具",
    "category": "other",
    "officialCategory": "粗大ごみ",
    "shortDesc": "渋谷区: 粗大ごみ",
    "tip": "渋谷区公式区分: 粗大ごみ"
  },
  {
    "id": "sb_other_40",
    "modelId": "cardboard",
    "name": "空気清浄機",
    "category": "other",
    "officialCategory": "粗大ごみ",
    "shortDesc": "渋谷区: 粗大ごみ",
    "tip": "渋谷区公式区分: 粗大ごみ"
  },
  {
    "id": "sb_other_41",
    "modelId": "cardboard",
    "name": "ゴルフクラブ・ゴルフバッグ",
    "category": "other",
    "officialCategory": "粗大ごみ",
    "shortDesc": "渋谷区: 粗大ごみ",
    "tip": "渋谷区公式区分: 粗大ごみ"
  },
  {
    "id": "sb_other_42",
    "modelId": "clothes",
    "name": "座布団",
    "category": "other",
    "officialCategory": "粗大ごみ",
    "shortDesc": "渋谷区: 粗大ごみ",
    "tip": "渋谷区公式区分: 粗大ごみ"
  },
  {
    "id": "sb_other_43",
    "modelId": "cardboard",
    "name": "自転車",
    "category": "other",
    "officialCategory": "粗大ごみ",
    "shortDesc": "渋谷区: 粗大ごみ",
    "tip": "渋谷区公式区分: 粗大ごみ"
  },
  {
    "id": "sb_other_44",
    "modelId": "cardboard",
    "name": "スーツケース",
    "category": "other",
    "officialCategory": "粗大ごみ",
    "shortDesc": "渋谷区: 粗大ごみ",
    "tip": "渋谷区公式区分: 粗大ごみ"
  },
  {
    "id": "sb_other_45",
    "modelId": "utensil",
    "name": "スキー板・ストック",
    "category": "other",
    "officialCategory": "粗大ごみ",
    "shortDesc": "渋谷区: 粗大ごみ",
    "tip": "渋谷区公式区分: 粗大ごみ"
  },
  {
    "id": "sb_other_46",
    "modelId": "cardboard",
    "name": "掃除機",
    "category": "other",
    "officialCategory": "粗大ごみ",
    "shortDesc": "渋谷区: 粗大ごみ",
    "tip": "渋谷区公式区分: 粗大ごみ"
  },
  {
    "id": "sb_other_47",
    "modelId": "clothes",
    "name": "電気毛布",
    "category": "other",
    "officialCategory": "粗大ごみ",
    "shortDesc": "渋谷区: 粗大ごみ",
    "tip": "渋谷区公式区分: 粗大ごみ"
  },
  {
    "id": "sb_other_48",
    "modelId": "cardboard",
    "name": "ビデオデッキ",
    "category": "other",
    "officialCategory": "粗大ごみ",
    "shortDesc": "渋谷区: 粗大ごみ",
    "tip": "渋谷区公式区分: 粗大ごみ"
  },
  {
    "id": "sb_other_49",
    "modelId": "clothes",
    "name": "布団",
    "category": "other",
    "officialCategory": "粗大ごみ",
    "shortDesc": "渋谷区: 粗大ごみ",
    "tip": "渋谷区公式区分: 粗大ごみ"
  },
  {
    "id": "sb_other_50",
    "modelId": "clothes",
    "name": "毛布",
    "category": "other",
    "officialCategory": "粗大ごみ",
    "shortDesc": "渋谷区: 粗大ごみ",
    "tip": "渋谷区公式区分: 粗大ごみ"
  },
  {
    "id": "sb_other_51",
    "modelId": "utensil",
    "name": "物干し竿",
    "category": "other",
    "officialCategory": "粗大ごみ",
    "shortDesc": "渋谷区: 粗大ごみ",
    "tip": "渋谷区公式区分: 粗大ごみ"
  },
  {
    "id": "sb_nonburn_11",
    "modelId": "bento",
    "name": "アイロン",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "30センチメートル角以上のものは粗…",
    "tip": "[不燃ごみ] 30センチメートル角以上のものは粗大ごみへ"
  },
  {
    "id": "sb_nonburn_12",
    "modelId": "glass",
    "name": "油の容器（金属・ガラス製）",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "汚れたびん・カン・ペットボトルは資…",
    "tip": "[不燃ごみ] 汚れたびん・カン・ペットボトルは資源になりません"
  },
  {
    "id": "sb_nonburn_13",
    "modelId": "can",
    "name": "アルミホイル・アルミ箔",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "渋谷区: 不燃ごみ",
    "tip": "渋谷区公式区分: 不燃ごみ"
  },
  {
    "id": "sb_nonburn_14",
    "modelId": "can",
    "name": "一斗缶",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "中身のないもの",
    "tip": "[不燃ごみ] 中身のないもの。きれいな食品用は資源"
  },
  {
    "id": "sb_nonburn_15",
    "modelId": "can",
    "name": "植木鉢（陶磁器製）",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "植物・土・砂利を除く",
    "tip": "[不燃ごみ] 植物・土・砂利を除く。30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_nonburn_16",
    "modelId": "bento",
    "name": "LED蛍光管",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "ケースに入れる",
    "tip": "[不燃ごみ] ケースに入れる。水銀を含む蛍光管は資源"
  },
  {
    "id": "sb_nonburn_17",
    "modelId": "can",
    "name": "延長コード",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "長いものは束ねるか裁断",
    "tip": "[不燃ごみ] 長いものは束ねるか裁断"
  },
  {
    "id": "sb_nonburn_18",
    "modelId": "can",
    "name": "カイロ（金属製）",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "渋谷区: 不燃ごみ",
    "tip": "渋谷区公式区分: 不燃ごみ"
  },
  {
    "id": "sb_nonburn_19",
    "modelId": "can",
    "name": "カイロ（使い捨て）",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "渋谷区: 不燃ごみ",
    "tip": "渋谷区公式区分: 不燃ごみ"
  },
  {
    "id": "sb_nonburn_20",
    "modelId": "tray",
    "name": "鏡",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "30cm角以上は粗大ごみ",
    "tip": "[不燃ごみ] 30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_nonburn_21",
    "modelId": "utensil",
    "name": "傘",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "渋谷区: 不燃ごみ",
    "tip": "渋谷区公式区分: 不燃ごみ"
  },
  {
    "id": "sb_nonburn_22",
    "modelId": "can",
    "name": "カミソリ刃",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "新聞紙などに包み「キケン」と表示",
    "tip": "[不燃ごみ] 新聞紙などに包み「キケン」と表示"
  },
  {
    "id": "sb_nonburn_23",
    "modelId": "glass",
    "name": "ガラス製品",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "新聞紙などに包み「キケン」と表示",
    "tip": "[不燃ごみ] 新聞紙などに包み「キケン」と表示"
  },
  {
    "id": "sb_nonburn_24",
    "modelId": "glass",
    "name": "ガラスびん（割れたびんなど）",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "新聞紙などに包み「キケン」と表示",
    "tip": "[不燃ごみ] 新聞紙などに包み「キケン」と表示"
  },
  {
    "id": "sb_nonburn_25",
    "modelId": "spray",
    "name": "乾電池（アルカリ・マンガン）",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "充電式・ボタン電池は販売店回収",
    "tip": "[不燃ごみ] 充電式・ボタン電池は販売店回収"
  },
  {
    "id": "sb_nonburn_26",
    "modelId": "glass",
    "name": "薬のビン",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "資源になりません",
    "tip": "[不燃ごみ] 資源になりません"
  },
  {
    "id": "sb_nonburn_27",
    "modelId": "glass",
    "name": "化粧品のびん",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "資源になりません",
    "tip": "[不燃ごみ] 資源になりません"
  },
  {
    "id": "sb_nonburn_28",
    "modelId": "utensil",
    "name": "シャープペンシル（金属製）",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "渋谷区: 不燃ごみ",
    "tip": "渋谷区公式区分: 不燃ごみ"
  },
  {
    "id": "sb_nonburn_29",
    "modelId": "glass",
    "name": "食器（陶磁器製・ガラス製）",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "渋谷区: 不燃ごみ",
    "tip": "渋谷区公式区分: 不燃ごみ"
  },
  {
    "id": "sb_nonburn_30",
    "modelId": "can",
    "name": "体温計（プラ製で水銀未使用のもの）",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "電池を取り出して販売店回収へ",
    "tip": "[不燃ごみ] 電池を取り出して販売店回収へ"
  },
  {
    "id": "sb_nonburn_31",
    "modelId": "bento",
    "name": "電球",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "包装ケース等に入れる",
    "tip": "[不燃ごみ] 包装ケース等に入れる。割れていない電球型蛍光灯は資源"
  },
  {
    "id": "sb_nonburn_32",
    "modelId": "spray",
    "name": "電池（マンガン・アルカリ）",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "渋谷区: 不燃ごみ",
    "tip": "渋谷区公式区分: 不燃ごみ"
  },
  {
    "id": "sb_nonburn_33",
    "modelId": "spray",
    "name": "電池（コイン電池）",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "CR・BR型",
    "tip": "[不燃ごみ] CR・BR型。ボタン電池は販売店回収"
  },
  {
    "id": "sb_nonburn_34",
    "modelId": "bento",
    "name": "電話機",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "30cm角以上は粗大ごみ",
    "tip": "[不燃ごみ] 30cm角以上は粗大ごみ。小型家電回収対象サイズあり"
  },
  {
    "id": "sb_nonburn_35",
    "modelId": "can",
    "name": "トースター",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "30cm角以上は粗大ごみ",
    "tip": "[不燃ごみ] 30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_nonburn_36",
    "modelId": "can",
    "name": "塗料缶",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "中身なし、または固まったもののみ",
    "tip": "[不燃ごみ] 中身なし、または固まったもののみ"
  },
  {
    "id": "sb_nonburn_37",
    "modelId": "utensil",
    "name": "ナイフ類",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "新聞紙などに包み「キケン」と表示",
    "tip": "[不燃ごみ] 新聞紙などに包み「キケン」と表示"
  },
  {
    "id": "sb_nonburn_38",
    "modelId": "can",
    "name": "鍋",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "渋谷区: 不燃ごみ",
    "tip": "渋谷区公式区分: 不燃ごみ"
  },
  {
    "id": "sb_nonburn_39",
    "modelId": "tray",
    "name": "灰皿",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "渋谷区: 不燃ごみ",
    "tip": "渋谷区公式区分: 不燃ごみ"
  },
  {
    "id": "sb_nonburn_40",
    "modelId": "can",
    "name": "刃物",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "新聞紙などに包み「キケン」と表示",
    "tip": "[不燃ごみ] 新聞紙などに包み「キケン」と表示"
  },
  {
    "id": "sb_nonburn_41",
    "modelId": "can",
    "name": "針",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "新聞紙などに包み「キケン」と表示",
    "tip": "[不燃ごみ] 新聞紙などに包み「キケン」と表示"
  },
  {
    "id": "sb_nonburn_42",
    "modelId": "can",
    "name": "ハンガー（金属製）",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "渋谷区: 不燃ごみ",
    "tip": "渋谷区公式区分: 不燃ごみ"
  },
  {
    "id": "sb_nonburn_43",
    "modelId": "glass",
    "name": "びん（食器・コップなど）",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "化粧びん・油びん・グラス・コップ類…",
    "tip": "[不燃ごみ] 化粧びん・油びん・グラス・コップ類は資源にならない"
  },
  {
    "id": "sb_nonburn_44",
    "modelId": "glass",
    "name": "びん（割れたびん）",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "渋谷区: 不燃ごみ",
    "tip": "渋谷区公式区分: 不燃ごみ"
  },
  {
    "id": "sb_nonburn_45",
    "modelId": "can",
    "name": "フライパン",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "渋谷区: 不燃ごみ",
    "tip": "渋谷区公式区分: 不燃ごみ"
  },
  {
    "id": "sb_nonburn_46",
    "modelId": "utensil",
    "name": "包丁",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "ケース・新聞紙などに包み「キケン」…",
    "tip": "[不燃ごみ] ケース・新聞紙などに包み「キケン」と表示"
  },
  {
    "id": "sb_nonburn_47",
    "modelId": "utensil",
    "name": "ボールペン（金属製）",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "渋谷区: 不燃ごみ",
    "tip": "渋谷区公式区分: 不燃ごみ"
  },
  {
    "id": "sb_nonburn_48",
    "modelId": "can",
    "name": "ポット",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "30cm角以上は粗大ごみ",
    "tip": "[不燃ごみ] 30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_nonburn_49",
    "modelId": "can",
    "name": "やかん",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "渋谷区: 不燃ごみ",
    "tip": "渋谷区公式区分: 不燃ごみ"
  },
  {
    "id": "sb_nonburn_50",
    "modelId": "can",
    "name": "ライター",
    "category": "nonburn",
    "officialCategory": "不燃ごみ",
    "shortDesc": "使い切り、別袋に入れ「キケン」と表示",
    "tip": "[不燃ごみ] 使い切り、別袋に入れ「キケン」と表示"
  }
];

export const SHIBUYA_ALL_ITEMS: ShibuyaCatalogItem[] = [
  {
    "id": "sb_1",
    "name": "油の容器（プラスチック製）",
    "officialCategory": "可燃ごみ",
    "notes": "汚れたびん・カン・ペットボトルは資源になりません"
  },
  {
    "id": "sb_2",
    "name": "鉛筆",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_3",
    "name": "落ち葉",
    "officialCategory": "可燃ごみ",
    "notes": "多量の場合は清掃事務所へ相談"
  },
  {
    "id": "sb_4",
    "name": "おむつ",
    "officialCategory": "可燃ごみ",
    "notes": "汚物を取り除く"
  },
  {
    "id": "sb_5",
    "name": "カード（紙製）",
    "officialCategory": "可燃ごみ",
    "notes": "公式表記「カード（紙・プラスチック製）」。プラスチック製のものは資源"
  },
  {
    "id": "sb_6",
    "name": "カーボン紙",
    "officialCategory": "可燃ごみ",
    "notes": "資源になりません"
  },
  {
    "id": "sb_7",
    "name": "貝殻",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_8",
    "name": "カップめん容器（紙製・汚れあり）",
    "officialCategory": "可燃ごみ",
    "notes": "公式表記「カップめん容器（紙・プラスチック製）」。プラスチック製は資源。汚れが落ちなければ可燃ごみ"
  },
  {
    "id": "sb_9",
    "name": "紙おむつ",
    "officialCategory": "可燃ごみ",
    "notes": "汚物を取り除く"
  },
  {
    "id": "sb_10",
    "name": "紙くず",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_11",
    "name": "紙皿",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_12",
    "name": "紙コップ",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_13",
    "name": "ガムテープ",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_14",
    "name": "革製品",
    "officialCategory": "可燃ごみ",
    "notes": "30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_15",
    "name": "乾燥剤",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_16",
    "name": "感熱紙",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_17",
    "name": "木の枝、木くず",
    "officialCategory": "可燃ごみ",
    "notes": "太さ10cm・長さ50cm以下。多量は清掃事務所へ"
  },
  {
    "id": "sb_18",
    "name": "救急ばんそうこう",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_19",
    "name": "金色・銀色の紙",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_20",
    "name": "薬のシート",
    "officialCategory": "可燃ごみ",
    "notes": "プラスチック製のものは資源"
  },
  {
    "id": "sb_21",
    "name": "靴",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_22",
    "name": "靴下",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_23",
    "name": "クッション",
    "officialCategory": "可燃ごみ",
    "notes": "30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_24",
    "name": "ゴム製品",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_25",
    "name": "コルク栓",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_26",
    "name": "酒パック",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_27",
    "name": "写真",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_28",
    "name": "写真フィルム（ネガ）",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_29",
    "name": "スキー靴",
    "officialCategory": "可燃ごみ",
    "notes": "30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_30",
    "name": "ストッキング",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_31",
    "name": "ストロー",
    "officialCategory": "可燃ごみ",
    "notes": "プラスチック製は資源"
  },
  {
    "id": "sb_32",
    "name": "生理用品",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_33",
    "name": "ぞうきん",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_34",
    "name": "ダイレクトメール",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_35",
    "name": "竹串",
    "officialCategory": "可燃ごみ",
    "notes": "折るか紙に包み「キケン」と表示"
  },
  {
    "id": "sb_36",
    "name": "脱臭剤",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_37",
    "name": "卵の殻",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_38",
    "name": "ティッシュペーパー",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_39",
    "name": "トランプ（紙・プラスチック製）",
    "officialCategory": "可燃ごみ",
    "notes": "プラスチック製は資源"
  },
  {
    "id": "sb_40",
    "name": "長靴",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_41",
    "name": "生ごみ",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_42",
    "name": "ぬいぐるみ",
    "officialCategory": "可燃ごみ",
    "notes": "30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_43",
    "name": "粘土",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_44",
    "name": "ノンカーボン紙",
    "officialCategory": "可燃ごみ",
    "notes": "資源になりません"
  },
  {
    "id": "sb_45",
    "name": "はがき",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_46",
    "name": "花火（使用済み）",
    "officialCategory": "可燃ごみ",
    "notes": "水にぬらして出す"
  },
  {
    "id": "sb_47",
    "name": "歯ブラシ",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_48",
    "name": "ハンガー（木製・プラスチック製）",
    "officialCategory": "可燃ごみ",
    "notes": "プラスチック製は資源"
  },
  {
    "id": "sb_49",
    "name": "ビーズ（クッション）",
    "officialCategory": "可燃ごみ",
    "notes": "30cm超は粗大ごみ。小さいもの・中身のみは他のごみと混ぜる"
  },
  {
    "id": "sb_50",
    "name": "ビニールコート紙",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_51",
    "name": "フィルム",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_52",
    "name": "プリペイドカード",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_53",
    "name": "弁当容器",
    "officialCategory": "可燃ごみ",
    "notes": "プラスチック製は資源。汚れが落ちなければ可燃ごみ"
  },
  {
    "id": "sb_54",
    "name": "保冷剤",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_55",
    "name": "枕",
    "officialCategory": "可燃ごみ",
    "notes": "30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_56",
    "name": "輪ゴム",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_57",
    "name": "割り箸",
    "officialCategory": "可燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_58",
    "name": "小型充電式電池",
    "officialCategory": "拠点回収",
    "notes": "メーカー・販売店または区回収拠点へ。膨張・破損品も回収"
  },
  {
    "id": "sb_59",
    "name": "自転車（まだ乗れるもの）",
    "officialCategory": "拠点回収",
    "notes": "自転車集積所で拠点回収"
  },
  {
    "id": "sb_60",
    "name": "電動自転車のバッテリー",
    "officialCategory": "拠点回収",
    "notes": "メーカー・販売店または区回収拠点へ"
  },
  {
    "id": "sb_61",
    "name": "モバイルバッテリー",
    "officialCategory": "拠点回収",
    "notes": "メーカー・販売店または区回収拠点へ。膨張・変形・破損品も回収"
  },
  {
    "id": "sb_62",
    "name": "油（食用）",
    "officialCategory": "拠点回収または可燃ごみ",
    "notes": "拠点回収あり。集積所では布などにしみこませるか固めて可燃ごみ"
  },
  {
    "id": "sb_63",
    "name": "衣類",
    "officialCategory": "拠点回収または可燃ごみ",
    "notes": "拠点回収あり。集積所では可燃ごみ"
  },
  {
    "id": "sb_64",
    "name": "紙パック",
    "officialCategory": "拠点回収または可燃ごみ",
    "notes": "拠点回収あり。集積所では可燃ごみ"
  },
  {
    "id": "sb_65",
    "name": "牛乳パック",
    "officialCategory": "拠点回収または可燃ごみ",
    "notes": "拠点回収あり。集積所では可燃ごみ"
  },
  {
    "id": "sb_66",
    "name": "発泡スチロールトレイ",
    "officialCategory": "拠点回収または資源",
    "notes": "拠点回収あり。集積所では資源。汚れが落ちなければ可燃ごみ"
  },
  {
    "id": "sb_67",
    "name": "ACアダプター",
    "officialCategory": "拠点回収または不燃ごみ",
    "notes": "小型家電拠点回収あり。集積所では不燃ごみ"
  },
  {
    "id": "sb_68",
    "name": "カーナビ（ポータブル型）",
    "officialCategory": "拠点回収または不燃ごみ",
    "notes": "小型家電拠点回収あり。集積所では不燃ごみ"
  },
  {
    "id": "sb_69",
    "name": "携帯音楽プレーヤー",
    "officialCategory": "拠点回収または不燃ごみ",
    "notes": "小型家電拠点回収あり。集積所では不燃ごみ"
  },
  {
    "id": "sb_70",
    "name": "携帯ゲーム機器",
    "officialCategory": "拠点回収または不燃ごみ",
    "notes": "小型家電拠点回収あり。集積所では不燃ごみ"
  },
  {
    "id": "sb_71",
    "name": "携帯電話",
    "officialCategory": "拠点回収または不燃ごみ",
    "notes": "小型家電拠点回収あり。集積所では不燃ごみ"
  },
  {
    "id": "sb_72",
    "name": "スマートフォン",
    "officialCategory": "拠点回収または不燃ごみ",
    "notes": "小型家電拠点回収あり。集積所では不燃ごみ"
  },
  {
    "id": "sb_73",
    "name": "デジタルカメラ",
    "officialCategory": "拠点回収または不燃ごみ",
    "notes": "電池類を外す。小型家電拠点回収あり"
  },
  {
    "id": "sb_74",
    "name": "電子辞書",
    "officialCategory": "拠点回収または不燃ごみ",
    "notes": "小型家電拠点回収あり。集積所では不燃ごみ"
  },
  {
    "id": "sb_75",
    "name": "電卓（卓上計算機）",
    "officialCategory": "拠点回収または不燃ごみ",
    "notes": "小型家電拠点回収あり。集積所では不燃ごみ"
  },
  {
    "id": "sb_76",
    "name": "ビデオカメラ（ポータブル型）",
    "officialCategory": "拠点回収または不燃ごみ",
    "notes": "小型家電拠点回収あり。集積所では不燃ごみ"
  },
  {
    "id": "sb_77",
    "name": "衣類乾燥機",
    "officialCategory": "区では収集しません",
    "notes": "家電リサイクル対象"
  },
  {
    "id": "sb_78",
    "name": "エアコン",
    "officialCategory": "区では収集しません",
    "notes": "家電リサイクル対象"
  },
  {
    "id": "sb_79",
    "name": "エンジンオイル",
    "officialCategory": "区では収集しません",
    "notes": "販売店や専門業者へ"
  },
  {
    "id": "sb_80",
    "name": "オートバイ",
    "officialCategory": "区では収集しません",
    "notes": "販売店や専門業者へ"
  },
  {
    "id": "sb_81",
    "name": "ガソリン",
    "officialCategory": "区では収集しません",
    "notes": "販売店や専門業者へ"
  },
  {
    "id": "sb_82",
    "name": "金庫（耐火金庫）",
    "officialCategory": "区では収集しません",
    "notes": "専門業者へ"
  },
  {
    "id": "sb_83",
    "name": "自動車",
    "officialCategory": "区では収集しません",
    "notes": "販売店や専門業者へ"
  },
  {
    "id": "sb_84",
    "name": "消火器",
    "officialCategory": "区では収集しません",
    "notes": "専門業者へ"
  },
  {
    "id": "sb_85",
    "name": "シンナー",
    "officialCategory": "区では収集しません",
    "notes": "専門業者へ"
  },
  {
    "id": "sb_86",
    "name": "砂",
    "officialCategory": "区では収集しません",
    "notes": "販売店や清掃事務所へ相談"
  },
  {
    "id": "sb_87",
    "name": "石油",
    "officialCategory": "区では収集しません",
    "notes": "販売店や専門業者へ"
  },
  {
    "id": "sb_88",
    "name": "洗濯機",
    "officialCategory": "区では収集しません",
    "notes": "家電リサイクル対象"
  },
  {
    "id": "sb_89",
    "name": "タイヤ",
    "officialCategory": "区では収集しません",
    "notes": "販売店や専門業者へ"
  },
  {
    "id": "sb_90",
    "name": "土",
    "officialCategory": "区では収集しません",
    "notes": "販売元または清掃事務所へ相談"
  },
  {
    "id": "sb_91",
    "name": "テレビ",
    "officialCategory": "区では収集しません",
    "notes": "家電リサイクル対象"
  },
  {
    "id": "sb_92",
    "name": "電池（充電式・ボタン電池）",
    "officialCategory": "区では収集しません",
    "notes": "販売店回収ボックスへ"
  },
  {
    "id": "sb_93",
    "name": "灯油",
    "officialCategory": "区では収集しません",
    "notes": "販売元や専門業者へ"
  },
  {
    "id": "sb_94",
    "name": "塗料",
    "officialCategory": "区では収集しません",
    "notes": "販売元や専門業者へ"
  },
  {
    "id": "sb_95",
    "name": "バイク",
    "officialCategory": "区では収集しません",
    "notes": "販売店や専門業者へ"
  },
  {
    "id": "sb_96",
    "name": "パソコン",
    "officialCategory": "区では収集しません",
    "notes": "パソコンリサイクルへ"
  },
  {
    "id": "sb_97",
    "name": "ピアノ",
    "officialCategory": "区では収集しません",
    "notes": "販売店や専門業者へ"
  },
  {
    "id": "sb_98",
    "name": "ブロック",
    "officialCategory": "区では収集しません",
    "notes": "販売店や専門業者へ"
  },
  {
    "id": "sb_99",
    "name": "プロパンガスボンベ",
    "officialCategory": "区では収集しません",
    "notes": "販売店や専門業者へ"
  },
  {
    "id": "sb_100",
    "name": "ペットのふん",
    "officialCategory": "区では収集しません",
    "notes": "トイレに流す"
  },
  {
    "id": "sb_101",
    "name": "ベンジン",
    "officialCategory": "区では収集しません",
    "notes": "販売店や専門業者へ"
  },
  {
    "id": "sb_102",
    "name": "ボタン電池",
    "officialCategory": "区では収集しません",
    "notes": "販売店回収ボックスへ"
  },
  {
    "id": "sb_103",
    "name": "薬品（工業用）",
    "officialCategory": "区では収集しません",
    "notes": "販売店や専門業者へ"
  },
  {
    "id": "sb_104",
    "name": "冷蔵庫",
    "officialCategory": "区では収集しません",
    "notes": "家電リサイクル対象"
  },
  {
    "id": "sb_105",
    "name": "自動車やバイクのバッテリー",
    "officialCategory": "区で収集できないもの",
    "notes": "メーカー・販売店へ"
  },
  {
    "id": "sb_106",
    "name": "ポータブル電源",
    "officialCategory": "区で収集できないもの",
    "notes": "メーカーや販売店へ"
  },
  {
    "id": "sb_107",
    "name": "血圧計（水銀使用のもの）",
    "officialCategory": "個別",
    "notes": "清掃事務所に連絡"
  },
  {
    "id": "sb_108",
    "name": "体温計（水銀使用のもの）",
    "officialCategory": "個別",
    "notes": "清掃事務所に連絡"
  },
  {
    "id": "sb_109",
    "name": "空き箱（紙製）",
    "officialCategory": "資源",
    "notes": "のり付けされていたものやビニールコート紙、化粧品の箱は可燃ごみ"
  },
  {
    "id": "sb_110",
    "name": "アルミ缶（飲食料用）",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_111",
    "name": "植木鉢（プラスチック製）",
    "officialCategory": "資源",
    "notes": "植物・土・砂利を除く。30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_112",
    "name": "ウレタン",
    "officialCategory": "資源",
    "notes": "30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_113",
    "name": "MD",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_114",
    "name": "OA用紙",
    "officialCategory": "資源",
    "notes": "雑誌と一緒に束ねる。感熱紙は可燃ごみ"
  },
  {
    "id": "sb_115",
    "name": "お菓子・お茶の缶",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_116",
    "name": "カセットテープ",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_117",
    "name": "カセットボンベ",
    "officialCategory": "資源",
    "notes": "使い切り、びん・缶とは別袋。残量ありは表示して別袋"
  },
  {
    "id": "sb_118",
    "name": "カタログ類",
    "officialCategory": "資源",
    "notes": "雑誌と一緒に束ねる。サンプル帳は可燃ごみ"
  },
  {
    "id": "sb_119",
    "name": "ガラスびん（飲食料用）",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_120",
    "name": "缶（飲食料用）",
    "officialCategory": "資源",
    "notes": "びんと缶は別袋。スプレー缶・カセットボンベとも分ける"
  },
  {
    "id": "sb_121",
    "name": "缶詰（中身のないきれいなもの）",
    "officialCategory": "資源",
    "notes": "油缶・汚れた缶は不燃ごみ"
  },
  {
    "id": "sb_122",
    "name": "キャップ（プラスチック製）",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_123",
    "name": "教科書",
    "officialCategory": "資源",
    "notes": "雑誌と一緒に束ねる"
  },
  {
    "id": "sb_124",
    "name": "蛍光管",
    "officialCategory": "資源",
    "notes": "割れないよう購入時のケースなどに入れる。割れたもの・LEDは不燃ごみ"
  },
  {
    "id": "sb_125",
    "name": "雑紙類（包装紙・紙袋・コピー用紙）",
    "officialCategory": "資源",
    "notes": "雑誌と一緒に束ねる"
  },
  {
    "id": "sb_126",
    "name": "CD",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_127",
    "name": "辞書・辞典",
    "officialCategory": "資源",
    "notes": "雑誌と一緒に束ねる"
  },
  {
    "id": "sb_128",
    "name": "シャープペンシル（プラスチック製）",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_129",
    "name": "除湿剤",
    "officialCategory": "資源",
    "notes": "中の水を捨てる"
  },
  {
    "id": "sb_130",
    "name": "書籍",
    "officialCategory": "資源",
    "notes": "雑誌と一緒に束ねる"
  },
  {
    "id": "sb_131",
    "name": "食器（プラスチック製）",
    "officialCategory": "資源",
    "notes": "汚れが落ちなければ可燃ごみ"
  },
  {
    "id": "sb_132",
    "name": "新聞",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_133",
    "name": "スプレー缶",
    "officialCategory": "資源",
    "notes": "使い切り、びん・缶とは別袋。残量ありは表示して別袋"
  },
  {
    "id": "sb_134",
    "name": "卵パック（プラスチック製）",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_135",
    "name": "単行本",
    "officialCategory": "資源",
    "notes": "雑誌と一緒に束ねる"
  },
  {
    "id": "sb_136",
    "name": "ダンボール",
    "officialCategory": "資源",
    "notes": "ダンボールのみで束ねる"
  },
  {
    "id": "sb_137",
    "name": "ちらし（新聞折込）",
    "officialCategory": "資源",
    "notes": "新聞と一緒に束ねる"
  },
  {
    "id": "sb_138",
    "name": "DVD",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_139",
    "name": "電話帳",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_140",
    "name": "納豆の容器",
    "officialCategory": "資源",
    "notes": "汚れが落ちなければ可燃ごみ"
  },
  {
    "id": "sb_141",
    "name": "ノート",
    "officialCategory": "資源",
    "notes": "雑誌と一緒に束ねる"
  },
  {
    "id": "sb_142",
    "name": "海苔の缶",
    "officialCategory": "資源",
    "notes": "びん・缶は別袋"
  },
  {
    "id": "sb_143",
    "name": "発泡スチロール",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_144",
    "name": "パンフレット",
    "officialCategory": "資源",
    "notes": "雑誌と一緒に束ねる"
  },
  {
    "id": "sb_145",
    "name": "ビデオテープ",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_146",
    "name": "ビニール袋",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_147",
    "name": "びん（酒類）",
    "officialCategory": "資源",
    "notes": "びんと缶は別袋"
  },
  {
    "id": "sb_148",
    "name": "びん（飲食料用）",
    "officialCategory": "資源",
    "notes": "びんと缶は別袋"
  },
  {
    "id": "sb_149",
    "name": "封筒（紙製）",
    "officialCategory": "資源",
    "notes": "雑誌と一緒に束ねる"
  },
  {
    "id": "sb_150",
    "name": "封筒（窓付き）",
    "officialCategory": "資源",
    "notes": "窓のプラスチック部分を切り取る"
  },
  {
    "id": "sb_151",
    "name": "プラスチック類",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_152",
    "name": "フロッピーディスク",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_153",
    "name": "ペットボトル",
    "officialCategory": "資源",
    "notes": "中をすすいでつぶす"
  },
  {
    "id": "sb_154",
    "name": "ペットボトルのキャップ・ラベル",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_155",
    "name": "包装紙",
    "officialCategory": "資源",
    "notes": "雑誌と一緒に束ねる"
  },
  {
    "id": "sb_156",
    "name": "ボール紙",
    "officialCategory": "資源",
    "notes": "雑誌と一緒に束ねる。ロウ引きは可燃ごみ"
  },
  {
    "id": "sb_157",
    "name": "ボールペン（プラスチック製）",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_158",
    "name": "ポリ袋",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_159",
    "name": "本",
    "officialCategory": "資源",
    "notes": "雑誌と一緒に束ねる"
  },
  {
    "id": "sb_160",
    "name": "マヨネーズの容器",
    "officialCategory": "資源",
    "notes": "汚れが落ちなければ可燃ごみ"
  },
  {
    "id": "sb_161",
    "name": "メモ用紙",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_162",
    "name": "ラップ類",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_163",
    "name": "レーザーディスク",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_164",
    "name": "レコード",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_165",
    "name": "レジ袋",
    "officialCategory": "資源",
    "notes": ""
  },
  {
    "id": "sb_166",
    "name": "レトルト食品のパック",
    "officialCategory": "資源",
    "notes": "汚れが落ちなければ可燃ごみ"
  },
  {
    "id": "sb_167",
    "name": "衣装ケース",
    "officialCategory": "粗大ごみ",
    "notes": ""
  },
  {
    "id": "sb_168",
    "name": "カーペット",
    "officialCategory": "粗大ごみ",
    "notes": ""
  },
  {
    "id": "sb_169",
    "name": "家具",
    "officialCategory": "粗大ごみ",
    "notes": ""
  },
  {
    "id": "sb_170",
    "name": "空気清浄機",
    "officialCategory": "粗大ごみ",
    "notes": ""
  },
  {
    "id": "sb_171",
    "name": "ゴルフクラブ・ゴルフバッグ",
    "officialCategory": "粗大ごみ",
    "notes": ""
  },
  {
    "id": "sb_172",
    "name": "座布団",
    "officialCategory": "粗大ごみ",
    "notes": ""
  },
  {
    "id": "sb_173",
    "name": "自転車",
    "officialCategory": "粗大ごみ",
    "notes": ""
  },
  {
    "id": "sb_174",
    "name": "スーツケース",
    "officialCategory": "粗大ごみ",
    "notes": ""
  },
  {
    "id": "sb_175",
    "name": "スキー板・ストック",
    "officialCategory": "粗大ごみ",
    "notes": ""
  },
  {
    "id": "sb_176",
    "name": "掃除機",
    "officialCategory": "粗大ごみ",
    "notes": ""
  },
  {
    "id": "sb_177",
    "name": "電気毛布",
    "officialCategory": "粗大ごみ",
    "notes": ""
  },
  {
    "id": "sb_178",
    "name": "ビデオデッキ",
    "officialCategory": "粗大ごみ",
    "notes": ""
  },
  {
    "id": "sb_179",
    "name": "布団",
    "officialCategory": "粗大ごみ",
    "notes": ""
  },
  {
    "id": "sb_180",
    "name": "毛布",
    "officialCategory": "粗大ごみ",
    "notes": ""
  },
  {
    "id": "sb_181",
    "name": "物干し竿",
    "officialCategory": "粗大ごみ",
    "notes": ""
  },
  {
    "id": "sb_182",
    "name": "アイロン",
    "officialCategory": "不燃ごみ",
    "notes": "30センチメートル角以上のものは粗大ごみへ"
  },
  {
    "id": "sb_183",
    "name": "油の容器（金属・ガラス製）",
    "officialCategory": "不燃ごみ",
    "notes": "汚れたびん・カン・ペットボトルは資源になりません"
  },
  {
    "id": "sb_184",
    "name": "アルミホイル・アルミ箔",
    "officialCategory": "不燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_185",
    "name": "一斗缶",
    "officialCategory": "不燃ごみ",
    "notes": "中身のないもの。きれいな食品用は資源"
  },
  {
    "id": "sb_186",
    "name": "植木鉢（陶磁器製）",
    "officialCategory": "不燃ごみ",
    "notes": "植物・土・砂利を除く。30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_187",
    "name": "LED蛍光管",
    "officialCategory": "不燃ごみ",
    "notes": "ケースに入れる。水銀を含む蛍光管は資源"
  },
  {
    "id": "sb_188",
    "name": "延長コード",
    "officialCategory": "不燃ごみ",
    "notes": "長いものは束ねるか裁断"
  },
  {
    "id": "sb_189",
    "name": "カイロ（金属製）",
    "officialCategory": "不燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_190",
    "name": "カイロ（使い捨て）",
    "officialCategory": "不燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_191",
    "name": "鏡",
    "officialCategory": "不燃ごみ",
    "notes": "30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_192",
    "name": "傘",
    "officialCategory": "不燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_193",
    "name": "カミソリ刃",
    "officialCategory": "不燃ごみ",
    "notes": "新聞紙などに包み「キケン」と表示"
  },
  {
    "id": "sb_194",
    "name": "ガラス製品",
    "officialCategory": "不燃ごみ",
    "notes": "新聞紙などに包み「キケン」と表示"
  },
  {
    "id": "sb_195",
    "name": "ガラスびん（割れたびんなど）",
    "officialCategory": "不燃ごみ",
    "notes": "新聞紙などに包み「キケン」と表示"
  },
  {
    "id": "sb_196",
    "name": "乾電池（アルカリ・マンガン）",
    "officialCategory": "不燃ごみ",
    "notes": "充電式・ボタン電池は販売店回収"
  },
  {
    "id": "sb_197",
    "name": "薬のビン",
    "officialCategory": "不燃ごみ",
    "notes": "資源になりません"
  },
  {
    "id": "sb_198",
    "name": "化粧品のびん",
    "officialCategory": "不燃ごみ",
    "notes": "資源になりません"
  },
  {
    "id": "sb_199",
    "name": "シャープペンシル（金属製）",
    "officialCategory": "不燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_200",
    "name": "食器（陶磁器製・ガラス製）",
    "officialCategory": "不燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_201",
    "name": "体温計（プラ製で水銀未使用のもの）",
    "officialCategory": "不燃ごみ",
    "notes": "電池を取り出して販売店回収へ"
  },
  {
    "id": "sb_202",
    "name": "電球",
    "officialCategory": "不燃ごみ",
    "notes": "包装ケース等に入れる。割れていない電球型蛍光灯は資源"
  },
  {
    "id": "sb_203",
    "name": "電池（マンガン・アルカリ）",
    "officialCategory": "不燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_204",
    "name": "電池（コイン電池）",
    "officialCategory": "不燃ごみ",
    "notes": "CR・BR型。ボタン電池は販売店回収"
  },
  {
    "id": "sb_205",
    "name": "電話機",
    "officialCategory": "不燃ごみ",
    "notes": "30cm角以上は粗大ごみ。小型家電回収対象サイズあり"
  },
  {
    "id": "sb_206",
    "name": "トースター",
    "officialCategory": "不燃ごみ",
    "notes": "30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_207",
    "name": "塗料缶",
    "officialCategory": "不燃ごみ",
    "notes": "中身なし、または固まったもののみ"
  },
  {
    "id": "sb_208",
    "name": "ナイフ類",
    "officialCategory": "不燃ごみ",
    "notes": "新聞紙などに包み「キケン」と表示"
  },
  {
    "id": "sb_209",
    "name": "鍋",
    "officialCategory": "不燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_210",
    "name": "灰皿",
    "officialCategory": "不燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_211",
    "name": "刃物",
    "officialCategory": "不燃ごみ",
    "notes": "新聞紙などに包み「キケン」と表示"
  },
  {
    "id": "sb_212",
    "name": "針",
    "officialCategory": "不燃ごみ",
    "notes": "新聞紙などに包み「キケン」と表示"
  },
  {
    "id": "sb_213",
    "name": "ハンガー（金属製）",
    "officialCategory": "不燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_214",
    "name": "びん（食器・コップなど）",
    "officialCategory": "不燃ごみ",
    "notes": "化粧びん・油びん・グラス・コップ類は資源にならない"
  },
  {
    "id": "sb_215",
    "name": "びん（割れたびん）",
    "officialCategory": "不燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_216",
    "name": "フライパン",
    "officialCategory": "不燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_217",
    "name": "包丁",
    "officialCategory": "不燃ごみ",
    "notes": "ケース・新聞紙などに包み「キケン」と表示"
  },
  {
    "id": "sb_218",
    "name": "ボールペン（金属製）",
    "officialCategory": "不燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_219",
    "name": "ポット",
    "officialCategory": "不燃ごみ",
    "notes": "30cm角以上は粗大ごみ"
  },
  {
    "id": "sb_220",
    "name": "やかん",
    "officialCategory": "不燃ごみ",
    "notes": ""
  },
  {
    "id": "sb_221",
    "name": "ライター",
    "officialCategory": "不燃ごみ",
    "notes": "使い切り、別袋に入れ「キケン」と表示"
  }
];

// Synced from the optional `hint` column in data/shibuya_gomi_bunbetsu.csv via `npm run data:sync`.
export const SHIBUYA_ITEM_HINTS: Record<string, string> = {};

export function getShibuyaItemHint(itemName: string, tip?: string): string {
  const direct = SHIBUYA_ITEM_HINTS[itemName];
  if (direct && direct.trim()) return direct.trim();
  const match = /公式表記「([^」]+)」/.exec(tip ?? '');
  if (match) {
    const ref = SHIBUYA_ITEM_HINTS[match[1]];
    if (ref && ref.trim()) return ref.trim();
  }
  return '';
}

