import { showToast } from './favoriteHandler';

// お気に入りコメント機能のイベント処理を初期化
// モーダルウィンドウでコメントの追加・編集を行う

export function initFavoriteComments() {
    const modal = document.getElementById('commentModal');
    const modalJobTitle = document.getElementById('modal-job-title');
    const modalCompanyName = document.getElementById('modal-company-name');
    const commentText = document.getElementById('commentText');
    const saveCommentBtn = document.getElementById('saveCommentBtn');
    const cancelCommentBtn = document.getElementById('cancelCommentBtn');
    const deleteCommentBtn = document.getElementById('deleteCommentBtn');

    // 要素が存在しない場合は処理しない
    if (!modal || !commentText || !saveCommentBtn || !cancelCommentBtn || !deleteCommentBtn) return;

    let currentJobId = null;

    // コメント編集ボタンクリック
    document.querySelectorAll('.edit-comment-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const favoriteCard = this.closest('.favorite-card');
            currentJobId = favoriteCard.dataset.jobId;

            // 求人情報をモーダルに設定
            if (modalJobTitle && modalCompanyName) {
                modalJobTitle.textContent = favoriteCard.querySelector('h4').textContent;
                modalCompanyName.textContent = favoriteCard.querySelector('h4 + p').textContent;
            }

            // 既存のコメントがあれば取得（メモ欄が空・非表示のときは空文字になる）
            const existingComment = favoriteCard.querySelector('.comment-text');
            commentText.value = existingComment ? existingComment.textContent : '';

            // メモが表示されているカードだけ、「メモを削除」ボタンを出す（メモが無いのに削除はできないので）
            const commentArea = favoriteCard.querySelector('.comment-area');
            const hasMemo = commentArea && !commentArea.classList.contains('hidden');
            deleteCommentBtn.classList.toggle('hidden', !hasMemo);

            // モーダルを開く（前回のエラー表示が残っていたら消してから）
            clearInlineError();
            modal.showModal();
        });
    });

    // モーダル内のエラー表示欄（入力欄の下）
    // 必須の要素ではないので、上の「要素が存在しない場合は処理しない」には入れていない
    const commentError = document.getElementById('commentError');

    // 入力エラーを、モーダルの中（入力欄の下）に表示する
    function showInlineError(message, jobId) {
        if (!commentError || !modal.open || currentJobId !== jobId) {
            // 表示欄が見つからない・モーダルが閉じられた・別のカードのモーダルに変わったときは、トーストで知らせる
            showToast(message, 'error');
            return;
        }
        commentError.textContent = message; // textContent なので HTML として解釈されない
        commentError.classList.remove('hidden');
        commentText.focus(); // そのまま入力欄を直せるようにする
    }

    // モーダル内のエラー表示を消す
    function clearInlineError() {
        if (!commentError) return;
        commentError.textContent = '';
        commentError.classList.add('hidden');
    }

    // モーダルを閉じる
    function closeModal() {
        modal.close();
    }

    // 閉じたとき（キャンセルボタン・背景クリック・Esc キーのどれでも）に、入力欄などを初期状態に戻す
    modal.addEventListener('close', function() {
        commentText.value = '';
        clearInlineError();
        currentJobId = null;
    });

    cancelCommentBtn.addEventListener('click', closeModal);

    // 背景（モーダルの外側の暗い部分）をクリックで閉じる
    // 入力欄の文字をドラッグで選んでいて、背景の上でマウスを離しただけのときは閉じない
    // （マウスを押した場所も背景だったときだけ閉じる）
    let pressedOnBackdrop = false;
    modal.addEventListener('mousedown', function(e) {
        pressedOnBackdrop = (e.target === modal);
    });
    modal.addEventListener('click', function(e) {
        if (e.target === modal && pressedOnBackdrop) {
            closeModal();
        }
    });

    // コメント保存
    saveCommentBtn.addEventListener('click', async function() {
        if (!currentJobId) return;

        // 保存中に Esc などで閉じられても、結果が返ってきたときに正しいカードを更新できるよう控えておく
        const jobId = currentJobId;
        const comment = commentText.value.trim();
        const csrfToken = document.querySelector('meta[name="csrf-token"]').getAttribute('content');

        // ボタンを無効化して重複実行を防ぐ
        saveCommentBtn.disabled = true;
        saveCommentBtn.textContent = '保存中...';

        // 前回のエラー表示が残っていたら消す
        clearInlineError();

        try {
            const response = await fetch(`/favorites/${jobId}/comment`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrfToken,
                    'Accept': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: JSON.stringify({ comment })
            });

            // 通信はできたが、サーバーがエラーを返した場合
            if (!response.ok) {
                const message = await getErrorMessage(response);

                // 入力エラー（422）は、入力欄の下に表示する。モーダルは開いたままにして、その場で直してもらう
                // （return しても finally は実行されるので、ボタンは元に戻る）
                if (response.status === 422) {
                    showInlineError(message, jobId);
                    return;
                }

                throw new Error(message);
            }

            const data = await response.json();
            if (!data.success) {
                throw new Error(data.message || 'メモの保存に失敗しました');
            }

            updateCommentDisplay(jobId, data.favorite.comment);

            // モーダルを閉じて通知を表示
            // （待っている間に閉じて、別のカードを開いていたら、そちらを閉じてしまわないよう確認する）
            if (currentJobId === jobId) closeModal();
            showToast(data.message);
        } catch (error) {
            // 通信の失敗・サーバーエラー・上の throw は、すべてここに来る
            console.error('エラー詳細:', error);
            showInlineError('エラーが発生しました: ' + error.message, jobId);
        } finally {
            // ボタンを元に戻す（成功でも失敗でも必ず実行される）
            saveCommentBtn.disabled = false;
            saveCommentBtn.textContent = '保存する';
        }
    });

    // メモ削除（お気に入り自体は残り、メモだけが消える）
    deleteCommentBtn.addEventListener('click', async function() {
        if (!currentJobId) return;

        // 保存や削除の通信中なら、何もしない（保存と削除が同時に走らないように）
        if (saveCommentBtn.disabled || deleteCommentBtn.disabled) return;

        // 消す前に確認する（キャンセルしたら何もしない）
        if (!confirm('このメモを削除しますか？\n（お気に入りは解除されません）')) return;

        // 通信中に Esc などで閉じられても、結果が返ってきたときに正しいカードを更新できるよう控えておく
        const jobId = currentJobId;
        const csrfToken = document.querySelector('meta[name="csrf-token"]').getAttribute('content');

        // 通信中は、削除ボタンも保存ボタンも押せなくする
        saveCommentBtn.disabled = true;
        deleteCommentBtn.disabled = true;
        deleteCommentBtn.textContent = '削除中...';

        // 前回のエラー表示が残っていたら消す
        clearInlineError();

        try {
            const response = await fetch(`/favorites/${jobId}/comment`, {
                method: 'DELETE',
                headers: {
                    'X-CSRF-TOKEN': csrfToken,
                    'Accept': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });

            // サーバーがエラーを返した場合（404 など）
            if (!response.ok) {
                throw new Error(await getErrorMessage(response));
            }

            const data = await response.json();
            if (!data.success) {
                throw new Error(data.message || 'メモの削除に失敗しました');
            }

            // カードを「メモなし」の表示にする
            updateCommentDisplay(jobId, null);

            // まだ同じカードのモーダルが開いているときだけ閉じて、通知を表示
            if (currentJobId === jobId) closeModal();
            showToast(data.message);
        } catch (error) {
            console.error('エラー詳細:', error);
            showInlineError('エラーが発生しました: ' + error.message, jobId);
        } finally {
            // ボタンを元に戻す（成功でも失敗でも必ず実行される）
            saveCommentBtn.disabled = false;
            deleteCommentBtn.disabled = false;
            deleteCommentBtn.textContent = 'メモを削除';
        }
    });

    // エラーレスポンスから、画面に出すメッセージを取り出す
    async function getErrorMessage(response) {
        const fallback = `HTTP ${response.status}: ${response.statusText}`;
        const text = await response.text();

        try {
            // 入力エラー（422）などは JSON で、message にエラー文が入っている
            return JSON.parse(text).message || fallback;
        } catch (e) {
            // JSON として読めないときは、HTML のエラーページの可能性がある
            return text.includes('<html>') ? 'サーバーエラーが発生しました' : fallback;
        }
    }

    // カードのメモ表示を更新する関数
    // comment に文字列を渡すとそのメモを表示し、null（空）を渡すと「メモなし」の表示にする
    // メモ欄は Blade が最初から描画しているので、ここでは中身と表示／非表示だけを切り替える
    function updateCommentDisplay(jobId, comment) {
        const favoriteCard = document.querySelector(`.favorite-card[data-job-id="${jobId}"]`);
        if (!favoriteCard) return;

        const commentArea = favoriteCard.querySelector('.comment-area');
        const commentTextElement = commentArea?.querySelector('.comment-text');
        const timestamp = commentArea?.querySelector('.comment-date');
        if (!commentArea || !commentTextElement || !timestamp) return;

        if (comment) {
            // メモがある場合：内容を入れ替えて表示する
            // textContent に入れるので HTML として解釈されない（エスケープ処理は不要）
            commentTextElement.textContent = comment;
            timestamp.textContent = 'たった今';
            commentArea.classList.remove('hidden');
        } else {
            // メモが空の場合：中身を空にして隠す
            // （空にしないと、次に編集ボタンを押したとき古い文章が入力欄に入ってしまう）
            commentTextElement.textContent = '';
            timestamp.textContent = '';
            commentArea.classList.add('hidden');
        }
    }
}
