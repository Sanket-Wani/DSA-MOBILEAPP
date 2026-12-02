package expo.modules.dsarecorder.recorder

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities

/**
 * Whether the phone is on a Wi-Fi network: Wireless debugging runs only on one, so a start needs it.
 * The single copy of the check (upstream's `NetworkRevive.onWifi`, taken without the rest of that
 * class, which is the R3 revive-on-Wi-Fi watch: PATCHES.md, app side #2).
 */
internal object Wifi {
    /** Unreadable counts as yes: refusing to try on a guess would only stop a start that might work. */
    fun on(context: Context): Boolean = runCatching {
        val cm = context.getSystemService(ConnectivityManager::class.java) ?: return true
        wifiNetwork(cm) != null
    }.getOrDefault(true)

    /** The Wi-Fi network the phone has joined, default or not - not a VPN over it, which carries its transports. */
    @Suppress("DEPRECATION") // allNetworks: its replacement is a callback, and this is asked in passing
    private fun wifiNetwork(cm: ConnectivityManager): Network? = cm.allNetworks.firstOrNull { network ->
        cm.getNetworkCapabilities(network)?.let {
            it.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) && !it.hasTransport(NetworkCapabilities.TRANSPORT_VPN)
        } == true
    }
}
