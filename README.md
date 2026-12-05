# sayuprc.dev

sayuprc の個人サイトのエンジン。記事を受け取り、Astro で静的なサイトとして `dist/` に出力する。

| 入力          | 説明                                           |
| ------------- | ---------------------------------------------- |
| `SITE_URL`    | サイトの URL。RSS などの絶対 URL に使う        |
| `CONTENT_DIR` | 記事 (Markdown) の配置場所                     |
| `PREVIEW`     | `1` にすると、下書きと予約公開の記事も出力する |

## 手元で動かす

```sh
mise install
pnpm install
cp .env.example .env   # SITE_URL と CONTENT_DIR を書く
pnpm dev
```

`.env` で `PREVIEW=1` にすると、下書きと予約公開の記事も表示する。
