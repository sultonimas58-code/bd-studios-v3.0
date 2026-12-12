package com.bdstudios.editor

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bdstudios.editor.ui.BundledWebScreen

private enum class AppPage { HOME, SETTINGS, EDITOR }

private val Ink = Color(0xFF08080A)
private val Panel = Color(0xFF15151A)
private val Accent = Color(0xFFB76CFF)
private val AccentBlue = Color(0xFF70D6FF)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = android.graphics.Color.BLACK
        window.navigationBarColor = android.graphics.Color.BLACK
        setContent { BDStudiosApp() }
    }
}

@Composable
private fun BDStudiosApp() {
    var page by rememberSaveable { mutableStateOf(AppPage.HOME.name) }
    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = Accent,
            secondary = AccentBlue,
            background = Ink,
            surface = Panel,
            onBackground = Color.White,
            onSurface = Color.White
        )
    ) {
        Surface(Modifier.fillMaxSize(), color = Ink) {
            when (AppPage.valueOf(page)) {
                AppPage.HOME -> HomeScreen(
                    onSettings = { page = AppPage.SETTINGS.name },
                    onStart = { page = AppPage.EDITOR.name }
                )
                AppPage.SETTINGS -> BundledWebScreen(
                    startPath = "/setting",
                    onBack = { page = AppPage.HOME.name }
                )
                AppPage.EDITOR -> BundledWebScreen(
                    startPath = "/editor",
                    onBack = { page = AppPage.HOME.name }
                )
            }
        }
    }
}

@Composable
private fun HomeScreen(
    onSettings: () -> Unit,
    onStart: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 20.dp, vertical = 18.dp),
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Image(
                    painter = painterResource(R.drawable.bd_studios_logo),
                    contentDescription = "Logo BD Studios",
                    modifier = Modifier.size(42.dp).clip(CircleShape),
                    contentScale = ContentScale.Crop
                )
                Spacer(Modifier.width(10.dp))
                Column {
                    Text("BD Studios", color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.Bold)
                    Text("v3.4.4", color = AccentBlue, fontSize = 12.sp)
                }
            }
            Button(
                onClick = onSettings,
                colors = ButtonDefaults.buttonColors(containerColor = Panel, contentColor = Color.White),
                shape = RoundedCornerShape(14.dp)
            ) {
                Text("⚙  Setting", fontWeight = FontWeight.SemiBold)
            }
        }
        Button(
            onClick = onStart,
            modifier = Modifier.fillMaxWidth().height(62.dp),
            shape = RoundedCornerShape(20.dp),
            colors = ButtonDefaults.buttonColors(containerColor = Accent, contentColor = Color.White)
        ) {
            Text("MULAI", fontWeight = FontWeight.ExtraBold, fontSize = 17.sp, letterSpacing = 1.2.sp)
        }
    }
}
