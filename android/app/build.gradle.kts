plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
}

abstract class BundleWebAssetsTask : DefaultTask() {
    @get:InputDirectory
    @get:PathSensitive(PathSensitivity.RELATIVE)
    abstract val webExportDirectory: DirectoryProperty

    @get:OutputDirectory
    abstract val outputDirectory: DirectoryProperty

    @TaskAction
    fun copyStaticExport() {
        val exportDirectory = webExportDirectory.get().asFile
        if (!exportDirectory.resolve("editor.html").isFile) {
            throw GradleException("Next static export is missing out/editor.html")
        }
        val destination = outputDirectory.get().dir("web").asFile
        project.delete(destination)
        project.copy {
            from(exportDirectory)
            exclude("**/*.map")
            // ONNX Runtime Web is explicitly loaded from /onnxruntime; this is Next's unused hashed duplicate.
            exclude("_next/static/media/ort-wasm-simd-threaded.*.wasm")
            into(destination)
        }
    }
}

val webRepoDir = rootProject.projectDir.parentFile
val webExportDir = webRepoDir.resolve("out")
val bundledWebAssetsDir = layout.buildDirectory.dir("generated/bundledWebAssets")

val buildBundledWebEditor = tasks.register<Exec>("buildBundledWebEditor") {
    workingDir(webRepoDir)
    commandLine("npm", "run", "build")
    inputs.file(webRepoDir.resolve("package.json"))
    inputs.file(webRepoDir.resolve("package-lock.json"))
    inputs.file(webRepoDir.resolve("next.config.ts"))
    inputs.files(fileTree(webRepoDir.resolve("src")))
    inputs.files(fileTree(webRepoDir.resolve("public")))
    inputs.files(fileTree(webRepoDir.resolve("scripts")))
    outputs.dir(webExportDir)
}

val packageBundledWebEditor = tasks.register<BundleWebAssetsTask>("packageBundledWebEditor") {
    dependsOn(buildBundledWebEditor)
    webExportDirectory.set(layout.dir(providers.provider { webExportDir }))
    outputDirectory.set(bundledWebAssetsDir)
}

android {
    namespace = "com.bdstudios.editor"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.bdstudios.editor"
        minSdk = 26
        targetSdk = 36
        versionCode = 38
        versionName = "3.4.4"
        ndk {
            abiFilters += setOf("arm64-v8a", "armeabi-v7a")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        compose = true
    }

    // Android's default asset ignore pattern drops every underscore-prefixed directory,
    // which would omit the Next.js runtime chunks required by the static export.
    androidResources {
        ignoreAssetsPattern = "!.svn:!.git:!.ds_store:!*.scc:.*:!CVS:!thumbs.db:!picasa.ini:!*~"
    }

}

dependencies {
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.ui.graphics)
    implementation(libs.androidx.compose.ui.tooling.preview)
    implementation(libs.androidx.compose.foundation)
    implementation(libs.androidx.compose.material3)
    implementation(libs.kotlinx.coroutines.android)

    implementation(libs.androidx.webkit)

    debugImplementation(libs.androidx.compose.ui.tooling)
    testImplementation(libs.junit)
}

androidComponents.onVariants { variant ->
    variant.sources.assets?.addGeneratedSourceDirectory(packageBundledWebEditor) { task -> task.outputDirectory }
}
