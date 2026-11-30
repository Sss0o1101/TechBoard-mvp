<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // お気に入りの追加・削除：ログインユーザーごとに1分60回まで
        RateLimiter::for('favorites', function (Request $request) {
            return Limit::perMinute(60)->by($request->user()?->id ?: $request->ip());
        });

        // メモの保存：ログインユーザーごとに1分20回まで
        RateLimiter::for('favorite-comment', function (Request $request) {
            return Limit::perMinute(20)->by($request->user()?->id ?: $request->ip());
        });

        // 会員登録：IPごとに1分10回まで
        RateLimiter::for('register', function (Request $request) {
            return Limit::perMinute(10)->by($request->ip());
        });

        // パスワード再設定メールの送信依頼：IPごとに1分6回まで
        RateLimiter::for('password-reset-link', function (Request $request) {
            return Limit::perMinute(6)->by($request->ip());
        });
    }

    public const HOME = '/jobs'; // '/dashboard'から変更
}
