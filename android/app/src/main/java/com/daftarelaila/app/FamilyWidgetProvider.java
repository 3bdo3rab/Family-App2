package com.daftarelaila.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

public class FamilyWidgetProvider extends AppWidgetProvider {

    public static final String PREFS_NAME = "FamilyWidgetPrefs";
    public static final String KEY_PRAYER = "prayer_text";
    public static final String KEY_WEATHER = "weather_text";
    public static final String KEY_SHOPPING_TITLE = "shopping_title";
    public static final String KEY_SHOPPING_ITEMS = "shopping_items";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }

    public static void updateAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName provider = new ComponentName(context, FamilyWidgetProvider.class);
        int[] ids = manager.getAppWidgetIds(provider);
        for (int id : ids) {
            updateAppWidget(context, manager, id);
        }
    }

    private static void updateAppWidget(
        Context context,
        AppWidgetManager appWidgetManager,
        int appWidgetId
    ) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String prayer = prefs.getString(KEY_PRAYER, "افتح التطبيق لتحديث المواقيت");
        String weather = prefs.getString(KEY_WEATHER, "🌤️ الطقس --°");
        String shoppingTitle = prefs.getString(KEY_SHOPPING_TITLE, "🛒 قائمة التسوق");
        String shoppingItems = prefs.getString(KEY_SHOPPING_ITEMS, "لا توجد أغراض مضافة");

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_family_notebook);
        views.setTextViewText(R.id.widget_prayer_text, prayer);
        views.setTextViewText(R.id.widget_weather_text, weather);
        views.setTextViewText(R.id.widget_shopping_title, shoppingTitle);
        views.setTextViewText(R.id.widget_shopping_items, shoppingItems);

        Intent intent = new Intent(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            context,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent);

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }
}
