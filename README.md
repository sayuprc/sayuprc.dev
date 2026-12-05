# sayuprc.dev

sayuprc の個人サイトのエンジン。記事を受け取り、Astro で静的なサイトとして `dist/` に出力する。

| 入力          | 説明                                           |
| ------------- | ---------------------------------------------- |
| `SITE_URL`    | サイトの URL。Astro の `site` に渡す           |
| `CONTENT_DIR` | 記事 (Markdown) の配置場所                     |
| `PREVIEW`     | `1` にすると、下書きと予約公開の記事も出力する |

## 記事の置き方

記事は、直下に `.md` を 1 つだけ置いたディレクトリにする。URL はそのディレクトリのパスになる。

```text
CONTENT_DIR/
├── hello/
│   └── article.md      # /blog/hello/。.md の名前は自由
└── 2026/               # .md がないディレクトリは整理用
    └── trip/
        ├── article.md  # /blog/2026/trip/
        └── photo.png   # /blog/2026/trip/photo.png。記事からは ![](./photo.png) で参照する
```

- `CONTENT_DIR` の直下に置いた `.md` は記事にしない
- 次の場合はビルドを止める
  - 記事のディレクトリの中に、別の `.md` がある
  - 整理用のディレクトリに、ファイルが直接置いてある
  - パスが `page/` か `tags/` で始まる (一覧のページ送りやタグ別の一覧と URL がぶつかる)

### X のポストの埋め込み

URL だけの行を置くと、ビルド時にポストの本文、投稿者、画像、いいね数などを取得して、カードにする。

```md
https://x.com/<user>/status/<id>
```

- 取得には X の syndication API (非公式) を使う。取得できないとき (削除、非公開、API の変更など) は、ただのリンクのまま出す
- 取得結果とアイコン、画像は `.cache/tweets/` にキャッシュする。消すと次のビルドで取り直す

## 手元で動かす

```sh
mise install
pnpm install
lefthook install   # コミット前に format / lint / style を確かめる
cp .env.example .env   # SITE_URL と CONTENT_DIR を書く
pnpm dev
```

`.env` で `PREVIEW=1` にすると、下書きと予約公開の記事も表示する。

## lint と format

```sh
pnpm format   # Prettier で整形する
pnpm lint     # ESLint (自動で直せるものは直す)
pnpm style    # Stylelint (自動で直せるものは直す)
```

CI では `format:check`、`lint:check`、`style:check`、`check`、`build` を実行する。記事は `sample/posts/` のサンプル記事を使う。
