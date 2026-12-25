package com.maximasoft.windowhoops;

import android.app.Activity;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;

import com.google.android.gms.games.PlayGames;
import com.google.android.gms.games.PlayGamesSdk;
import com.google.android.gms.tasks.Task;

/**
 * Google Play Games: one leaderboard (Night Shift) and the achievements.
 * The game works the same without it; every call is skipped while the ids are missing or the player is signed out.
 */
final class PlayGamesManager {
    interface Listener { void onSignIn(boolean in); }

    private static final int RC_GAMES = 9101;
    private final Activity act;
    private final Listener listener;
    private boolean signedIn;

    PlayGamesManager(Activity act, Listener listener) { this.act = act; this.listener = listener; }

    boolean configured() { return !act.getString(R.string.game_services_project_id).trim().isEmpty(); }

    boolean isSignedIn() { return signedIn; }

    /** The SDK signs returning players in by itself; this only asks for the result. */
    void start() {
        if (!configured()) return;
        PlayGamesSdk.initialize(act.getApplicationContext());
        refresh();
    }

    void refresh() {
        if (!configured()) return;
        PlayGames.getGamesSignInClient(act).isAuthenticated().addOnCompleteListener(t -> {
            boolean in = t.isSuccessful() && t.getResult().isAuthenticated();
            if (in != signedIn) { signedIn = in; listener.onSignIn(in); }
        });
    }

    void submit(long score) {
        if (signedIn && score > 0) PlayGames.getLeaderboardsClient(act).submitScore(act.getString(R.string.leaderboard_night_shift), score);
    }

    /** key = name after "achievement_" in games_ids.xml; steps > 0 for the incremental ones. */
    void achieve(String key, int steps) {
        if (!signedIn) return;
        String id = idOf(key);
        if (id == null) return;
        if (steps > 0) PlayGames.getAchievementsClient(act).setSteps(id, steps);
        else PlayGames.getAchievementsClient(act).unlock(id);
    }

    private String idOf(String key) {
        int r;
        switch (key) {
            case "first_basket": r = R.string.achievement_first_basket; break;
            case "on_fire": r = R.string.achievement_on_fire; break;
            case "unstoppable": r = R.string.achievement_unstoppable; break;
            case "bank_shot": r = R.string.achievement_bank_shot; break;
            case "curveball": r = R.string.achievement_curveball; break;
            case "no_misses": r = R.string.achievement_no_misses; break;
            case "act_one": r = R.string.achievement_act_one; break;
            case "vault": r = R.string.achievement_vault; break;
            case "night_owl": r = R.string.achievement_night_owl; break;
            case "legend": r = R.string.achievement_legend; break;
            default: return null;
        }
        String id = act.getString(r);
        return id.isEmpty() ? null : id;
    }

    void showLeaderboard() { open(true); }

    void showAchievements() { open(false); }

    private void open(boolean board) {
        if (!configured()) return;
        if (signedIn) { show(board); return; }
        // without an up-to-date Play Store the request may never answer: tell the player instead of staying silent
        final boolean[] answered = {false};
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            if (!answered[0] && act.hasWindowFocus()) listener.onSignIn(false);
        }, 5000);
        PlayGames.getGamesSignInClient(act).signIn().addOnCompleteListener(t -> {
            answered[0] = true;
            boolean in = t.isSuccessful() && t.getResult().isAuthenticated();
            boolean changed = in != signedIn;
            signedIn = in;
            if (changed || !in) listener.onSignIn(in);
            if (in) show(board);
        });
    }

    private void show(boolean board) {
        Task<Intent> t = board
                ? PlayGames.getLeaderboardsClient(act).getLeaderboardIntent(act.getString(R.string.leaderboard_night_shift))
                : PlayGames.getAchievementsClient(act).getAchievementsIntent();
        t.addOnSuccessListener(i -> { if (!act.isFinishing() && !act.isDestroyed()) act.startActivityForResult(i, RC_GAMES); });
    }
}
