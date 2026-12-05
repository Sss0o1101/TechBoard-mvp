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

    // 要素が存在しない場合は処理しない
    if (!modal || !commentText || !saveCommentBtn || !cancelCommentBtn) return;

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

            // モーダル表示
            modal.classList.remove('hidden');
        });
    });

    // モーダル内のエラー表示欄（入力欄の下）
    // 必須の要素ではないので、上の「要素が存在しない場合は処理しない」には入れていない
    const commentError = document.getElementById('commentError');

    // 入力エラーを、モーダルの中（入力欄の下）に表示する
    function showInlineError(message) {
        if (!commentError) {
            // 表示欄が見つからないときは、これまでどおりトーストで知らせる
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
        modal.classList.add('hidden');
        commentText.value = '';
        clearInlineError();
        currentJobId = null;
    }

    cancelCommentBtn.addEventListener('click', closeModal);

    // モーダル外をクリックで閉じる
    modal.addEventListener('click', function(e) {
        if (e.target === modal) {
            closeModal();
        }
    });

    // コメント保存
    saveCommentBtn.addEventListener('click', async function() {
        if (!currentJobId) return;

        const comment = commentText.value.trim();
        const csrfToken = document.querySelector('meta[name="csrf-token"]').getAttribute('content');

        // ボタンを無効化して重複実行を防ぐ
        saveCommentBtn.disabled = true;
        saveCommentBtn.textContent = '保存中...';

        // 前回のエラー表示が残っていたら消す
        clearInlineError();

        try {
            const response = await fetch(`/favorites/${currentJobId}/comment`, {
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
                    showInlineError(message);
                    return;
                }

                throw new Error(message);
            }

            const data = await response.json();
            if (!data.success) {
                throw new Error(data.message || 'コメントの保存に失敗しました');
            }

            updateCommentDisplay(currentJobId, data);

            // モーダルを閉じて通知を表示
            closeModal();
            showToast(data.message);
        } catch (error) {
            // 通信の失敗・サーバーエラー・上の throw は、すべてここに来る
            console.error('エラー詳細:', error);
            showToast('エラーが発生しました: ' + error.message, 'error');
        } finally {
            // ボタンを元に戻す（成功でも失敗でも必ず実行される）
            saveCommentBtn.disabled = false;
            saveCommentBtn.textContent = '保存する';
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

    // コメント表示を更新する関数
    // メモ欄は Blade が最初から描画しているので、ここでは中身と表示／非表示だけを切り替える
    function updateCommentDisplay(jobId, data) {
        const favoriteCard = document.querySelector(`.favorite-card[data-job-id="${jobId}"]`);
        if (!favoriteCard) return;

        const commentArea = favoriteCard.querySelector('.comment-area');
        const commentTextElement = commentArea?.querySelector('.comment-text');
        const timestamp = commentArea?.querySelector('.comment-date');
        if (!commentArea || !commentTextElement || !timestamp) return;

        if (data.has_comment && data.favorite.comment) {
            // コメントがある場合：内容を入れ替えて表示する
            // textContent に入れるので HTML として解釈されない（エスケープ処理は不要）
            commentTextElement.textContent = data.favorite.comment;
            timestamp.textContent = 'たった今';
            commentArea.classList.remove('hidden');
        } else {
            // コメントが空の場合：中身を空にして隠す
            // （空にしないと、次に編集ボタンを押したとき古い文章が入力欄に入ってしまう）
            commentTextElement.textContent = '';
            timestamp.textContent = '';
            commentArea.classList.add('hidden');
        }
    }
}
