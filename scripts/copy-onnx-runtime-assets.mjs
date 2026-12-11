import { copyFileSync, mkdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const packageRoot = resolve(projectRoot, "node_modules/onnxruntime-web");
const packageJson = JSON.parse(readFileSync(resolve(packageRoot, "package.json"), "utf8"));
const sourceDirectory = resolve(packageRoot, "dist");
const destinationDirectory = resolve(projectRoot, "public/onnxruntime");
const runtimeFiles = ["ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"];

rmSync(destinationDirectory, { recursive: true, force: true });
mkdirSync(destinationDirectory, { recursive: true });

for (const filename of runtimeFiles) {
  const source = resolve(sourceDirectory, filename);
  const destination = resolve(destinationDirectory, filename);
  copyFileSync(source, destination);
  console.log(`Copied ONNX Runtime Web ${packageJson.version}: ${filename} (${statSync(destination).size} bytes)`);
}
