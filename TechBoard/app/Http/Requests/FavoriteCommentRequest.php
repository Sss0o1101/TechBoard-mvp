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
     * 空のメモは保存できない（required）。メモを消すときは、削除専用の destroyComment を使う。
     * 空欄や空白だけの入力は、Laravel が null に変えてから渡してくるので、required で弾ける。
     */
    public function rules(): array
    {
        return [
            'comment' => ['required', 'string', 'max:1000'],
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

    /**
     * 空で保存しようとしたときのメッセージ。
     * 標準の文言（「メモは必ず指定してください。」）より、何をすればよいかが分かるようにする。
     */
    public function messages(): array
    {
        return [
            'comment.required' => 'メモを入力してください。',
        ];
    }
}
