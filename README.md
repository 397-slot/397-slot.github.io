# 結城さくな スロット 〜さくふぁみラッシュ〜（Windows PWAパッケージ）

結城さくなの非公式ファン作品です。公式とは関係ありません。無料で遊べるシミュレーションで、換金・景品交換はありません。公式の画像・音声・楽曲ファイルは使用していません（図柄等は描き起こし、音はオリジナル生成）。

AT・特化ゾーン・プレミア演出のMVは、YouTubeの公式埋め込みプレイヤーで表示します。MVの再生にはオンライン接続が必要です（オフライン時はMVなしで遊べます）。動画のダウンロードや音声のみの抽出は行っていません。

## Windowsにインストールする

このパッケージをHTTPSで配信できる場所（GitHub Pages等）に置いてから、そのURLをWindowsのブラウザで開いてインストールします。`index.html` をファイルとして直接開くだけではPWAインストールはできません（Service WorkerはHTTPSまたはlocalhostでのみ動きます）。

### Microsoft Edge
1. 公開URLをEdgeで開く
2. 右上の「…」→「アプリ」→「このサイトをアプリとしてインストール」
3. 名前を確認して「インストール」

### Google Chrome
1. 公開URLをChromeで開く
2. アドレスバー右のインストールアイコン、または「…」→「キャスト、保存、共有」→「ページをアプリとしてインストール」

インストール後はデスクトップ／スタートメニューのアイコンから専用ウィンドウで起動します。ゲーム本体はオフラインでも遊べますが、MV演出だけはオンライン接続が必要です。

## GitHub Pagesへアップロードする

1. GitHubでリポジトリを作成する（例：`sakuna-sumasuro`）
2. このフォルダの中身（`index.html`、`manifest.webmanifest`、`sw.js`、`icon-192.png`、`icon-512.png`、`ogp.png`、`README.md`）をリポジトリのルートにアップロードする
3. リポジトリの Settings → Pages → Branch を `main` / `(root)` にして保存する
4. 数分後、`https://<ユーザー名>.github.io/<リポジトリ名>/` で開けるようになる

## 更新するとき

- ゲームを更新したら `index.html` と `sw.js` と `manifest.webmanifest` を同じコミットで同時に再アップロードする（`sw.js` だけ先に上げると新Service Workerが旧 `index.html` をキャッシュし、更新バナーがループしたり旧版が固定されたりします）（アイコンやmanifestが変わったときはそれらも。`ogp.png` は変更した場合のみ再アップロードし、無変更なら不要。ただし `ogp.png` はService Workerのキャッシュ対象外でX等のカード取得先のため、差し替えた時はアップロード必須）
- その際 `sw.js` の `CACHE_NAME` のバージョン番号を必ず上げ、本体の `APP_VERSION`（ページ下部表示）と `index.html` の PWA-SW ブロック内の `PKG_VERSION` も同じ版に揃える（現在：表示 v64／`PKG_VERSION` v64／`sakuna-sumasuro-pwa-v64`。`PKG_VERSION` だけ古いと開くたびコンソールに版不一致警告が出ます）。上げないと古いキャッシュが表示され続けることがあります（同版のまま内容だけ変えると、更新バナーも出ず現行キャッシュが上書きされるため、版上げは必須です）
- バージョン表示（ページ下部）をタップするとアップデート履歴シートが開きます（v44以降）。版を上げるたびに本体の `APP_VERSION` 更新と履歴先頭への1行追加をセットで行ってください
- 本体 `index.html` を差し替える際は、公開版側の差し込みブロック `<!-- GA4:BEGIN (sakuna-sumasuro-pwa) -->`〜`<!-- GA4:END (sakuna-sumasuro-pwa) -->`、`<!-- PWA:BEGIN (sakuna-sumasuro-pwa) -->`〜`<!-- PWA:END (sakuna-sumasuro-pwa) -->`、`<!-- PWA-SW:BEGIN (sakuna-sumasuro-pwa) -->`〜`<!-- PWA-SW:END (sakuna-sumasuro-pwa) -->`（マーカーには接尾辞 `(sakuna-sumasuro-pwa)` が付く）と og:/twitter: メタタグを保持する
- 更新が検知されると「新しいバージョンがあります」バナーが表示されます。再読み込みボタンはプレイ中（回転・ジャッジ・フリーズ・AT終了表示・オート予約・サイト更新中）は押せず、終わってから押せます。「あとで」で閉じても約10分後に再表示され、この猶予は再読み込みしても保持されます（さらに新しい版が来たら即表示）。同版・旧版・版が確認できない場合はバナーは出ません（リロードループ防止）。ページ側の版が取得できない場合は新旧比較ができないため、更新で直せるようバナーを表示します。再読み込みしても版が進まなかった場合は、そのセッションで再度バナーを表示します（自動再読み込みはしません）。新版検知後に旧版へロールバックした場合はバナーを取り消します（遅れて届いた旧版Service Workerの応答では取り消しません）。更新確認・インストールの失敗バーは同種につき1セッションに一度だけ表示されます。「あとで」の猶予は他タブにも即時同期され、猶予期限には上限があります。オフライン起動時は更新確認失敗の警告は出ず、オンライン復帰後に再確認します。データ保存に失敗している間は、再読み込み前に警告が出て明示の再押下でのみ進みます。インストール済みアプリも、バナーから再読み込みするまでは旧版のままです

- `sw.js` の install は `index.html` の表示版（`APP_VERSION`）・`manifest.webmanifest` の `version` と Service Worker 版が一致しないと失敗します（アイコン実寸も検証します）（`sw.js` だけ先行アップロードしても旧 `index.html` が新キャッシュに固定されません）。`index.html`＋`sw.js`＋`manifest.webmanifest` は必ず同じコミットで上げてください
- GoatCounter計測は公開版のみです（v58〜、管理画面 https://sakuna-slot.goatcounter.com/ 、Cookieなし・画面にカウンタ表示なし）。計測タグは `index.html` 末尾の `<!-- GOATCOUNTER:BEGIN ... -->`〜`<!-- GOATCOUNTER:END ... -->` ブロックで、公開ホスト名（397-slot.github.io）のときだけ読み込まれます。本体差し替え時はGA4／PWAブロックと一緒に保持してください
- GA4計測は公開版のみです（データ表示機の別ウィンドウでは計測しません）。オフライン開始でタグが読めなかった場合や読込がハングした場合は、イベントは端末内キュー（配置スコープ別キー）に保持され、オンライン復帰・再表示・新規イベントでタグを再読込してから送信されます（最大500件・7日で破棄）
- `theme-color` は本体・manifest とも `#241843` に統一しています。アイコンは maskable のセーフエリア未確認のため `purpose: "any"` のみです
- OGPの `og:url`／`og:image` は公開先 `https://397-slot.github.io/` 固定です。別ドメイン・別パスへ配置する場合は書き換えてください。非ルート配置では末尾スラッシュ付きURL（例：`/repo/`）で開いてください。スラッシュ無し（`/repo`）では `manifest.webmanifest`・favicon等の相対URLが親パス基準になって404や別配置参照になり、そのページ自体もService Workerの制御範囲外のため更新バナーも成立せず、オフライン表示も保証されません。サーバー側で `/repo` から `/repo/` へリダイレクトするか、必ず末尾スラッシュ付きで開いてください（GA4・バナー猶予・Service Worker登録の配置スコープ自体は `/repo/` に正規化されます）

## ファイル構成

- `index.html` … ゲーム本体（画像等は埋め込み済みで自己完結。公開版用の差し込みとしてPWA用の `<!-- PWA:BEGIN (sakuna-sumasuro-pwa) -->`〜`<!-- PWA:END (sakuna-sumasuro-pwa) -->` と `<!-- PWA-SW:BEGIN (sakuna-sumasuro-pwa) -->`〜`<!-- PWA-SW:END (sakuna-sumasuro-pwa) -->` のマーク付きブロックに加え、GA4計測用の `<!-- GA4:BEGIN (sakuna-sumasuro-pwa) -->`〜`<!-- GA4:END (sakuna-sumasuro-pwa) -->` ブロックが入り、画像埋め込みも含めて元のエクスポートとは差分があります）
- `manifest.webmanifest` … PWAマニフェスト
- `sw.js` … オフライン用Service Worker（CACHE_NAME: `sakuna-sumasuro-pwa-v64`。YouTube等のクロスオリジンはキャッシュしません）
- `icon-192.png` / `icon-512.png` … アプリアイコン（推しマーク🎀🐾）
- `ogp.png` … OGP／Twitterカード用画像（1200×630）

## クレジット

アイコンの絵文字画像はTwemoji（© Twitter, Inc and other contributors）を使用しています。CC BY 4.0（https://creativecommons.org/licenses/by/4.0/）
背景・配置を加えて使用しています。

<!-- v63: マーカー抽出は行頭一致（^<!-- ... -->$）で行うこと。本文コメント内にもマーカー文字列が現れるため、素朴な部分一致抽出は壊れます。GA4ブロックは <meta charset> の直後に置き、charset宣言を先頭1024バイト以内に収めること。 -->
