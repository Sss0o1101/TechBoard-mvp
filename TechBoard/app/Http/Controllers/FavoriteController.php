<?php

namespace App\Http\Controllers;

use App\Models\JobListing;
use App\Models\Favorite;
use App\Models\User;
use App\Http\Requests\FavoriteCommentRequest;
use Illuminate\Support\Facades\Auth;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\View\View;

class FavoriteController extends Controller
{
    /**
     * お気に入り一覧を表示
     */
    public function index(): View
    {
        // ログインユーザーのお気に入り一覧を取得
        /** @var User $user */
        $user = Auth::user();
        $favorites = $user->favorites()
            ->with(['jobListing' => function($query) {
                $query->with(['jobType', 'prefecture', 'technologies', 'industry']);
            }])
            ->latest() // 新しい順に並べ替え
            ->paginate(10);

        return view('favorites.index', compact('favorites'));
    }

    /**
     * お気に入りに追加
     */
    public function store(JobListing $jobListing): RedirectResponse
    {
        /** @var User $user */
        $user = Auth::user();

        // お気に入りに追加（既にあれば、そのレコードを取得するだけ）
        $favorite = $user->favorites()->firstOrCreate([
            'job_listing_id' => $jobListing->id,
        ]);

        // 既に登録済みだった場合
        if (! $favorite->wasRecentlyCreated) {
            return back()->with('info', 'この求人は既にお気に入りに登録されています');
        }

        return back()->with('success', '求人をお気に入りに追加しました');
    }

    /**
     * お気に入りから削除
     */
    public function destroy(JobListing $jobListing): RedirectResponse
    {
        /** @var User $user */
        $user = Auth::user();
        // お気に入りから削除
        $user->favorites()
            ->where('job_listing_id', $jobListing->id)
            ->delete();

        return back()->with('success', '求人をお気に入りから削除しました');
    }

    /**
     * お気に入りコメントの更新（Ajax処理）
     */
    public function updateComment(FavoriteCommentRequest $request, JobListing $jobListing)
    {
        // 入力チェックは FavoriteCommentRequest が先に行う（NG ならここには来ない）

        /** @var User $user */
        $user = Auth::user();
        // お気に入り情報を取得
        $favorite = $user->favorites()
            ->where('job_listing_id', $jobListing->id)
            ->first();

        if (!$favorite) {
            return response()->json([
                'success' => false,
                'message' => 'お気に入りが見つかりません',
            ], 404);
        }

        // コメントの有無を確認
        $hadComment = !is_null($favorite->comment);
        $hasNewComment = !is_null($request->comment) && trim($request->comment) !== '';

        // コメントがある場合は更新、ない場合は削除
        if ($hasNewComment) {
            $favorite->update([
                'comment' => $request->comment,
                'commented_at' => now(), // コメント日時を更新
            ]);
            $message = 'コメントを保存しました';
        } else {
            $favorite->update([
                'comment' => null,
                'commented_at' => null, // コメント日時をクリア
            ]);
            $message = 'コメントを削除しました';
        }

        // JSON リクエストの場合はJSON形式で返す（fetch APIからのリクエストも含む）
        if ($request->expectsJson() || $request->isJson() || $request->ajax()) {
            return response()->json([
                'success' => true,
                'message' => $message,
                'favorite' => $favorite,
                'had_comment' => $hadComment,
                'has_comment' => $hasNewComment,
            ]);
        }

        // 通常のフォーム送信の場合はリダイレクト
        return back()->with('success', $message);
    }

    /**
     * お気に入りのメモを削除（Ajax処理）
     * お気に入り自体は残し、メモとメモの日時だけを空にする
     */
    public function destroyComment(JobListing $jobListing): JsonResponse
    {
        /** @var User $user */
        $user = Auth::user();

        // お気に入り情報を取得
        $favorite = $user->favorites()
            ->where('job_listing_id', $jobListing->id)
            ->first();

        if (! $favorite) {
            return response()->json([
                'success' => false,
                'message' => 'お気に入りが見つかりません',
            ], 404);
        }

        // すでにメモが無い場合（別のタブで削除済みなど）は、何も変えずにそう知らせる
        if (is_null($favorite->comment)) {
            return response()->json([
                'success' => true,
                'message' => 'メモは既に削除されています',
            ]);
        }

        $favorite->update([
            'comment' => null,
            'commented_at' => null,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'メモを削除しました',
        ]);
    }
}
