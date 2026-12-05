<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * お気に入りのメモ（comment）を保存するときの入力チェック。
 */
class FavoriteCommentRequest extends FormRequest
{
    /**
     * このリクエストを実行してよいか。
     * ログイン済みかどうかは、ルート側の auth ミドルウェアが先に確認している。
     * （artisan の雛形は false を返すので、true に直す必要がある）
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * 入力チェックのルール。
     * 空のフォーム欄は null になって届くため、nullable を付けている。
     */
    public function rules(): array
    {
        return [
            'comment' => ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * エラーメッセージ内の項目名を日本語にする。
     * これが無いと「commentは、1000文字以下で指定してください。」と英語のまま出る。
     */
    public function attributes(): array
    {
        return [
            'comment' => 'メモ',
        ];
    }
}
