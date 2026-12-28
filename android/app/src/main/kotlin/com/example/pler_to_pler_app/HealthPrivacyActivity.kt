package com.p2pfittech.ai

import android.app.Activity
import android.os.Bundle
import android.widget.ScrollView
import android.widget.TextView

class HealthPrivacyActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        title = "P2P FitTech AI"
        val margin = (24 * resources.displayMetrics.density).toInt()
        val policy = TextView(this).apply {
            setPadding(margin, margin * 2, margin, margin * 2)
            textSize = 17f
            text = """
                Health Connect privacy

                When you tap Read today, P2P reads today's step total and latest heart rate from Health Connect to display them on this phone. Readings may come from multiple apps.

                This view keeps readings in memory while open. It does not upload them, write to Health Connect, or collect data in the background.

                You can change or revoke access in Health Connect under App permissions. This does not remove records from the apps that created them.
            """.trimIndent()
        }
        setContentView(ScrollView(this).apply { addView(policy) })
    }
}
