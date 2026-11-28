package expo.modules.dsadialer

import android.app.Activity
import android.app.role.RoleManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.telecom.PhoneAccount
import android.telecom.PhoneAccountHandle
import android.telecom.TelecomManager
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val ROLE_REQUEST_CODE = 4102

/** Only digits with an optional leading +; blocks USSD (* and #) and other dial strings. */
private val NUMBER_PATTERN = Regex("^\\+?[0-9]{3,15}$")

/**
 * Bridge between JavaScript and Android telephony: default-phone-app role, SIM list, placing a
 * call, hanging up, and call-state events. Everything else (UI, state, logs) stays in TypeScript.
 */
class DsaDialerModule : Module() {
  private var rolePromise: Promise? = null

  private val context: Context
    get() = appContext.reactContext ?: throw CodedException("ERR_NO_CONTEXT", "No React context", null)
  private val telecom: TelecomManager
    get() = context.getSystemService(Context.TELECOM_SERVICE) as TelecomManager

  override fun definition() = ModuleDefinition {
    Name("DsaDialer")
    Events("onCallState")

    OnCreate {
      DsaInCallService.listener = { state, connectedAt, outgoing ->
        sendEvent(
          "onCallState",
          mapOf("state" to state, "connectedAtMs" to connectedAt.toDouble(), "outgoing" to outgoing),
        )
      }
    }
    OnDestroy { DsaInCallService.listener = null }

    Function("isDefaultDialer") { isDefaultDialer() }

    AsyncFunction("requestDefaultDialer") { promise: Promise ->
      if (isDefaultDialer()) {
        promise.resolve(true)
        return@AsyncFunction
      }
      val activity = appContext.currentActivity
        ?: throw CodedException("ERR_NO_ACTIVITY", "No foreground activity", null)
      rolePromise = promise
      val intent: Intent =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          (context.getSystemService(Context.ROLE_SERVICE) as RoleManager)
            .createRequestRoleIntent(RoleManager.ROLE_DIALER)
        } else {
          Intent(TelecomManager.ACTION_CHANGE_DEFAULT_DIALER)
            .putExtra(TelecomManager.EXTRA_CHANGE_DEFAULT_DIALER_PACKAGE_NAME, context.packageName)
        }
      activity.startActivityForResult(intent, ROLE_REQUEST_CODE)
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode == ROLE_REQUEST_CODE) {
        rolePromise?.resolve(payload.resultCode == Activity.RESULT_OK && isDefaultDialer())
        rolePromise = null
      }
    }

    // Needs READ_PHONE_STATE (requested from JavaScript before this is called).
    AsyncFunction("listSims") {
      simAccounts().mapIndexed { index, (handle, account) ->
        mapOf(
          "id" to handleId(handle),
          "label" to (account.label?.toString() ?: "SIM ${index + 1}"),
          "slot" to index + 1,
        )
      }
    }

    // Needs CALL_PHONE. The number is used for this call only and is never stored or logged.
    AsyncFunction("placeCall") { number: String, simId: String? ->
      if (!NUMBER_PATTERN.matches(number)) {
        throw CodedException("ERR_BAD_NUMBER", "Not a dialable number", null)
      }
      val extras = Bundle()
      if (simId != null) {
        val handle = simAccounts().map { it.first }.firstOrNull { handleId(it) == simId }
          ?: throw CodedException("ERR_NO_SIM", "That SIM is not available", null)
        extras.putParcelable(TelecomManager.EXTRA_PHONE_ACCOUNT_HANDLE, handle)
      }
      telecom.placeCall(Uri.fromParts("tel", number, null), extras)
    }

    Function("hangUp") { DsaInCallService.current?.disconnect() }
  }

  private fun isDefaultDialer(): Boolean =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      (context.getSystemService(Context.ROLE_SERVICE) as RoleManager)
        .isRoleHeld(RoleManager.ROLE_DIALER)
    } else {
      telecom.defaultDialerPackage == context.packageName
    }

  private fun simAccounts(): List<Pair<PhoneAccountHandle, PhoneAccount>> =
    telecom.callCapablePhoneAccounts.mapNotNull { handle ->
      telecom.getPhoneAccount(handle)
        ?.takeIf { it.hasCapabilities(PhoneAccount.CAPABILITY_SIM_SUBSCRIPTION) }
        ?.let { handle to it }
    }

  private fun handleId(handle: PhoneAccountHandle) =
    "${handle.componentName.flattenToString()}|${handle.id}"
}
