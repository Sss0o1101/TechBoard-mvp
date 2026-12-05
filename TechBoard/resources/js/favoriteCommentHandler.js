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

    // モーダルを閉じる
    function closeModal() {
        modal.classList.add('hidden');
        commentText.value = '';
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
    saveCommentBtn.addEventListener('click', function() {
        if (!currentJobId) return;

        const comment = commentText.value.trim();
        const csrfToken = document.querySelector('meta[name="csrf-token"]').getAttribute('content');

        // ボタンを無効化して重複実行を防ぐ
        saveCommentBtn.disabled = true;
        saveCommentBtn.textContent = '保存中...';

        //console.log('コメント保存開始:', { jobId: currentJobId, comment: comment });

        fetch(`/favorites/${currentJobId}/comment`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': csrfToken,
                'Accept': 'application/json',
                'X-Requested-With': 'XMLHttpRequest'
            },
            body: JSON.stringify({ comment })
        })
        .then(response => {
            //console.log('レスポンス受信:', { status: response.status, ok: response.ok });

            if (!response.ok) {
                // エラーレスポンスの詳細を取得
                return response.text().then(text => {
                    let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
                    try {
                        const errorData = JSON.parse(text);
                        errorMessage = errorData.message || errorMessage;
                    } catch (e) {
                        // JSONパースに失敗した場合はHTMLエラーページの可能性
                        if (text.includes('<html>')) {
                            errorMessage = 'サーバーエラーが発生しました';
                        }
                    }
                    throw new Error(errorMessage);
                });
            }
            return response.json();
        })
        .then(data => {
            //console.log('JSON解析完了:', data);

            if (data.success) {
                updateCommentDisplay(currentJobId, data);

                // モーダルを閉じて通知を表示
                closeModal();
                showToast(data.message);
            } else {
                throw new Error(data.message || 'コメントの保存に失敗しました');
            }
        })
        .catch(error => {
            console.error('エラー詳細:', error);
            showToast('エラーが発生しました: ' + error.message, 'error');
        })
        .finally(() => {
            // ボタンを元に戻す
            saveCommentBtn.disabled = false;
            saveCommentBtn.textContent = '保存する';
        });j
    });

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
