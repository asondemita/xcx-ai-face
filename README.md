# AIカメラ（顔）

<img src="src/gui/lib/libraries/extensions/entry/entry-icon.svg" width="300" alt="AIカメラ（顔） のアイコン">

カメラにうつった **顔** の場所や表情を見つけられる [Xcratch](https://xcratch.github.io/) の拡張機能です。
Google の [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/guide) を使って、鼻・目・口などの場所をステージの座標で調べたり、笑顔や口の開きぐあいを数で調べたりできます。

体の動きを調べたいときは「[AIカメラ（体）](https://asondemita.github.io/xcx-ai-body/)」、手の形や指先の場所を調べたいときは「[AIカメラ（手）](https://asondemita.github.io/xcx-ai-hand/)」、犬や猫などの物を見つけたいときは「[AIカメラ（物）](https://asondemita.github.io/xcx-ai-object/)」を使ってください（それぞれ別の拡張機能です）。

## 使い方（Xcratch への入れ方）

1. [Xcratch エディタ](https://xcratch.github.io/editor) を開く
2. 「新しいプロジェクト」をクリックする
3. 左下の「拡張機能を追加」ボタンを押す
4. 「拡張機能を読み込む」を選ぶ
5. 入力欄に、次の URL を貼り付ける

   ```
   https://asondemita.github.io/xcx-ai-face/dist/aiFace.mjs
   ```

   <input type="button" value="URL をコピー" onclick="navigator.clipboard.writeText('https://asondemita.github.io/xcx-ai-face/dist/aiFace.mjs');this.value='コピーしました'">

6. 「OK」を押すと、「AIカメラ（顔）」のブロックが使えるようになります

カメラを使うので、ブラウザが「カメラの使用を許可しますか？」と聞いてきたら「許可」を選んでください。

> ℹ️ **カメラの映像のあつかいについて**
> - カメラの映像は、使っているパソコンやタブレットのブラウザの中だけで調べます。映像や検出した結果がサーバに送信されることはありません。
> - 検出を始めるときに、検出用のプログラム（約 15MB）とモデル（約 4MB）を取りよせます。そのためインターネットにつながっている必要があります。
> - 取りよせる先は、この拡張機能を置いているのと同じサイト（`asondemita.github.io`）だけです。ほかのサイト（CDN など）は使いません。
> - MediaPipe には、使われ方の統計（機能の種類・処理時間など。映像は含みません）を Google に送るしくみがありますが、この拡張機能では取りのぞいてあります。

## できること（ブロック一覧）

**ビデオ**

| ブロック | 説明 |
|---|---|
| <img src="images/blocks/videoToggle.png" width="180" style="max-width:none" alt="ビデオを [入] にする"> | 「入」／「切」／「左右反転」。「入」は鏡のようにうつります |
| <img src="images/blocks/setVideoTransparency.png" width="211" style="max-width:none" alt="ビデオの透明度を [50] にする"> | 0 でくっきり、100 でとうめい |

**みつける**

| ブロック | 説明 |
|---|---|
| <img src="images/blocks/startDetection.png" width="152" style="max-width:none" alt="顔をみつけはじめる"> | はじめて使うときはモデルを取りよせるので、少し時間がかかります。ビデオが「切」のときは自動で「入」になります |
| <img src="images/blocks/stopDetection.png" width="173" style="max-width:none" alt="顔をみつけるのをやめる"> | 顔をみつけるのをやめて、点と線を消します。ビデオはそのままです |
| <img src="images/blocks/setLandmarksVisible.png" width="175" style="max-width:none" alt="みつけた点を [隠す]"> | 「隠す」／「表示する」。見つけた顔の点と線は、**最初から** ステージに重ねて描かれます。いらないときは「隠す」で消します |
| <img src="images/blocks/isFound.png" width="149" style="max-width:none" alt="顔がみつかった"> | 顔が今うつっているかどうか。「もし」や「〜まで待つ」に入れて使います |

**顔**（2 人うつっているときは、ステージの左にある顔を調べます）

| ブロック | 説明 |
|---|---|
| <img src="images/blocks/facePosition.png" width="206" style="max-width:none" alt="顔の [鼻] の [x座標]"> | 顔の場所をステージの x座標・y座標で調べます。場所は 鼻・右目・左目・上くちびる・下くちびる・口の右はし・口の左はし・おでこ・あご から選べます |
| <img src="images/blocks/faceExpression.png" width="178" style="max-width:none" alt="顔の [笑顔] の強さ"> | 笑顔・口を開ける・口をすぼめる・右目を閉じる・左目を閉じる・まゆを上げる の強さを 0〜100 で調べます。顔が見つかっていないときは空になります |

### おぼえておくこと

- 場所のメニューの「右」「左」（右目・口の左はし など）は、**カメラにうつっている人から見た**右・左です。
- 顔は同時に 2 つまで見つけます。ブロックが調べるのは、いつも **1 番目（ステージのいちばん左）** の顔です。
- 見つかっていないとき、座標や強さのブロックは空になります。空のまま「x座標を ( ) にする」に入れると 0 になるので、「顔がみつかった」で確かめてから使います。
- 場所のメニューには数を入れたブロックをはめることもできます。MediaPipe のランドマーク番号（顔は 0〜477）をそのまま指定できます。
- みつけた点は、ステージに重ねて描かれる線（顔のりんかく・目・まゆ・口）と、場所のメニューで選べる 9 か所の丸です。スプライトより後ろ、ビデオより手前に出ます。
- 赤い停止ボタンを押すと、みつけるのも止まります（ビデオはそのままです）。もう一度使うときは「顔をみつけはじめる」を実行します。

### サンプルプログラム（顔についてくる赤い鼻）

顔をみつけはじめて、スプライト（赤い鼻）を鼻の場所に動かしつづけます。顔が見つからない間は、スプライトを隠します。
みつけた点は最初から表示されるので、表示するためのブロックは入れていません。

<img src="images/sample.png" width="581" alt="🏁 が押されたとき / 顔をみつけはじめる / ずっと { もし ＜顔がみつかった＞ なら { 表示する / x座標を (顔の [鼻] の [x座標])、y座標を (顔の [鼻] の [y座標]) にする } でなければ { 隠す } }">

- [このサンプルを Xcratch で開く](https://xcratch.github.io/editor/#https://asondemita.github.io/xcx-ai-face/projects/face-tracking.sb3)（拡張機能も一緒に読みこまれます。🏁 を押して、カメラを許可してください）
- ファイルは [projects/face-tracking.sb3](projects/face-tracking.sb3) です。

<iframe src="https://xcratch.github.io/editor/player#https://asondemita.github.io/xcx-ai-face/projects/face-tracking.sb3" width="540px" height="460px" allow="camera"></iframe>

「鼻」を「右目」や「おでこ」に変えたり、スプライトのコスチュームをめがねや帽子にかえたりして、ためしてみましょう。
点と線がじゃまなときは、「顔をみつけはじめる」の下に「みつけた点を [隠す]」を入れます。

## うまく動かないとき

- **「みつかった」がずっと false のまま**
  - 「顔をみつけはじめる」を実行しましたか。このブロックを実行するまで、何もみつけません。
  - 最初の 1 回は、プログラムとモデル（合わせて約 19MB）を読みこむので、数十秒かかることがあります。教室でいっせいに始めると、もっと時間がかかります。
  - 赤い停止ボタンを押したあとは、もう一度「顔をみつけはじめる」を実行します。
- **カメラの映像が出ない**
  - ブラウザのアドレスバーにあるカメラのマークから、カメラを「許可」にして、ページを読みこみ直します。
  - ほかのタブやアプリ（ビデオ通話など）がカメラを使っていたら、そちらを閉じます。
- **しばらく待っても動かない**
  - ページを読みこみ直して、もう一度ためします。
  - 学校のネットワークでは、フィルタリングでプログラムやモデルが止められていることがあります。この拡張機能のプログラムとモデルは、すべて `asondemita.github.io` から読みこみます。このサイトが開けるか、先生に確かめてもらってください。

## 開発者向け

### 必要なものをインストール

```sh
npm install
```

### 開発環境の準備

`scratch-vm` のフォルダを指定して実行します（`src/vm/extension-support` と `src/vm/util` へのリンクを作ります）。

```sh
npm run setup-dev -- ../scratch/scratch-vm
```

### ビルド（モジュールにまとめる）

```sh
npm run build      # 1回だけビルド
npm run watch      # 変更を見張って自動でビルド
```

### テスト

```sh
npm run test
```

### WASM とモデル（同梱しているもの）

学校のフィルタリングで CDN が止められても動くように、検出に使うファイルはすべて `dist/` に入れてあり、拡張機能のモジュールと同じ場所から読みこみます。

| 場所 | 中身 |
|---|---|
| `dist/tasks-vision-{バージョン}/wasm/` | `@mediapipe/tasks-vision` の WASM（`node_modules` からのコピー、4 ファイルで約 29MB。ブラウザが読むのはそのうち 2 ファイル、約 15MB） |
| `dist/models/face_landmarker.task` | 顔の検出モデル（約 4MB） |

```sh
npm run bundle-assets   # WASM をコピーし、モデルがなければ取りよせる
```

モジュールを `https://…/dist/aiFace.mjs` や `https://…/dist/1.2.3/aiFace.mjs` から読みこむと、その `dist/` の中を見に行きます。`dist/` のない場所から読みこんだときは、公開先（`asondemita.github.io`）のものを使います。

### MediaPipe の利用統計の送信を止めていること

`@mediapipe/tasks-vision` 1.3.0 は、検出器を作るたびに利用統計（処理時間・OS の種類・ライブラリのバージョン）をためて、1 分ごとに Google のサーバーへ送ろうとします。
この拡張機能は公開先のサイト以外と通信しない決まりなので、ビルドのとき（`scripts/rollup.config.mjs` の `noUsageLogging`）にその部分を書きかえ、何もためず・何も送らないようにしています。
書きかえる場所が見つからないとビルドが失敗し、ビルド結果にその送り先が残っているとテストが失敗します。

### MediaPipe のバージョンを上げるとき

`@mediapipe/tasks-vision` の JavaScript は `dist/aiFace.mjs` にまとめてあり、WASM は同じバージョンのものを `dist/tasks-vision-{バージョン}/wasm/` から読みこみます。
`package.json` のバージョンと、`src/vm/extensions/block/index.js` の `TASKS_VISION_VERSION` を同じ値にそろえ、`npm run bundle-assets` を実行してください（そろっていないとき、WASM が足りないときはテストが失敗します）。
利用統計を止める書きかえ（上の項）も、新しいバージョンのコードに合わせて直します。
古いバージョンの WASM のフォルダは、前の版のモジュール（`dist/{バージョン}/`）が使うので消さないでください。

### サンプルプログラムを作り直すとき

`projects/face-tracking.sb3` は `python3 scripts/make-sample-project.py` で作っています。ブロックの名前を変えたときは作り直してください（サンプルが今のブロックだけを使っているかは、テストで確かめています）。

### ブロックの画像を作り直すとき

`images/` にあるブロックの画像は `npm run capture-blocks` で作っています（Google Chrome が必要です）。ヘッドレスの Chrome で Xcratch のエディタを開き、手元の `dist/` と `projects/` を読みこませて、ブロックを 1 つずつ切り出します。ブロックの名前やサンプルプログラムを変えたときは、`npm run build` のあとに作り直して、README の `<img>` も出力された行に合わせて直してください。

`images/ogp.png` は、ページを共有したときに出る画像（og:image）です。拡張機能のアイコン（`entry-icon.svg`）を 1200×744 の PNG にしたもので、`_config.yml` で指定しています。アイコンを変えたときは、この PNG も作り直してください。

### バージョンアップと公開

`npm version patch`（または `minor` / `major`）でバージョンを上げると、ビルド・`dist/{バージョン}/` の作成・`dist/versions.json` の更新・コミット・タグ付けが自動で行われます。
そのあと `main` とタグ（`vX.Y.Z`）を push すると、GitHub Actions が `dist/`・`projects/`・`images/`・`README.md`・拡張機能のアイコン（`entry-icon.svg`）を GitHub Pages（`gh-pages` ブランチ）に公開します。

```sh
git -c http.postBuffer=157286400 push origin main
git -c http.postBuffer=157286400 push origin vX.Y.Z
```

## ライセンスと出典

- [MediaPipe](https://github.com/google-ai-edge/mediapipe)（Apache License 2.0）の `@mediapipe/tasks-vision` と、Google が公開している顔の検出モデル（Face Landmarker）を使っています。WASM とモデルは `dist/` に同梱して再配布しています。
- MediaPipe は Google LLC の商標です。この拡張機能は Google が作ったものではありません。

## ホームページ

[https://asondemita.github.io/xcx-ai-face/](https://asondemita.github.io/xcx-ai-face/)
