package expo.modules.dsadialer

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Person
import android.content.Context
import android.content.Intent
import android.os.Build
import android.telecom.Call
import android.telecom.InCallService

/**
 * Owns every call on the phone while DSA is the default phone app.
 *
 * Phase P1 scope: report the state of the current call to JavaScript, and give a ringing or
 * answered incoming call a notification with Answer / Decline / Hang up, so the phone stays
 * usable. The full-screen incoming-call screen is phase P2.
 *
 * The phone number is deliberately never read here, so it can never reach a notification or log.
 */
class DsaInCallService : InCallService() {

  private val callback = object : Call.Callback() {
    override fun onStateChanged(call: Call, state: Int) = handle(call, state)
  }

  override fun onCallAdded(call: Call) {
    super.onCallAdded(call)
    current = call
    call.registerCallback(callback)
    handle(call, call.state)
  }

  override fun onCallRemoved(call: Call) {
    super.onCallRemoved(call)
    call.unregisterCallback(callback)
    cancelNotification()
    if (current === call) current = null
    emit(STATE_ENDED, 0L, outgoingFlags[call] ?: false)
    outgoingFlags.remove(call)
  }

  private fun handle(call: Call, state: Int) {
    when (state) {
      Call.STATE_NEW, Call.STATE_CONNECTING, Call.STATE_DIALING, Call.STATE_PULLING_CALL -> {
        outgoingFlags[call] = true
        emit(STATE_DIALING, 0L, true)
      }
      Call.STATE_RINGING -> {
        outgoingFlags[call] = false
        showNotification(ringing = true)
      }
      Call.STATE_ACTIVE -> {
        val outgoing = outgoingFlags[call] ?: false
        if (outgoing) cancelNotification() else showNotification(ringing = false)
        val connectedAt =
          call.details.connectTimeMillis.takeIf { it > 0 } ?: System.currentTimeMillis()
        emit(STATE_CONNECTED, connectedAt, outgoing)
      }
      Call.STATE_DISCONNECTING, Call.STATE_DISCONNECTED -> cancelNotification()
      else -> Unit
    }
  }

  // --- notification (answer / decline / hang up) ---------------------------------------------

  private fun showNotification(ringing: Boolean) {
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    manager.createNotificationChannel(
      NotificationChannel(CHANNEL_ID, "Calls", NotificationManager.IMPORTANCE_HIGH),
    )

    val answer = actionIntent(DsaCallActionReceiver.ACTION_ANSWER)
    val decline = actionIntent(DsaCallActionReceiver.ACTION_DECLINE)
    val hangUp = actionIntent(DsaCallActionReceiver.ACTION_HANGUP)

    val builder = Notification.Builder(this, CHANNEL_ID)
      .setSmallIcon(android.R.drawable.sym_call_incoming)
      .setCategory(Notification.CATEGORY_CALL)
      .setOngoing(true)
      .setOnlyAlertOnce(true)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      builder.setStyle(
        if (ringing) {
          Notification.CallStyle.forIncomingCall(
            Person.Builder().setName("Incoming call").build(),
            decline,
            answer,
          )
        } else {
          Notification.CallStyle.forOngoingCall(
            Person.Builder().setName("On call").build(),
            hangUp,
          )
        },
      )
    } else {
      builder.setContentTitle(if (ringing) "Incoming call" else "On call")
      if (ringing) {
        builder.addAction(Notification.Action.Builder(null, "Answer", answer).build())
        builder.addAction(Notification.Action.Builder(null, "Decline", decline).build())
      } else {
        builder.addAction(Notification.Action.Builder(null, "Hang up", hangUp).build())
      }
    }
    manager.notify(NOTIFICATION_ID, builder.build())
  }

  private fun cancelNotification() {
    (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(NOTIFICATION_ID)
  }

  private fun actionIntent(action: String): PendingIntent =
    PendingIntent.getBroadcast(
      this,
      action.hashCode(),
      Intent(this, DsaCallActionReceiver::class.java).setAction(action),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

  companion object {
    const val STATE_DIALING = "dialing"
    const val STATE_CONNECTED = "connected"
    const val STATE_ENDED = "ended"
    private const val CHANNEL_ID = "dsa_calls"
    private const val NOTIFICATION_ID = 4101

    @Volatile var current: Call? = null

    /** Set by the module while JavaScript is listening: (state, connectedAtMillis, outgoing). */
    @Volatile var listener: ((String, Long, Boolean) -> Unit)? = null

    private val outgoingFlags = java.util.WeakHashMap<Call, Boolean>()

    private fun emit(state: String, connectedAt: Long, outgoing: Boolean) {
      listener?.invoke(state, connectedAt, outgoing)
    }
  }
}
