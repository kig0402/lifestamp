package com.lifestamp.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class WidgetSummary(
    val todayCount: Int,
    val todayPlaces: List<String>,
    val totalCount: Int
)

class LifeStampWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (widgetId in appWidgetIds) {
            updateSingleWidget(context, appWidgetManager, widgetId)
        }
    }

    companion object {
        private const val PREFS_NAME = "lifestamp_widget_prefs"
        private const val KEY_SUMMARY_JSON = "summary_json"
        const val ACTION_OPEN_APP = "com.lifestamp.app.ACTION_WIDGET_OPEN_APP"
        const val ACTION_OPEN_STAMP = "com.lifestamp.app.ACTION_WIDGET_OPEN_STAMP"

        private fun todayIso(): String {
            return SimpleDateFormat("yyyy-MM-dd", Locale.getDefault()).format(Date())
        }

        fun saveAndRefresh(context: Context, jsonStr: String) {
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_SUMMARY_JSON, jsonStr)
                .apply()
            updateAllWidgets(context)
        }

        fun loadTodaySummary(context: Context): WidgetSummary {
            val raw = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getString(KEY_SUMMARY_JSON, null)
                ?: return WidgetSummary(0, emptyList(), 0)

            return try {
                val obj = JSONObject(raw)
                val savedDate = obj.optString("date", "")
                val totalCount = obj.optInt("totalCount", 0)
                if (savedDate != todayIso()) {
                    WidgetSummary(0, emptyList(), totalCount)
                } else {
                    val todayCount = obj.optInt("todayCount", 0)
                    val arr = obj.optJSONArray("todayPlaces")
                    val places = mutableListOf<String>()
                    if (arr != null) {
                        for (i in 0 until arr.length()) {
                            val name = arr.optString(i, "").trim()
                            if (name.isNotEmpty()) places.add(name)
                        }
                    }
                    WidgetSummary(todayCount, places, totalCount)
                }
            } catch (_: Exception) {
                WidgetSummary(0, emptyList(), 0)
            }
        }

        fun updateAllWidgets(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val component = ComponentName(context, LifeStampWidgetProvider::class.java)
            val ids = manager.getAppWidgetIds(component)
            for (id in ids) {
                updateSingleWidget(context, manager, id)
            }
        }

        private fun updateSingleWidget(
            context: Context,
            appWidgetManager: AppWidgetManager,
            appWidgetId: Int
        ) {
            val summary = loadTodaySummary(context)
            val views = RemoteViews(context.packageName, R.layout.widget_lifestamp)

            views.setTextViewText(R.id.widget_today_badge, "${summary.todayCount}건")

            val subtitle = when {
                summary.todayCount <= 0 -> "오늘 아직 찍은 스탬프가 없어요"
                summary.todayPlaces.isEmpty() -> "오늘 ${summary.todayCount}개의 스탬프를 찍었어요"
                summary.todayPlaces.size <= 2 -> summary.todayPlaces.joinToString(", ")
                else -> "${summary.todayPlaces.take(2).joinToString(", ")} 외 ${summary.todayPlaces.size - 2}곳"
            }
            views.setTextViewText(R.id.widget_today_places, subtitle)

            // Tap left summary area -> Open app (Calendar / Home)
            val openAppIntent = Intent(context, MainActivity::class.java).apply {
                action = ACTION_OPEN_APP
                putExtra("open_tab", "calendar")
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
            }
            val openAppPi = PendingIntent.getActivity(
                context,
                1001,
                openAppIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_info_area, openAppPi)

            // Tap right button -> Open directly to "스탬프 찍기" (map) tab
            val stampIntent = Intent(context, MainActivity::class.java).apply {
                action = ACTION_OPEN_STAMP
                putExtra("open_tab", "map")
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
            }
            val stampPi = PendingIntent.getActivity(
                context,
                1002,
                stampIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_stamp_btn, stampPi)

            appWidgetManager.updateAppWidget(appWidgetId, views)
        }
    }
}
