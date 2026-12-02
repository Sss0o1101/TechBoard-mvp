<?php

namespace App\Http\Requests;

use App\Models\JobListing;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class JobListingSearchRequest extends FormRequest
{
    /**
     * 入力エラーのときの戻り先（条件なしの求人一覧）
     *
     * 標準の「直前のページに戻す」動きだと、URL を直接入力した場合に
     * 戻り先が決まらないため、戻り先を固定している。
     */
    protected $redirectRoute = 'jobs.index';

    /**
     * 求人一覧は誰でも見られるので、常に許可する
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * 検索条件の入力ルール
     *
     * 検索フォームの「未選択」は空文字で送られ、Laravel が null に変換する。
     * そのため、すべての項目に nullable が必要（無いと未選択でエラーになる）。
     *
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'keyword' => ['nullable', 'string', 'max:100'],
            'prefecture_id' => ['nullable', 'integer', 'min:1'],
            'job_type_id' => ['nullable', 'integer', 'min:1'],
            'technology_id' => ['nullable', 'integer', 'min:1'],
            'industry_id' => ['nullable', 'integer', 'min:1'],
            'is_inexperienced_ok' => ['nullable', 'in:yes,no'],
            'is_remote_ok' => ['nullable', 'in:yes,no'],
            'employment_type' => ['nullable', Rule::in(JobListing::EMPLOYMENT_TYPES)],
            // 給与は万円単位。DB の integer 型（約21億まで）を超えるとエラーになるため上限を設ける
            'min_salary' => ['nullable', 'integer', 'min:0', 'max:100000'],
            'max_salary' => ['nullable', 'integer', 'min:0', 'max:100000'],
        ];
    }

    /**
     * エラーメッセージに表示する項目名（検索フォームの表示と合わせる）
     *
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'keyword' => 'キーワード',
            'prefecture_id' => '地域/勤務地',
            'job_type_id' => '職種',
            'technology_id' => '技術スタック',
            'industry_id' => '業界',
            'is_inexperienced_ok' => '未経験',
            'is_remote_ok' => 'リモートワーク',
            'employment_type' => '雇用形態',
            'min_salary' => '最低給与',
            'max_salary' => '最高給与',
        ];
    }
}
