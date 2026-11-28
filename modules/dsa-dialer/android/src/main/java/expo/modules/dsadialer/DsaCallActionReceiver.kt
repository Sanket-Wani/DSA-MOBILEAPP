package expo.modules.dsadialer

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.telecom.Call
import android.telecom.VideoProfile

/** Handles the Answer / Decline / Hang up buttons of the call notification. */
class DsaCallActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val call = DsaInCallService.current ?: return
    when (intent.action) {
      ACTION_ANSWER -> call.answer(VideoProfile.STATE_AUDIO_ONLY)
      ACTION_DECLINE ->
        if (call.state == Call.STATE_RINGING) call.reject(false, null) else call.disconnect()
      ACTION_HANGUP -> call.disconnect()
    }
  }

  companion object {
    const val ACTION_ANSWER = "expo.modules.dsadialer.ANSWER"
    const val ACTION_DECLINE = "expo.modules.dsadialer.DECLINE"
    const val ACTION_HANGUP = "expo.modules.dsadialer.HANGUP"
  }
}
