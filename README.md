# かろ雀 (Cloudflare版)
## 公開(GitHub → Cloudflare、無料)
1. このフォルダの中身をGitHubのリポジトリに上げる(`.dev.vars` は上げない)
2. Cloudflareのダッシュボード > Workers & Pages > Create > リポジトリを接続。Deploy command は `npx wrangler deploy`
3. Workerの Settings > Variables and Secrets に、`.dev.vars.example` の5項目を **Secret** として追加
4. https://discord.com/developers/applications の OAuth2 > Redirects に `https://<公開URL>/callback` を登録

以後は GitHub に push するだけで更新されます。更新中の対局は中断し、賭けコインは戻ります。
## 手元で動かす
`.dev.vars.example` を `.dev.vars` にコピーして記入し、`npm install && npm run dev`。
Redirects には `http://localhost:8787/callback` も登録します。
