# 分別ダンク DX

猫の選手になってゴミを正しく分別し、可燃・資源ゴールへ豪快にダンクする3Dアーケードアクションゲームです。

## ディレクトリ構成

- `src/App.tsx` — アプリ全体の状態管理・HUD・モーダル制御
- `src/components/` — UIコンポーネント（オーバーレイ、図鑑、猫エディター、3Dビューアーなど）
- `src/game/` — 3Dゲームエンジン、物理/ルール、音声、モデル、渋谷区分別データ（`shibuyaData.ts`）
- `src/assets/images/` — アプリ内でバンドルする画像アセット
- `data/shibuya_gomi_bunbetsu.csv` — `shibuyaData.ts` の元データ（ビルド成果物 `dist/` には含まれません）
- `.github/workflows/deploy.yml` — GitHub Pages 自動ビルド・デプロイ用ワークフロー

## 開発・ビルド

```bash
npm install
npm run dev    # 開発サーバー起動 (http://localhost:3000)
npm run lint   # TypeScript 型チェック
npm run build  # 本番ビルド (dist/ に出力)
```

## GitHub Pages 公開手順

1. リポジトリの `main` ブランチへプッシュする
2. GitHub の **Settings → Pages → Source** を **GitHub Actions** に設定する
3. `vite.config.ts` の `base: './'` により、サブパス配下（`/gomi_sorting_3/` など）でも動作します

## 3Dアセットレビューページ

URL末尾に `?view=assets` を付けると（または分別図鑑の「3Dレビュー」ボタンから）、全3Dモデルの一覧・回転確認・共用モデル絞り込み・レビュー印（OK / 要修正 / メモ）・指摘リストのMarkdownコピーができます。
