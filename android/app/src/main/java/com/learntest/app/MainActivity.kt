package com.learntest.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.learntest.app.ui.LearnTestApp
import com.learntest.app.ui.theme.LearnAndTestTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            LearnAndTestTheme {
                LearnTestApp()
            }
        }
    }
}
