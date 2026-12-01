# MY PURIKURA ♡ — Heisei Gyaru Photo Booth

平成ギャルのプリクラ機を、ブラウザで再現したWebアプリです。スマホでもPCでも使えます。
A Heisei-era gyaru purikura booth in your browser — works on phones and PCs.

- 4枚連続撮影（カメラは端末内だけで処理。写真はどこにも送信されません）
- 自動ギャルデコ＋らくがき（スタンプ・文字・ペン・フレーム、undo/redo）
- プリント演出 → スマホに保存（共有シート）／PCはPNGダウンロード
- オリジナルBGM・効果音（すべてブラウザ内で合成、外部音源なし → `SOUND_CREDITS.md`）

## Tech
React 19 + TypeScript + Vite。画像処理はすべて `<canvas>`。サーバー不要の静的サイトです。

## ローカルで動かす / Run locally
```bash
npm install
npm run dev          # http://localhost:5173
# ?screen=studio などで各画面に直接ジャンプ（テスト用）
```

## Cloudflare に公開 / Deploy
Cloudflare Workers の Static Assets で配信します（設定は `wrangler.jsonc`）。

**GitHub連携（おすすめ・pushするたびに自動更新）**
1. Cloudflare Dashboard → **Workers & Pages** → **Create application** → **Import a repository**
2. このリポジトリを選ぶ
3. Build command: `npm run build` / Deploy command: `npx wrangler deploy`
4. Deploy → `https://mypurikura.<your-subdomain>.workers.dev` で公開

**手元から1コマンドで**
```bash
npx wrangler login
npm run deploy
```

カメラは HTTPS でしか動きません（workers.dev や独自ドメインは自動で HTTPS）。

## Folders
- `src/engine/` — 描画エンジン（テーマ、レイアウト、スタンプ、文字、肌補正、自動デコ、背景）
- `src/screens.tsx` — スタート / テーマ / 撮影 / 確認 / プリント / 受け取り
- `src/Studio.tsx` — らくがきエディタ
- `src/audio.ts`, `src/SoundPanel.tsx` — BGM・効果音・サウンド設定
- `public/assets/decorations/` — 生成済みスタンプ素材＋`manifest.json`（`npm run assets` で再生成）
- `public/assets/sounds/manifest.json` — ライセンス済み音源に差し替えたいとき用

## License
Code & original assets © Runa Yoshioka. Sound: see `SOUND_CREDITS.md`.
