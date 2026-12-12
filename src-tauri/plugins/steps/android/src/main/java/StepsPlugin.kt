package com.shelly.steps

import android.app.Activity
import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.time.TimeRangeFilter
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime

@TauriPlugin
class StepsPlugin(private val activity: Activity) : Plugin(activity) {
    private val scope = CoroutineScope(Dispatchers.IO)
    private val permissions = setOf(HealthPermission.getReadPermission(StepsRecord::class))

    private fun client(invoke: Invoke): HealthConnectClient? {
        if (HealthConnectClient.getSdkStatus(activity) != HealthConnectClient.SDK_AVAILABLE) {
            invoke.reject("Health Connect is not available on this device")
            return null
        }
        return HealthConnectClient.getOrCreate(activity)
    }

    @Command
    fun requestPermission(invoke: Invoke) {
        val client = client(invoke) ?: return
        scope.launch {
            val granted = client.permissionController.getGrantedPermissions()
            if (granted.containsAll(permissions)) {
                invoke.resolveObject(JSObject().put("granted", true))
                return@launch
            }
            val intent = PermissionController.createRequestPermissionResultContract()
                .createIntent(activity, permissions)
            // Activity result launchers must be started from the main thread.
            withContext(Dispatchers.Main) {
                startActivityForResult(invoke, intent, "permissionResult")
            }
        }
    }

    @ActivityCallback
    fun permissionResult(invoke: Invoke, result: ActivityResult) {
        val client = client(invoke) ?: return
        scope.launch {
            val granted = client.permissionController.getGrantedPermissions()
            invoke.resolveObject(JSObject().put("granted", granted.containsAll(permissions)))
        }
    }

    @Command
    fun getSteps(invoke: Invoke) {
        val client = client(invoke) ?: return
        scope.launch {
            try {
                val granted = client.permissionController.getGrantedPermissions()
                if (!granted.containsAll(permissions)) {
                    invoke.reject("Step permission not granted")
                    return@launch
                }
                val zone = ZoneId.systemDefault()
                val start = LocalDate.now(zone).atStartOfDay(zone)
                val end = ZonedDateTime.now(zone)
                val result = client.aggregate(
                    AggregateRequest(
                        metrics = setOf(StepsRecord.COUNT_TOTAL),
                        timeRangeFilter = TimeRangeFilter.between(
                            start.toLocalDateTime(), end.toLocalDateTime()
                        ),
                    )
                )
                invoke.resolveObject(
                    JSObject()
                        .put("steps", result[StepsRecord.COUNT_TOTAL] ?: 0L)
                        .put("start", start.toOffsetDateTime().toString())
                        .put("end", end.toOffsetDateTime().toString())
                        .put("source", "health-connect")
                )
            } catch (e: Exception) {
                invoke.reject(e.message ?: "Failed to read steps")
            }
        }
    }
}
