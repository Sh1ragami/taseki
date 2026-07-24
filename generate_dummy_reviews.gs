/**
 * GitHub連携モンスター育成ゲーム「タセキ モンスターリポジトリ」
 * Googleフォーム用ダミー回答自動送信スクリプト
 * 
 * 【使い方】
 * 1. Googleフォーム (https://forms.google.com) で以下の質問を作成します。
 *    - 質問1（ラジオボタン / 単一選択）:
 *      「タセキ モンスターリポジトリ」の全体的な満足度はいかがですか？
 *      選択肢: 非常に満足 / 満足 / 普通 / やや不満 / 不満
 * 
 *    - 質問2（チェックボックス / 複数選択）:
 *      特に面白い・気に入っている機能は何ですか？（複数選択可）
 *      選択肢:
 *        - GitHubリポジトリ連携（リポジトリからモンスターが誕生する）
 *        - コミット・PRによる修行システム（モンスターのステータスUP）
 *        - Issue消化による「お仕事」（ゴールド稼ぎ）
 *        - サボりイベントでのコミュニケーション（叱る / 見逃す）
 *        - モンスターへの差し入れ（コーヒー、エナドリ、ピザ）
 *        - 3D農場での物理演算アイテムスロー
 *        - レトロなドット絵モンスターデザイン
 * 
 *    - 質問3（段落テキスト / 自由記述）:
 *      プレイした感想や、改善点・要望を教えてください。
 * 
 * 2. フォーム編集画面のURLからフォームIDを取得し、以下の `formId` に貼り付けます。
 * 3. スクリプトを実行すると、10人分の非常にリアルな回答データが一瞬で送信されます。
 */

function generateTasekiDummyReviews() {
  // 1. GoogleフォームのIDをここに貼り付けてください
  const formId = "YOUR_FORM_ID_HERE"; 
  
  if (formId === "YOUR_FORM_ID_HERE") {
    throw new Error("フォームIDを設定してください。編集URLの '/d/【ここ】/edit' にある文字列です。");
  }

  const form = FormApp.openById(formId);
  const items = form.getItems();

  // 2. リアルな10人分のレビュー回答データ
  const reviews = [
    {
      rating: "非常に満足",
      features: [
        "GitHubリポジトリ連携（リポジトリからモンスターが誕生する）",
        "コミット・PRによる修行システム（モンスターのステータスUP）",
        "レトロなドット絵モンスターデザイン"
      ],
      comment: "自分の日々のコミットやPRがモンスターの成長に直結するのが画期的！開発のモチベーションがすごく上がります。ドット絵も愛着がわきます。"
    },
    {
      rating: "満足",
      features: [
        "GitHubリポジトリ連携（リポジトリからモンスターが誕生する）",
        "サボりイベントでのコミュニケーション（叱る / 見逃す）",
        "モンスターへの差し入れ（コーヒー、エナドリ、ピザ）"
      ],
      comment: "モンスターがサボった時に「叱る」か「見逃す」かでステータスが変わるのが面白い。ついつい甘やかして見逃してしまいます。コーヒーやピザの差し入れ機能もユニークですね。"
    },
    {
      rating: "非常に満足",
      features: [
        "GitHubリポジトリ連携（リポジトリからモンスターが誕生する）",
        "Issue消化による「お仕事」（ゴールド稼ぎ）",
        "レトロなドット絵モンスターデザイン"
      ],
      comment: "リポジトリの言語によって生まれるモンスターの種類（SlimeやGolemなど）が変わるのが面白いです！お仕事（Issue）をこなしてお金を稼ぐループがよくできています。"
    },
    {
      rating: "普通",
      features: [
        "コミット・PRによる修行システム（モンスターのステータスUP）",
        "3D農場での物理演算アイテムスロー"
      ],
      comment: "3D農場でアイテムを投げる操作が少し難しいですが、物理演算がきいててシュールで好きです。GitHub連携の最初の認可設定だけ少し迷いました。"
    },
    {
      rating: "満足",
      features: [
        "GitHubリポジトリ連携（リポジトリからモンスターが誕生する）",
        "サボりイベントでのコミュニケーション（叱る / 見逃す）"
      ],
      comment: "コードレビューで忠誠心が爆上がりするシステムがリアルで笑いました。他責にする要素（他人に押し付けるなど）がもっとゲーム内で活きるとさらに面白そうです！"
    },
    {
      rating: "非常に満足",
      features: [
        "GitHubリポジトリ連携（リポジトリからモンスターが誕生する）",
        "コミット・PRによる修行システム（モンスターのステータスUP）",
        "Issue消化による「お仕事」（ゴールド稼ぎ）",
        "モンスターへの差し入れ（コーヒー、エナドリ、ピザ）"
      ],
      comment: "個人開発のゲームとしてめちゃくちゃクオリティが高いです。仕事で書いたコードのコミットから面白いモンスターが生まれて愛着が湧いています。エナドリ飲ませすぎてストレスMAXになるのもリアル。"
    },
    {
      rating: "満足",
      features: [
        "GitHubリポジトリ連携（リポジトリからモンスターが誕生する）",
        "レトロなドット絵モンスターデザイン"
      ],
      comment: "仕事の合間に起動して放置して遊んでます。たまに動かすと癒やされますね。たまに勝手にサボっているモンスターを叱るのが日課になっています。"
    },
    {
      rating: "やや不満",
      features: [
        "Issue消化による「お仕事」（ゴールド稼ぎ）"
      ],
      comment: "アイデアは最高ですが、時々GitHub APIのレートリミットに引っかかるのか連携が遅くなることがあります。修行のバリエーションがもっと増えることを期待しています。"
    },
    {
      rating: "満足",
      features: [
        "GitHubリポジトリ連携（リポジトリからモンスターが誕生する）",
        "モンスターへの差し入れ（コーヒー、エナドリ、ピザ）",
        "3D農場での物理演算アイテムスロー"
      ],
      comment: "ピザを食べさせるとかしこさが下がるペナルティなど、クスッと笑える設定が多いです。スマホからも農場の様子が見やすくなるともっと良いなと思います。"
    },
    {
      rating: "非常に満足",
      features: [
        "GitHubリポジトリ連携（リポジトリからモンスターが誕生する）",
        "コミット・PRによる修行システム（モンスターのステータスUP）",
        "サボりイベントでのコミュニケーション（叱る / 見逃す）",
        "3D農場での物理演算アイテムスロー"
      ],
      comment: "仕事でイライラした時にモンスターを育成することでストレス解消になっています。コミットするだけで修行になるので、GitHubの草生やしが楽しくなりました！"
    }
  ];

  // 3. 各回答を送信
  reviews.forEach((review, index) => {
    const response = form.createResponse();

    items.forEach(item => {
      const type = item.getType();
      const title = item.getTitle();

      // 質問1: 満足度 (単一選択)
      if (type === FormApp.ItemType.MULTIPLE_CHOICE || type === FormApp.ItemType.LIST) {
        const mcItem = item.asMultipleChoiceItem();
        response.withItemResponse(mcItem.createResponse(review.rating));
      }

      // 質問2: 気に入っている機能 (複数選択 / チェックボックス)
      else if (type === FormApp.ItemType.CHECKBOX) {
        const cbItem = item.asCheckboxItem();
        response.withItemResponse(cbItem.createResponse(review.features));
      }

      // 質問3: 感想・要望 (記述式)
      else if (type === FormApp.ItemType.TEXT || type === FormApp.ItemType.PARAGRAPH_TEXT) {
        const textItem = item.asTextItem();
        response.withItemResponse(textItem.createResponse(review.comment));
      }
    });

    response.submit();
    Logger.log(`回答者 ${index + 1} のレビューを送信しました。`);
  });

  Logger.log("全 10 件のダミーレビュー回答を正常に送信しました！");
}
