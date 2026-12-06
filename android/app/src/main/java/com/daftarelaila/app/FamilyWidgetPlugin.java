package com.daftarelaila.app;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "FamilyWidget")
public class FamilyWidgetPlugin extends Plugin {

    @PluginMethod
    public void updateWidgetData(PluginCall call) {
        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(
            FamilyWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        SharedPreferences.Editor editor = prefs.edit();

        if (call.hasOption("prayerText")) {
            editor.putString(FamilyWidgetProvider.KEY_PRAYER, call.getString("prayerText"));
        }
        if (call.hasOption("weatherText")) {
            editor.putString(FamilyWidgetProvider.KEY_WEATHER, call.getString("weatherText"));
        }
        if (call.hasOption("shoppingTitle")) {
            editor.putString(FamilyWidgetProvider.KEY_SHOPPING_TITLE, call.getString("shoppingTitle"));
        }
        if (call.hasOption("shoppingItems")) {
            editor.putString(FamilyWidgetProvider.KEY_SHOPPING_ITEMS, call.getString("shoppingItems"));
        }
        editor.apply();

        FamilyWidgetProvider.updateAllWidgets(context);
        call.resolve();
    }
}
