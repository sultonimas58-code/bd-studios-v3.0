package com.bdstudios.editor

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bdstudios.editor.ui.WebEditorScreen

private enum class AppPage { HOME, SETTINGS, EDITOR }

private val Ink = Color(0xFF08080A)
private val Panel = Color(0xFF15151A)
private val PanelLight = Color(0xFFF0F0F4)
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
    var darkMode by rememberSaveable { mutableStateOf(true) }
    var language by rememberSaveable { mutableStateOf("Indonesia") }
    val isDark = darkMode
    val background = if (isDark) Ink else Color(0xFFF8F7FB)
    val card = if (isDark) Panel else PanelLight
    val foreground = if (isDark) Color.White else Color(0xFF19151E)
    val muted = if (isDark) Color(0xFFB6B2BD) else Color(0xFF655E6C)

    MaterialTheme(
        colorScheme = if (isDark) darkColorScheme(
            primary = Accent,
            secondary = AccentBlue,
            background = background,
            surface = card,
            onBackground = foreground,
            onSurface = foreground
        ) else lightColorScheme(
            primary = Color(0xFF7628B7),
            secondary = Color(0xFF006F91),
            background = background,
            surface = card,
            onBackground = foreground,
            onSurface = foreground
        )
    ) {
        Surface(Modifier.fillMaxSize(), color = background) {
            val current = AppPage.valueOf(page)
            BackHandler(enabled = current != AppPage.HOME) {
                page = when (current) {
                    AppPage.EDITOR, AppPage.SETTINGS -> AppPage.HOME.name
                    AppPage.HOME -> AppPage.HOME.name
                }
            }
            when (current) {
                AppPage.HOME -> HomeScreen(
                    isDark = isDark,
                    isEnglish = language == "English",
                    card = card,
                    foreground = foreground,
                    onSettings = { page = AppPage.SETTINGS.name },
                    onStart = { page = AppPage.EDITOR.name }
                )
                AppPage.SETTINGS -> SettingsScreen(
                    isDark = isDark,
                    card = card,
                    foreground = foreground,
                    muted = muted,
                    language = language,
                    onLanguage = { language = it },
                    onDarkMode = { darkMode = it },
                    onBack = { page = AppPage.HOME.name }
                )
                AppPage.EDITOR -> WebEditorScreen(
                    isDark = isDark,
                    isEnglish = language == "English",
                    onBack = { page = AppPage.HOME.name }
                )
            }
        }
    }
}

@Composable
private fun HomeScreen(
    isDark: Boolean,
    isEnglish: Boolean,
    card: Color,
    foreground: Color,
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
                    modifier = Modifier
                        .size(42.dp)
                        .clip(CircleShape),
                    contentScale = ContentScale.Crop
                )
                Spacer(Modifier.width(10.dp))
                Column {
                    Text("BD Studios", color = foreground, fontSize = 19.sp, fontWeight = FontWeight.Bold)
                    Text("v3.4.3", color = if (isDark) AccentBlue else Color(0xFF006F91), fontSize = 12.sp)
                }
            }
            Button(
                onClick = onSettings,
                colors = ButtonDefaults.buttonColors(containerColor = card, contentColor = foreground),
                shape = RoundedCornerShape(14.dp)
            ) {
                Text(if (isEnglish) "⚙  Settings" else "⚙  Setting", fontWeight = FontWeight.SemiBold)
            }
        }
        Button(
            onClick = onStart,
            modifier = Modifier
                .fillMaxWidth()
                .height(62.dp),
            shape = RoundedCornerShape(20.dp),
            colors = ButtonDefaults.buttonColors(containerColor = Accent, contentColor = Color.White)
        ) {
            Text(if (isEnglish) "START" else "MULAI", fontWeight = FontWeight.ExtraBold, fontSize = 17.sp, letterSpacing = 1.2.sp)
        }
    }
}

@Composable
private fun SettingsScreen(
    isDark: Boolean,
    card: Color,
    foreground: Color,
    muted: Color,
    language: String,
    onLanguage: (String) -> Unit,
    onDarkMode: (Boolean) -> Unit,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val accent = if (isDark) Accent else Color(0xFF7628B7)
    val isEnglish = language == "English"
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 18.dp, vertical = 16.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Button(
                onClick = onBack,
                colors = ButtonDefaults.buttonColors(containerColor = card, contentColor = foreground),
                shape = RoundedCornerShape(14.dp)
            ) { Text(if (isEnglish) "‹  Back" else "‹  Kembali", fontWeight = FontWeight.SemiBold) }
            Spacer(Modifier.width(14.dp))
            Text(if (isEnglish) "Settings" else "Pengaturan", fontSize = 22.sp, fontWeight = FontWeight.Bold, color = foreground)
        }
        Spacer(Modifier.height(22.dp))
        SettingsSection(title = if (isEnglish) "Preferences" else "Preferensi", card = card, foreground = foreground) {
            Text(if (isEnglish) "Language" else "Bahasa / Language", color = foreground, fontWeight = FontWeight.SemiBold)
            Spacer(Modifier.height(10.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                ChoiceButton("Indonesia", language == "Indonesia", accent, foreground) { onLanguage("Indonesia") }
                ChoiceButton("English", language == "English", accent, foreground) { onLanguage("English") }
            }
            Spacer(Modifier.height(18.dp))
            Text(if (isEnglish) "Appearance" else "Tampilan", color = foreground, fontWeight = FontWeight.SemiBold)
            Spacer(Modifier.height(10.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                ChoiceButton(if (isEnglish) "Dark" else "Gelap", isDark, accent, foreground) { onDarkMode(true) }
                ChoiceButton(if (isEnglish) "Light" else "Terang", !isDark, accent, foreground) { onDarkMode(false) }
            }
        }
        Spacer(Modifier.height(14.dp))
        SettingsSection(title = if (isEnglish) "About the app" else "Tentang aplikasi", card = card, foreground = foreground) {
            Text("BD Studios v3.4.3", color = foreground, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(6.dp))
            Text(
                if (isEnglish) "A hybrid app: home and settings are native Android, while the editor page and its web assets are built from this repository and bundled inside the APK. The editor does not load its page or processing assets from Vercel." else "Aplikasi hybrid: Beranda dan Settings memakai Android native, sedangkan halaman Editor beserta aset web-nya dibangun dari repo ini dan dibundel di dalam APK. Editor tidak mengambil halaman atau aset pemrosesannya dari Vercel.",
                color = muted,
                lineHeight = 20.sp
            )
            Spacer(Modifier.height(10.dp))
            Text(if (isEnglish) "Video processing happens in the WebView on this device; media is not uploaded to the app server. Export files are saved to Downloads." else "Pemrosesan video berlangsung di WebView pada perangkat ini; media tidak diunggah ke server aplikasi. Hasil ekspor disimpan ke folder Download.", color = muted, lineHeight = 20.sp)
            Spacer(Modifier.height(10.dp))
            Text(
                if (isEnglish) "The editor and video processing work from bundled local assets without an internet connection. Keep the app open while rendering and download the finished file promptly; exports are not stored on a server." else "Editor dan pemrosesan video memakai aset lokal di APK, tanpa koneksi internet. Biarkan aplikasi tetap terbuka selama rendering dan segera unduh hasilnya; ekspor tidak disimpan di server.",
                color = muted,
                lineHeight = 20.sp
            )
            Spacer(Modifier.height(10.dp))
            Text(if (isEnglish) "Creator: Bang D’Jack" else "Kreator: Bang D’Jack", color = foreground, fontWeight = FontWeight.SemiBold)
            Text(if (isEnglish) "Legal name: Muhammad Zakaria Sultoni" else "Nama legal: Muhammad Zakaria Sultoni", color = muted)
            Text("BD Studios Blitar", color = muted)
        }
        Spacer(Modifier.height(14.dp))
        SettingsSection(title = "Contact Us", card = card, foreground = foreground) {
            Text("Instagram", color = muted)
            Button(
                onClick = {
                    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://www.instagram.com/bangdjack.real/"))
                    runCatching { context.startActivity(intent) }
                },
                colors = ButtonDefaults.buttonColors(containerColor = accent, contentColor = Color.White),
                shape = RoundedCornerShape(14.dp)
            ) { Text("@bangdjack.real", fontWeight = FontWeight.Bold) }
        }
        Spacer(Modifier.height(24.dp))
    }
}

@Composable
private fun SettingsSection(
    title: String,
    card: Color,
    foreground: Color,
    content: @Composable () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .background(card)
            .padding(16.dp)
    ) {
        Text(title, color = foreground, fontSize = 17.sp, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(14.dp))
        content()
    }
}

@Composable
private fun ChoiceButton(
    text: String,
    selected: Boolean,
    accent: Color,
    foreground: Color,
    onClick: () -> Unit
) {
    Button(
        onClick = onClick,
        colors = ButtonDefaults.buttonColors(
            containerColor = if (selected) accent else Color.Transparent,
            contentColor = if (selected) Color.White else foreground
        ),
        shape = RoundedCornerShape(13.dp)
    ) { Text(text) }
}
