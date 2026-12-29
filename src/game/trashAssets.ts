import type { TrashKind } from './types';

/**
 * 既存の汎用19種 + 違和感の大きい品目向けに追加した20種 = 計39種の3DモデルID。
 * 将来1品目ずつ専用見た目へ差し替える場合は、shibuyaData.ts を直接いじらず
 * 下の TRASH_ASSET_OVERRIDES に 1行追加するだけで反映されます。
 */
export type TrashModelId =
  // --- Base generic 19 shapes ---
  | 'paper'
  | 'bento'
  | 'newspaper'
  | 'papercup'
  | 'foodbag'
  | 'pet'
  | 'can'
  | 'glass'
  | 'milk'
  | 'book'
  | 'spray'
  | 'tray'
  | 'bag'
  | 'disc'
  | 'clothes'
  | 'utensil'
  | 'shoe'
  | 'tube'
  | 'cardboard'
  // --- High-impact dedicated shapes ---
  | 'appliance'
  | 'tv'
  | 'bicycle'
  | 'battery'
  | 'extinguisher'
  | 'cushion'
  | 'plush'
  | 'flowerpot'
  | 'tire'
  | 'umbrella'
  | 'pan'
  | 'knife'
  | 'phone'
  | 'bulb'
  | 'fuel'
  | 'tape'
  | 'piano'
  | 'suitcase'
  | 'mirror'
  | 'iron'
  // --- Dedicated burnable (可燃ごみ) shapes ---
  | 'oil_bottle'
  | 'pencil'
  | 'leaves'
  | 'diaper'
  | 'ic_card'
  | 'seashell'
  | 'cup_noodle'
  | 'paper_plate'
  | 'gum_tape'
  | 'leather'
  | 'desiccant'
  | 'twigs'
  | 'bandage'
  | 'foil_paper'
  | 'blister_pack'
  | 'sock'
  | 'cork'
  | 'photo'
  | 'film_strip'
  | 'ski_boot'
  | 'straw'
  | 'rag'
  | 'postcard'
  | 'skewer'
  | 'deodorizer'
  | 'eggshell'
  | 'tissue'
  | 'playing_cards'
  | 'rain_boot'
  | 'clay'
  | 'firework'
  | 'toothbrush'
  | 'hanger'
  | 'wrap_film'
  | 'ice_pack'
  | 'rubber_band'
  | 'chopsticks'
  | 'pillow'
  // --- Dedicated recyclable (資源) shapes ---
  | 'paper_box'
  | 'foam_block'
  | 'minidisc'
  | 'oa_paper'
  | 'tea_tin'
  | 'gas_cartridge'
  | 'food_can'
  | 'bottle_cap'
  | 'pen'
  | 'dehumidifier'
  | 'plastic_dish'
  | 'egg_carton'
  | 'flyer'
  | 'natto_pack'
  | 'notebook'
  | 'styrofoam'
  | 'envelope'
  | 'floppy'
  | 'wrapping_paper'
  | 'mayo_bottle'
  | 'memo_pad'
  | 'vinyl'
  | 'plastic_bag'
  | 'retort_pouch'
  | 'sake_bottle'
  | 'phonebook'
  // --- Dedicated non-burnable (不燃ごみ) shapes ---
  | 'ac_adapter'
  | 'led_tube'
  | 'aluminum_foil'
  | 'car_navi'
  | 'metal_kairo'
  | 'broken_glass'
  | 'metal_pen'
  | 'music_player'
  | 'game_handheld'
  | 'flip_phone'
  | 'camera'
  | 'electronic_dict'
  | 'calculator'
  | 'camcorder'
  | 'metal_oil_can'
  | 'itto_can'
  | 'power_strip'
  | 'disposable_kairo'
  | 'razor'
  | 'glass_vase'
  | 'medicine_bottle'
  | 'cosmetic_bottle'
  | 'ceramic_dish'
  | 'thermometer'
  | 'coin_battery'
  | 'landline_phone'
  | 'toaster'
  | 'paint_can'
  | 'pot'
  | 'ashtray'
  | 'sewing_needle'
  | 'wire_hanger'
  | 'glass_cup'
  | 'kettle_pot'
  | 'kettle'
  | 'lighter'
  // --- Material-separated & Other (その他) shapes ---
  | 'plastic_flowerpot'
  | 'mercury_thermometer'
  | 'film_roll'
  | 'rechargeable_battery'
  | 'ebike_battery'
  | 'power_bank'
  | 'button_battery'
  | 'car_battery'
  | 'chemical_bottle'
  | 'zabuton'
  | 'futon'
  | 'blanket'
  | 'carpet'
  | 'electric_blanket'
  | 'car'
  | 'sand_pile'
  | 'soil_pile'
  | 'concrete_block'
  | 'pet_waste'
  | 'bp_monitor'
  | 'golf_bag'
  | 'ski_set'
  | 'laundry_pole'
  // --- Dedicated Bulky Waste (粗大ごみ) & Safe shapes ---
  | 'storage_case'
  | 'furniture_chest'
  | 'air_purifier'
  | 'vacuum'
  | 'vcr_deck'
  | 'safe_box'
  // --- Accuracy fixes for encyclopedia / 3D model mismatches ---
  | 'air_conditioner'
  | 'fridge'
  | 'portable_power'
  | 'laptop'
  | 'motorbike'
  | 'propane_tank'
  | 'vhs_tape'
  | 'misc_paper'
  | 'sake_carton'
  | 'stockings'
  | 'laserdisc'
  | 'paint_bucket'
  // --- Remaining fuel / household / sanitary / container splits ---
  | 'engine_oil'
  | 'gasoline_can'
  | 'thinner_can'
  | 'oil_drum'
  | 'sanitary_pad'
  | 'rubber_goods'
  | 'clothes_dryer'
  | 'pet_cap_label'
  | 'empty_oil_bottle';

export interface TrashAssetOverride {
  /** 3DプロシージャルモデルIDの上書き */
  modelId?: TrashModelId;
  /** 将来2Dイラスト/スプライトへ切り替える場合の画像URL（public/ 配下など） */
  spriteUrl?: string;
  /** 管理用メモ（ゲームUIには表示されません） */
  note?: string;
}

export interface ResolvedTrashAsset {
  modelId: string;
  spriteUrl: string | null;
  isOverridden: boolean;
}

/**
 * 品目ID（shibuyaData.ts の id）ごとの見た目上書きマップ。
 * 毎日コツコツ増やす場合は、ここに `sb_xxx_yy: { modelId: '...' }` または
 * `{ spriteUrl: '/assets/trash/xxx.png' }` を追加するだけでOKです。
 */
export const TRASH_ASSET_OVERRIDES: Partial<Record<string, TrashAssetOverride>> = {
  // --- 自転車・バイク（オートバイ・バイクを自転車から分離）---
  sb_other_2: { modelId: 'bicycle', note: '自転車（まだ乗れるもの）' },
  sb_other_8: { modelId: 'motorbike', note: 'オートバイ' },
  sb_other_23: { modelId: 'motorbike', note: 'バイク' },
  sb_other_43: { modelId: 'bicycle', note: '自転車' },

  // --- 家電・大型機器（洗濯機・衣類乾燥機・エアコン・冷蔵庫・ポータブル電源を個別化）---
  sb_other_5: { modelId: 'clothes_dryer', note: '衣類乾燥機' },
  sb_other_6: { modelId: 'air_conditioner', note: 'エアコン' },
  sb_other_16: { modelId: 'appliance', note: '洗濯機' },
  sb_other_32: { modelId: 'fridge', note: '冷蔵庫' },
  sb_other_34: { modelId: 'portable_power', note: 'ポータブル電源' },
  sb_other_40: { modelId: 'air_purifier', note: '空気清浄機' },
  sb_other_46: { modelId: 'vacuum', note: '掃除機' },
  sb_other_48: { modelId: 'vcr_deck', note: 'ビデオデッキ' },
  sb_nonburn_35: { modelId: 'toaster', note: 'トースター' },

  // --- テレビ・パソコン・モニター類（パソコンをテレビから分離）---
  sb_other_19: { modelId: 'tv', note: 'テレビ' },
  sb_other_24: { modelId: 'laptop', note: 'パソコン' },
  sb_nonburn_2: { modelId: 'car_navi', note: 'カーナビ（ポータブル型）' },

  // --- 電池・バッテリー類（用途・形状別に完全分離）---
  sb_other_1: { modelId: 'rechargeable_battery', note: '小型充電式電池' },
  sb_other_3: { modelId: 'ebike_battery', note: '電動自転車のバッテリー' },
  sb_other_4: { modelId: 'power_bank', note: 'モバイルバッテリー' },
  sb_other_20: { modelId: 'rechargeable_battery', note: '電池（充電式・ボタン電池）' },
  sb_other_30: { modelId: 'button_battery', note: 'ボタン電池' },
  sb_other_33: { modelId: 'car_battery', note: '自動車やバイクのバッテリー' },
  sb_nonburn_25: { modelId: 'battery', note: '乾電池（アルカリ・マンガン）' },
  sb_nonburn_32: { modelId: 'battery', note: '電池（マンガン・アルカリ）' },
  sb_nonburn_33: { modelId: 'coin_battery', note: '電池（コイン電池）' },

  // --- 消火器・ガスボンベ（プロパンガスボンベを消火器から分離）---
  sb_other_12: { modelId: 'extinguisher', note: '消火器' },
  sb_other_27: { modelId: 'propane_tank', note: 'プロパンガスボンベ' },

  // --- クッション・寝具（区分・種別ごとに完全分離）---
  sb_burn_23: { modelId: 'cushion', note: 'クッション' },
  sb_burn_49: { modelId: 'cushion', note: 'ビーズ（クッション）' },
  sb_burn_55: { modelId: 'pillow', note: '枕' },
  sb_other_42: { modelId: 'zabuton', note: '座布団' },
  sb_other_49: { modelId: 'futon', note: '布団' },
  sb_other_50: { modelId: 'blanket', note: '毛布' },

  // --- ぬいぐるみ（旧: clothes）---
  sb_burn_42: { modelId: 'plush', note: 'ぬいぐるみ' },

  // --- 植木鉢（プラ製＝資源 / 陶磁器製＝不燃で質感・形を完全分離）---
  sb_res_4: { modelId: 'plastic_flowerpot', note: '植木鉢（プラスチック製）' },
  sb_nonburn_15: { modelId: 'flowerpot', note: '植木鉢（陶磁器製）' },

  // --- タイヤ（旧: disc）---
  sb_other_17: { modelId: 'tire', note: 'タイヤ' },

  // --- 傘（旧: utensil）---
  sb_nonburn_21: { modelId: 'umbrella', note: '傘' },

  // --- 調理器具：鍋・フライパン・やかん・ポット（旧: can）---
  sb_nonburn_38: { modelId: 'pot', note: '鍋' },
  sb_nonburn_45: { modelId: 'pan', note: 'フライパン' },
  sb_nonburn_48: { modelId: 'kettle_pot', note: 'ポット' },
  sb_nonburn_49: { modelId: 'kettle', note: 'やかん' },

  // --- 刃物・包丁・ナイフ（旧: utensil / can）---
  sb_nonburn_22: { modelId: 'razor', note: 'カミソリ刃' },
  sb_nonburn_37: { modelId: 'knife', note: 'ナイフ類' },
  sb_nonburn_40: { modelId: 'knife', note: '刃物' },
  sb_nonburn_46: { modelId: 'knife', note: '包丁' },

  // --- スマホ・小型デジタル家電（旧: can / bento）---
  sb_nonburn_3: { modelId: 'music_player', note: '携帯音楽プレーヤー' },
  sb_nonburn_4: { modelId: 'game_handheld', note: '携帯ゲーム機器' },
  sb_nonburn_5: { modelId: 'flip_phone', note: '携帯電話' },
  sb_nonburn_6: { modelId: 'phone', note: 'スマートフォン' },
  sb_nonburn_7: { modelId: 'camera', note: 'デジタルカメラ' },
  sb_nonburn_8: { modelId: 'electronic_dict', note: '電子辞書' },
  sb_nonburn_9: { modelId: 'calculator', note: '電卓（卓上計算機）' },
  sb_nonburn_10: { modelId: 'camcorder', note: 'ビデオカメラ（ポータブル型）' },

  // --- 電球・LED蛍光管（旧: bento）---
  sb_nonburn_16: { modelId: 'led_tube', note: 'LED蛍光管' },
  sb_nonburn_31: { modelId: 'bulb', note: '電球' },

  // --- オイル・燃料・塗料（種別ごとの容器形状に分離）---
  sb_other_7: { modelId: 'engine_oil', note: 'エンジンオイル' },
  sb_other_9: { modelId: 'gasoline_can', note: 'ガソリン' },
  sb_other_13: { modelId: 'thinner_can', note: 'シンナー' },
  sb_other_15: { modelId: 'oil_drum', note: '石油' },
  sb_other_21: { modelId: 'fuel', note: '灯油' },
  sb_other_22: { modelId: 'paint_bucket', note: '塗料' },
  sb_other_29: { modelId: 'thinner_can', note: 'ベンジン' },
  sb_nonburn_14: { modelId: 'itto_can', note: '一斗缶' },
  sb_nonburn_36: { modelId: 'paint_can', note: '塗料缶' },

  // --- カセット・ビデオテープ（専用形状に分離）---
  sb_res_9: { modelId: 'tape', note: 'カセットテープ' },
  sb_res_38: { modelId: 'vhs_tape', note: 'ビデオテープ' },

  // --- ピアノ（旧: cardboard）---
  sb_other_25: { modelId: 'piano', note: 'ピアノ' },

  // --- スーツケース・衣装ケース・家具・金庫（個別に完全分離）---
  sb_other_10: { modelId: 'safe_box', note: '金庫（耐火金庫）' },
  sb_other_37: { modelId: 'storage_case', note: '衣装ケース' },
  sb_other_39: { modelId: 'furniture_chest', note: '家具' },
  sb_other_44: { modelId: 'suitcase', note: 'スーツケース' },

  // --- 鏡・灰皿（旧: tray）---
  sb_nonburn_20: { modelId: 'mirror', note: '鏡' },
  sb_nonburn_39: { modelId: 'ashtray', note: '灰皿' },

  // --- アイロン・電話機（旧: bento）---
  sb_nonburn_11: { modelId: 'iron', note: 'アイロン' },
  sb_nonburn_34: { modelId: 'landline_phone', note: '電話機' },

  // --- 可燃ごみ 専用アセット ---
  sb_burn_1: { modelId: 'empty_oil_bottle', note: '油の容器（プラスチック製）' },
  sb_burn_2: { modelId: 'pencil', note: '鉛筆' },
  sb_burn_3: { modelId: 'leaves', note: '落ち葉' },
  sb_burn_4: { modelId: 'diaper', note: 'おむつ' },
  sb_burn_5: { modelId: 'ic_card', note: 'カード（紙製）' },
  sb_burn_7: { modelId: 'seashell', note: '貝殻' },
  sb_burn_8: { modelId: 'cup_noodle', note: 'カップめん容器（紙製・汚れあり）' },
  sb_burn_9: { modelId: 'diaper', note: '紙おむつ' },
  sb_burn_11: { modelId: 'paper_plate', note: '紙皿' },
  sb_burn_13: { modelId: 'gum_tape', note: 'ガムテープ' },
  sb_burn_14: { modelId: 'leather', note: '革製品' },
  sb_burn_15: { modelId: 'desiccant', note: '乾燥剤' },
  sb_burn_17: { modelId: 'twigs', note: '木の枝、木くず' },
  sb_burn_18: { modelId: 'bandage', note: '救急ばんそうこう' },
  sb_burn_19: { modelId: 'foil_paper', note: '金色・銀色の紙' },
  sb_burn_20: { modelId: 'blister_pack', note: '薬のシート' },
  sb_burn_22: { modelId: 'sock', note: '靴下' },
  sb_burn_24: { modelId: 'rubber_goods', note: 'ゴム製品' },
  sb_burn_25: { modelId: 'cork', note: 'コルク栓' },
  sb_burn_26: { modelId: 'sake_carton', note: '酒パック' },
  sb_burn_27: { modelId: 'photo', note: '写真' },
  sb_burn_28: { modelId: 'film_strip', note: '写真フィルム（ネガ）' },
  sb_burn_29: { modelId: 'ski_boot', note: 'スキー靴' },
  sb_burn_30: { modelId: 'stockings', note: 'ストッキング' },
  sb_burn_31: { modelId: 'straw', note: 'ストロー' },
  sb_burn_32: { modelId: 'sanitary_pad', note: '生理用品' },
  sb_burn_33: { modelId: 'rag', note: 'ぞうきん' },
  sb_burn_34: { modelId: 'postcard', note: 'ダイレクトメール' },
  sb_burn_35: { modelId: 'skewer', note: '竹串' },
  sb_burn_36: { modelId: 'deodorizer', note: '脱臭剤' },
  sb_burn_37: { modelId: 'eggshell', note: '卵の殻' },
  sb_burn_38: { modelId: 'tissue', note: 'ティッシュペーパー' },
  sb_burn_39: { modelId: 'playing_cards', note: 'トランプ（紙・プラスチック製）' },
  sb_burn_40: { modelId: 'rain_boot', note: '長靴' },
  sb_burn_43: { modelId: 'clay', note: '粘土' },
  sb_burn_45: { modelId: 'postcard', note: 'はがき' },
  sb_burn_46: { modelId: 'firework', note: '花火（使用済み）' },
  sb_burn_47: { modelId: 'toothbrush', note: '歯ブラシ' },
  sb_burn_48: { modelId: 'hanger', note: 'ハンガー（木製・プラスチック製）' },
  sb_burn_51: { modelId: 'film_roll', note: 'フィルム' },
  sb_burn_52: { modelId: 'ic_card', note: 'プリペイドカード' },
  sb_burn_54: { modelId: 'ice_pack', note: '保冷剤' },
  sb_burn_56: { modelId: 'rubber_band', note: '輪ゴム' },
  sb_burn_57: { modelId: 'chopsticks', note: '割り箸' },
  sb_burn_58: { modelId: 'oil_bottle', note: '油（食用）' },

  // --- 資源 専用アセット ---
  sb_res_2: { modelId: 'paper_box', note: '空き箱（紙製）' },
  sb_res_5: { modelId: 'foam_block', note: 'ウレタン' },
  sb_res_6: { modelId: 'minidisc', note: 'MD' },
  sb_res_7: { modelId: 'oa_paper', note: 'OA用紙' },
  sb_res_8: { modelId: 'tea_tin', note: 'お菓子・お茶の缶' },
  sb_res_10: { modelId: 'gas_cartridge', note: 'カセットボンベ' },
  sb_res_11: { modelId: 'flyer', note: 'カタログ類' },
  sb_res_14: { modelId: 'food_can', note: '缶詰（中身のないきれいなもの）' },
  sb_res_15: { modelId: 'bottle_cap', note: 'キャップ（プラスチック製）' },
  sb_res_21: { modelId: 'pen', note: 'シャープペンシル（プラスチック製）' },
  sb_res_22: { modelId: 'dehumidifier', note: '除湿剤' },
  sb_res_24: { modelId: 'plastic_dish', note: '食器（プラスチック製）' },
  sb_res_27: { modelId: 'egg_carton', note: '卵パック（プラスチック製）' },
  sb_res_30: { modelId: 'flyer', note: 'ちらし（新聞折込）' },
  sb_res_32: { modelId: 'phonebook', note: '電話帳' },
  sb_res_33: { modelId: 'natto_pack', note: '納豆の容器' },
  sb_res_34: { modelId: 'notebook', note: 'ノート' },
  sb_res_35: { modelId: 'tea_tin', note: '海苔の缶' },
  sb_res_36: { modelId: 'styrofoam', note: '発泡スチロール' },
  sb_res_37: { modelId: 'flyer', note: 'パンフレット' },
  sb_res_39: { modelId: 'plastic_bag', note: 'ビニール袋' },
  sb_res_40: { modelId: 'sake_bottle', note: 'びん（酒類）' },
  sb_res_42: { modelId: 'envelope', note: '封筒（紙製）' },
  sb_res_43: { modelId: 'envelope', note: '封筒（窓付き）' },
  sb_res_45: { modelId: 'floppy', note: 'フロッピーディスク' },
  sb_res_47: { modelId: 'pet_cap_label', note: 'ペットボトルのキャップ・ラベル' },
  sb_res_48: { modelId: 'wrapping_paper', note: '包装紙' },
  sb_res_50: { modelId: 'pen', note: 'ボールペン（プラスチック製）' },
  sb_res_51: { modelId: 'plastic_bag', note: 'ポリ袋' },
  sb_res_53: { modelId: 'mayo_bottle', note: 'マヨネーズの容器' },
  sb_res_54: { modelId: 'memo_pad', note: 'メモ用紙' },
  sb_res_55: { modelId: 'wrap_film', note: 'ラップ類' },
  sb_res_18: { modelId: 'misc_paper', note: '雑紙類（包装紙・紙袋・コピー用紙）' },
  sb_res_56: { modelId: 'laserdisc', note: 'レーザーディスク' },
  sb_res_57: { modelId: 'vinyl', note: 'レコード' },
  sb_res_58: { modelId: 'plastic_bag', note: 'レジ袋' },
  sb_res_59: { modelId: 'retort_pouch', note: 'レトルト食品のパック' },

  // --- 不燃ごみ 専用アセット（全50品目網羅）---
  sb_nonburn_1: { modelId: 'ac_adapter', note: 'ACアダプター' },
  sb_nonburn_12: { modelId: 'metal_oil_can', note: '油の容器（金属・ガラス製）' },
  sb_nonburn_13: { modelId: 'aluminum_foil', note: 'アルミホイル・アルミ箔' },
  sb_nonburn_17: { modelId: 'power_strip', note: '延長コード' },
  sb_nonburn_18: { modelId: 'metal_kairo', note: 'カイロ（金属製）' },
  sb_nonburn_19: { modelId: 'disposable_kairo', note: 'カイロ（使い捨て）' },
  sb_nonburn_23: { modelId: 'glass_vase', note: 'ガラス製品' },
  sb_nonburn_24: { modelId: 'broken_glass', note: 'ガラスびん（割れたびんなど）' },
  sb_nonburn_26: { modelId: 'medicine_bottle', note: '薬のビン' },
  sb_nonburn_27: { modelId: 'cosmetic_bottle', note: '化粧品のびん' },
  sb_nonburn_28: { modelId: 'metal_pen', note: 'シャープペンシル（金属製）' },
  sb_nonburn_29: { modelId: 'ceramic_dish', note: '食器（陶磁器製・ガラス製）' },
  sb_nonburn_30: { modelId: 'thermometer', note: '体温計（プラ製で水銀未使用のもの）' },
  sb_nonburn_41: { modelId: 'sewing_needle', note: '針' },
  sb_nonburn_42: { modelId: 'wire_hanger', note: 'ハンガー（金属製）' },
  sb_nonburn_43: { modelId: 'glass_cup', note: 'びん（食器・コップなど）' },
  sb_nonburn_44: { modelId: 'broken_glass', note: 'びん（割れたびん）' },
  sb_nonburn_47: { modelId: 'metal_pen', note: 'ボールペン（金属製）' },
  sb_nonburn_50: { modelId: 'lighter', note: 'ライター' },

  // --- その他 専用アセット（全区分でのモデル衝突を完全解消）---
  sb_other_11: { modelId: 'car', note: '自動車' },
  sb_other_14: { modelId: 'sand_pile', note: '砂' },
  sb_other_18: { modelId: 'soil_pile', note: '土' },
  sb_other_26: { modelId: 'concrete_block', note: 'ブロック' },
  sb_other_28: { modelId: 'pet_waste', note: 'ペットのふん' },
  sb_other_31: { modelId: 'chemical_bottle', note: '薬品（工業用）' },
  sb_other_35: { modelId: 'bp_monitor', note: '血圧計（水銀使用のもの）' },
  sb_other_36: { modelId: 'mercury_thermometer', note: '体温計（水銀使用のもの）' },
  sb_other_38: { modelId: 'carpet', note: 'カーペット' },
  sb_other_41: { modelId: 'golf_bag', note: 'ゴルフクラブ・ゴルフバッグ' },
  sb_other_45: { modelId: 'ski_set', note: 'スキー板・ストック' },
  sb_other_47: { modelId: 'electric_blanket', note: '電気毛布' },
  sb_other_51: { modelId: 'laundry_pole', note: '物干し竿' },
};

/**
 * 品目の最終的な描画アセット（3DモデルID / 将来の2DスプライトURL）を解決する。
 */
export function resolveTrashAsset(kind: Pick<TrashKind, 'id' | 'modelId'>): ResolvedTrashAsset {
  const override = TRASH_ASSET_OVERRIDES[kind.id];
  return {
    modelId: override?.modelId ?? kind.modelId,
    spriteUrl: override?.spriteUrl ?? null,
    isOverridden: Boolean(override),
  };
}

/**
 * 管理・進捗確認用: 差し替え済み件数と未差し替え件数を集計する。
 */
export function getTrashAssetStats(kinds: ReadonlyArray<Pick<TrashKind, 'id' | 'modelId'>>): {
  total: number;
  overridden: number;
  withSprite: number;
  fallback: number;
} {
  let overridden = 0;
  let withSprite = 0;
  for (const k of kinds) {
    const ov = TRASH_ASSET_OVERRIDES[k.id];
    if (ov) {
      overridden++;
      if (ov.spriteUrl) withSprite++;
    }
  }
  return {
    total: kinds.length,
    overridden,
    withSprite,
    fallback: kinds.length - overridden,
  };
}
