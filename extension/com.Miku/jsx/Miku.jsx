if (typeof Miku === "undefined") var Miku = {};
Miku.Utils = (function () {
function isWindows() {
return $.os.toLowerCase().indexOf("windows") !== -1;
}
function isMac() {
return !isWindows();
}
function basename(fsPath) {
var normalized = String(fsPath).replace(/\\/g, "/");
var idx = normalized.lastIndexOf("/");
return idx === -1 ? normalized : normalized.substring(idx + 1);
}
function extname(fsPath) {
var name = basename(fsPath);
var idx = name.lastIndexOf(".");
return idx === -1 ? "" : name.substring(idx + 1).toLowerCase();
}
function escapeArg(str) {
str = String(str);
if (isWindows()) {
str = str.replace(/"/g, '""');
return '"' + str + '"';
} else {
str = str.replace(/'/g, "'\\''");
return "'" + str + "'";
}
}
function sanitizeFilename(name) {
if (!name) return "untitled";
var out = String(name);
out = out.replace(/[\\\/:\*\?"<>\|]/g, "_");
out = out.replace(/[\x00-\x1F\x7F]/g, "");
out = out.replace(/\s+/g, " ");
out = out.replace(/^\s+|\s+$/g, "");
out = out.replace(/[\.\s]+$/g, "");
if (out.length === 0) out = "untitled";
var MAX_LEN = 150;
if (out.length > MAX_LEN) out = out.substring(0, MAX_LEN);
return out;
}
function readTextFile(path) {
var f = new File(path);
if (!f.exists) return null;
f.encoding = "UTF-8";
f.open("r");
var content = f.read();
f.close();
return content;
}
function writeTextFile(path, content) {
var f = new File(path);
f.encoding = "UTF-8";
f.open("w");
f.write(content);
f.close();
}
function appendTextFile(path, content) {
var f = new File(path);
f.encoding = "UTF-8";
f.open("a");
f.write(content);
f.close();
}
function fileExistsAndNotEmpty(path) {
var f = new File(path);
return f.exists && f.length > 0;
}
function formatBytes(bytes) {
if (!bytes || bytes <= 0) return "0 B";
var units = ["B", "KB", "MB", "GB"];
var i = 0;
while (bytes >= 1024 && i < units.length - 1) {
bytes /= 1024;
i++;
}
return bytes.toFixed(i === 0 ? 0 : 1) + " " + units[i];
}
function toSimpleJSON(obj) {
var lines = [];
for (var k in obj) {
if (!obj.hasOwnProperty(k)) continue;
var v = obj[k];
var t = typeof v;
lines.push(k + "\t" + t + "\t" + String(v));
}
return lines.join("\n");
}
function parseSimpleJSON(text) {
var out = {};
if (!text) return out;
var lines = text.split("\n");
for (var i = 0; i < lines.length; i++) {
var line = lines[i];
if (!line) continue;
var parts = line.split("\t");
if (parts.length < 3) continue;
var key = parts[0], type = parts[1], raw = parts.slice(2).join("\t");
if (type === "number") out[key] = parseFloat(raw);
else if (type === "boolean") out[key] = (raw === "true");
else out[key] = raw;
}
return out;
}
var logListener = null;
function setLogListener(fn) {
logListener = fn;
}
function log(message) {
var ts = new Date();
var pad = function (n) { return (n < 10 ? "0" : "") + n; };
var stamp = pad(ts.getHours()) + ":" + pad(ts.getMinutes()) + ":" + pad(ts.getSeconds());
var line = "[" + stamp + "] " + message;
if (logListener) {
try { logListener(line); } catch (e) {}
}
}
return {
isWindows: isWindows,
isMac: isMac,
basename: basename,
extname: extname,
escapeArg: escapeArg,
sanitizeFilename: sanitizeFilename,
readTextFile: readTextFile,
writeTextFile: writeTextFile,
appendTextFile: appendTextFile,
fileExistsAndNotEmpty: fileExistsAndNotEmpty,
formatBytes: formatBytes,
toSimpleJSON: toSimpleJSON,
parseSimpleJSON: parseSimpleJSON,
setLogListener: setLogListener,
log: log
};
})();
if (typeof Miku === "undefined") var Miku = {};
Miku.Config = (function () {
var dataRoot = null;
var settingsFile = null;
var defaults = null;
var current = null;
var initialized = false;
function buildDefaults(rootPath) {
return {
ytdlpPath: "",
ffmpegPath: "",
ffprobePath: "",
gallerydlPath: "",
denoPath: "",
theme: "dark",
accentColor: "#4C8DFF",
uiTint: "#A8A2D8",
uiTone: "graphite",
uiFont: "outfit",
uiRound: "14",
uiBgPath: "",
uiBgDim: "50",
uiBgBlur: "0",
uiPanel: "78",
uiFavorites: "",
uiOrder: "",
uiTabs: "",
uiTabsHidden: "",
uiThemes: "",
compFolderPath: "",
pythonPath: "",
captionsFfxPath: "",
captionsGlowFfxPath: "",
outlines: "on",
effectsFolderPath: "",
sfxFolderPath: "",
flowframeFolderPath: "",
projectFilesFolderPath: "",
overlayFolderPath: "",
downloadFolder: rootPath + "/downloads",
tempFolder: rootPath + "/.kizu_tmp",
binFolder: rootPath + "/bin",
watchdogTimeoutMs: 15 * 60 * 1000,
pollIntervalMs: 400
};
}
function init() {
if (initialized) return;
var rootPath = Folder.userData.fsName + "/Kizu";
dataRoot = new Folder(rootPath);
if (!dataRoot.exists) dataRoot.create();
settingsFile = new File(rootPath + "/kizu_settings.txt");
defaults = buildDefaults(rootPath);
initialized = true;
}
function clone(obj) {
var out = {};
for (var k in obj) if (obj.hasOwnProperty(k)) out[k] = obj[k];
return out;
}
function ensureFolder(path) {
var f = new Folder(path);
if (!f.exists) f.create();
return f;
}
function load() {
if (current) return current;
if (!initialized) init();
current = clone(defaults);
if (settingsFile.exists) {
try {
settingsFile.encoding = "UTF-8";
settingsFile.open("r");
var raw = settingsFile.read();
settingsFile.close();
var saved = Miku.Utils.parseSimpleJSON(raw);
for (var k in saved) {
if (saved.hasOwnProperty(k) && defaults.hasOwnProperty(k)) {
current[k] = saved[k];
}
}
} catch (e) {
}
}
ensureFolder(current.downloadFolder);
ensureFolder(current.tempFolder);
ensureFolder(current.binFolder);
return current;
}
function save() {
if (!current) return;
try {
settingsFile.encoding = "UTF-8";
settingsFile.open("w");
settingsFile.write(Miku.Utils.toSimpleJSON(current));
settingsFile.close();
} catch (e) {
}
}
function set(key, value) {
load();
current[key] = value;
save();
}
function get(key) {
load();
return current[key];
}
function all() {
load();
return current;
}
return {
init: init,
load: load,
save: save,
get: get,
set: set,
all: all,
getDataRoot: function () { load(); return dataRoot; }
};
})();
if (typeof Miku === "undefined") var Miku = {};
Miku.Process = (function () {
var U = Miku.Utils;
function uniqueId() {
return String(new Date().getTime()) + "_" + String(Math.floor(Math.random() * 100000));
}
function findExecutable(name, configuredPath, extraCandidates) {
if (configuredPath) {
var cf = new File(configuredPath);
if (cf.exists) return cf.fsName;
}
try {
var out;
if (U.isWindows()) {
out = system.callSystem('cmd.exe /c where ' + name + ' 2> nul');
} else {
out = system.callSystem('/bin/sh -c "command -v ' + name + ' 2>/dev/null"');
}
if (out) {
var firstLine = out.split(/\r?\n/)[0];
firstLine = firstLine.replace(/^\s+|\s+$/g, "");
if (firstLine) {
var pf = new File(firstLine);
if (pf.exists) return pf.fsName;
}
}
} catch (e) {}
var candidates = extraCandidates || [];
for (var i = 0; i < candidates.length; i++) {
var c = new File(candidates[i]);
if (c.exists) return c.fsName;
}
return null;
}
function psQuote(str) {
return "'" + String(str).replace(/'/g, "''") + "'";
}
function shQuote(str) {
return "'" + String(str).replace(/'/g, "'\\''") + "'";
}
function vbsQuote(str) {
return '"' + String(str).replace(/"/g, '""') + '"';
}
var B64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function base64Encode(bytes) {
var out = "";
var i = 0;
while (i < bytes.length) {
var b1 = bytes[i++];
var haveB2 = i < bytes.length;
var b2 = haveB2 ? bytes[i++] : 0;
var haveB3 = i < bytes.length;
var b3 = haveB3 ? bytes[i++] : 0;
out += B64_CHARS.charAt(b1 >> 2);
out += B64_CHARS.charAt(((b1 & 3) << 4) | (b2 >> 4));
out += haveB2 ? B64_CHARS.charAt(((b2 & 15) << 2) | (b3 >> 6)) : "=";
out += haveB3 ? B64_CHARS.charAt(b3 & 63) : "=";
}
return out;
}
function toBase64UTF16LE(str) {
var bytes = [];
for (var i = 0; i < str.length; i++) {
var code = str.charCodeAt(i);
bytes.push(code & 0xFF);
bytes.push((code >> 8) & 0xFF);
}
return base64Encode(bytes);
}
function launchDetachedWindows(ps1Content) {
var cfg = Miku.Config.all();
var launcherPath = cfg.tempFolder + "/kizu_launch_" + uniqueId() + ".vbs";
var encoded = toBase64UTF16LE(ps1Content);
var innerCmd = "powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -EncodedCommand " + encoded;
var vbs =
'Set KizuShell = CreateObject("WScript.Shell")\r\n' +
'KizuShell.Run ' + vbsQuote(innerCmd) + ', 0, False\r\n';
U.writeTextFile(launcherPath, vbs);
var lf = new File(launcherPath);
var out = system.callSystem('cscript.exe //Nologo "' + lf.fsName + '"');
if (out && out.replace(/^\s+|\s+$/g, "") !== "") {
Miku.Utils.log("launch: " + out.replace(/^\s+|\s+$/g, ""));
}
try { if (lf.exists) lf.remove(); } catch (e) {}
}
function runDetached(exePath, argsArray) {
var cfg = Miku.Config.all();
var id = uniqueId();
var tempFolder = cfg.tempFolder;
var logPath = tempFolder + "/kizu_log_" + id + ".txt";
var donePath = tempFolder + "/kizu_done_" + id + ".txt";
var pidPath = tempFolder + "/kizu_pid_" + id + ".txt";
var lf = new File(logPath); if (lf.exists) lf.remove();
var df = new File(donePath); if (df.exists) df.remove();
argsArray = argsArray || [];
if (U.isWindows()) {
var scriptPath = tempFolder + "/kizu_run_" + id + ".ps1";
var argLine = psQuote(exePath);
for (var i = 0; i < argsArray.length; i++) {
argLine += " " + psQuote(argsArray[i]);
}
var ps1 =
"$ErrorActionPreference = 'Continue'\r\n" +
"[string]$PID | Out-File -FilePath " + psQuote(pidPath) + " -Encoding ascii -NoNewline\r\n" +
"& " + argLine + " 2>&1 | ForEach-Object { \"$_\" } | Out-File -FilePath " + psQuote(logPath) + " -Encoding utf8\r\n" +
"[string]$LASTEXITCODE | Out-File -FilePath " + psQuote(donePath) + " -Encoding ascii -NoNewline\r\n";
U.writeTextFile(scriptPath, ps1);
launchDetachedWindows(ps1);
return { logFile: logPath, doneFile: donePath, scriptFile: scriptPath, pidFile: pidPath };
} else {
var scriptPathMac = tempFolder + "/kizu_run_" + id + ".sh";
var argLineMac = shQuote(exePath);
for (var j = 0; j < argsArray.length; j++) {
argLineMac += " " + shQuote(argsArray[j]);
}
var sh =
"#!/bin/sh\n" +
"echo $$ > " + shQuote(pidPath) + "\n" +
argLineMac + " > " + shQuote(logPath) + " 2>&1\n" +
"echo $? > " + shQuote(donePath) + "\n";
U.writeTextFile(scriptPathMac, sh);
var macScript = new File(scriptPathMac);
system.callSystem('/bin/chmod +x ' + shQuote(macScript.fsName));
system.callSystem('/bin/sh -c ' + shQuote(macScript.fsName + " &"));
return { logFile: logPath, doneFile: donePath, scriptFile: scriptPathMac, pidFile: pidPath };
}
}
function runDetachedScript(bodyLines) {
var cfg = Miku.Config.all();
var id = uniqueId();
var tempFolder = cfg.tempFolder;
var logPath = tempFolder + "/kizu_log_" + id + ".txt";
var donePath = tempFolder + "/kizu_done_" + id + ".txt";
var pidPath = tempFolder + "/kizu_pid_" + id + ".txt";
var lf = new File(logPath); if (lf.exists) lf.remove();
var df = new File(donePath); if (df.exists) df.remove();
var body = (bodyLines || []).join(U.isWindows() ? "\r\n" : "\n");
if (U.isWindows()) {
var scriptPath = tempFolder + "/kizu_run_" + id + ".ps1";
var ps1 =
"$ErrorActionPreference = 'Stop'\r\n" +
"[string]$PID | Out-File -FilePath " + psQuote(pidPath) + " -Encoding ascii -NoNewline\r\n" +
"$KizuLog = " + psQuote(logPath) + "\r\n" +
"$KizuDone = " + psQuote(donePath) + "\r\n" +
"function Log($m) { Add-Content -Path $KizuLog -Value $m -Encoding utf8 }\r\n" +
"try {\r\n" +
body + "\r\n" +
"  if ($LASTEXITCODE) { throw ('Command failed with exit code ' + $LASTEXITCODE) }\r\n" +
"  Log 'Done.'\r\n" +
"  '0' | Out-File -FilePath $KizuDone -Encoding ascii -NoNewline\r\n" +
"} catch {\r\n" +
"  Log ('ERROR: ' + $_.Exception.Message)\r\n" +
"  '1' | Out-File -FilePath $KizuDone -Encoding ascii -NoNewline\r\n" +
"}\r\n";
U.writeTextFile(scriptPath, ps1);
launchDetachedWindows(ps1);
return { logFile: logPath, doneFile: donePath, scriptFile: scriptPath, pidFile: pidPath };
} else {
var scriptPathMac = tempFolder + "/kizu_run_" + id + ".sh";
var sh =
"#!/bin/sh\n" +
"echo $$ > " + shQuote(pidPath) + "\n" +
"KIZU_LOG=" + shQuote(logPath) + "\n" +
"KIZU_DONE=" + shQuote(donePath) + "\n" +
"{\n" + body + "\n" +
"  echo 'Done.' >> \"$KIZU_LOG\"\n" +
"  echo 0 > \"$KIZU_DONE\"\n" +
"} || {\n" +
"  echo 'ERROR during install' >> \"$KIZU_LOG\"\n" +
"  echo 1 > \"$KIZU_DONE\"\n" +
"}\n";
U.writeTextFile(scriptPathMac, sh);
var macScript = new File(scriptPathMac);
system.callSystem('/bin/chmod +x ' + shQuote(macScript.fsName));
system.callSystem('/bin/sh -c ' + shQuote(macScript.fsName + " &"));
return { logFile: logPath, doneFile: donePath, scriptFile: scriptPathMac, pidFile: pidPath };
}
}
function poll(handle) {
var logText = U.readTextFile(handle.logFile);
if (logText === null) logText = "";
var doneText = U.readTextFile(handle.doneFile);
if (doneText === null) {
return { finished: false, exitCode: null, log: logText };
}
var code = parseInt(doneText.replace(/[^\-0-9]/g, ""), 10);
if (isNaN(code)) code = -1;
return { finished: true, exitCode: code, log: logText };
}
function runSync(cmdString) {
return system.callSystem(cmdString);
}
function runSyncArgv(exePath, argsArray) {
argsArray = argsArray || [];
if (U.isWindows()) {
var argLine = psQuote(exePath);
for (var i = 0; i < argsArray.length; i++) argLine += " " + psQuote(argsArray[i]);
var psBody = "$ErrorActionPreference = 'Continue'\r\n& " + argLine + " 2>&1\r\n";
var encoded = toBase64UTF16LE(psBody);
var out = system.callSystem(
'powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -EncodedCommand ' + encoded
);
return out;
} else {
var argLineMac = shQuote(exePath);
for (var j = 0; j < argsArray.length; j++) argLineMac += " " + shQuote(argsArray[j]);
return system.callSystem('/bin/sh -c ' + shQuote(argLineMac + " 2>&1"));
}
}
function cleanup(handle) {
try {
var s = new File(handle.scriptFile); if (s.exists) s.remove();
var d = new File(handle.doneFile); if (d.exists) d.remove();
if (handle.pidFile) { var p = new File(handle.pidFile); if (p.exists) p.remove(); }
} catch (e) {}
}
function cancel(handle) {
if (!handle || !handle.pidFile) return false;
var pidText = U.readTextFile(handle.pidFile);
if (!pidText) return false;
var pid = pidText.replace(/\D/g, "");
if (!pid) return false;
try {
if (U.isWindows()) {
system.callSystem('taskkill /PID ' + pid + ' /T /F');
} else {
system.callSystem('/bin/sh -c "pkill -TERM -P ' + pid + ' 2>/dev/null; kill -TERM ' + pid + ' 2>/dev/null"');
}
} catch (e) {}
return true;
}
return {
findExecutable: findExecutable,
runDetached: runDetached,
runDetachedScript: runDetachedScript,
poll: poll,
cancel: cancel,
runSync: runSync,
runSyncArgv: runSyncArgv,
cleanup: cleanup,
psQuote: psQuote,
shQuote: shQuote
};
})();
if (typeof Miku === "undefined") var Miku = {};
Miku.YtDlp = (function () {
var U = Miku.Utils;
var P = Miku.Process;
function macCandidates() {
return [
"/opt/homebrew/bin/yt-dlp",
"/usr/local/bin/yt-dlp",
"/usr/bin/yt-dlp"
];
}
function winCandidates() {
var localAppData = $.getenv ? $.getenv("LOCALAPPDATA") : null;
var candidates = [
"C:\\yt-dlp\\yt-dlp.exe",
"C:\\ProgramData\\chocolatey\\bin\\yt-dlp.exe"
];
if (localAppData) {
candidates.push(localAppData + "\\Microsoft\\WinGet\\Links\\yt-dlp.exe");
}
return candidates;
}
function find() {
var cfg = Miku.Config.all();
var candidates = U.isWindows() ? winCandidates() : macCandidates();
return P.findExecutable("yt-dlp", cfg.ytdlpPath, candidates);
}
function gallerydlFind() {
var cfg = Miku.Config.all();
var candidates = U.isWindows()
? ["C:\\gallery-dl\\gallery-dl.exe"]
: ["/opt/homebrew/bin/gallery-dl", "/usr/local/bin/gallery-dl"];
return P.findExecutable("gallery-dl", cfg.gallerydlPath || "", candidates);
}
function denoFind() {
var cfg = Miku.Config.all();
var candidates = U.isWindows()
? []
: ["/opt/homebrew/bin/deno", "/usr/local/bin/deno"];
return P.findExecutable("deno", cfg.denoPath || "", candidates);
}
function buildDownloadCommand(url, mode, options, ffmpegFolder) {
var cfg = Miku.Config.all();
var ytdlp = find();
if (!ytdlp) {
throw new Error("yt-dlp introuvable. Configure son chemin dans Kizu (Config.ytdlpPath) " +
"ou installe-le et assure-toi qu'il est dans le PATH système.");
}
var id = String(new Date().getTime());
var pointerFile = cfg.tempFolder + "/kizu_output_" + id + ".txt";
var args = [];
args.push("--newline");
args.push("--no-color");
args.push("--windows-filenames");
if (options.playlist) {
args.push("--yes-playlist");
} else {
args.push("--no-playlist");
}
if (ffmpegFolder) {
args.push("--ffmpeg-location");
args.push(ffmpegFolder);
}
var deno = denoFind();
if (deno) {
args.push("--js-runtimes");
args.push("deno:" + deno);
}
if (options.subtitles) {
args.push("--write-subs");
args.push("--write-auto-subs");
args.push("--sub-langs");
args.push("all");
}
var outputTemplate;
if (options.playlist) {
outputTemplate = cfg.downloadFolder + "/%(playlist_index)03d - %(title).120B [%(id)s].%(ext)s";
} else {
outputTemplate = cfg.downloadFolder + "/%(title).150B [%(id)s].%(ext)s";
}
if (mode === "gallery") {
args.push("--skip-download");
args.push("--write-thumbnail");
args.push("--convert-thumbnails");
args.push("png");
} else if (mode === "audio") {
var audioFormat = (options.format === "mp3") ? "mp3" : "wav";
args.push("-f");
args.push("ba/b");
args.push("--extract-audio");
args.push("--audio-format");
args.push(audioFormat);
if (audioFormat === "mp3") {
args.push("--audio-quality");
args.push("0");
}
if (options.thumbnail) args.push("--write-thumbnail");
} else {
var heightCap = { "2160": 2160, "1080": 1080, "720": 720, "480": 480 }[options.quality];
args.push("-f");
args.push(heightCap
? "bv*[height<=" + heightCap + "]+ba/b[height<=" + heightCap + "]"
: "bv*+ba/b");
args.push("--merge-output-format");
args.push("mp4");
if (options.thumbnail) {
args.push("--embed-thumbnail");
args.push("--convert-thumbnails");
args.push("jpg");
}
}
args.push("-o");
args.push(outputTemplate);
args.push("--print-to-file");
args.push(mode === "gallery" ? "video:%(filename)s" : "after_move:filepath");
args.push(pointerFile);
args.push("--");
args.push(url);
return {
exePath: ytdlp,
args: args,
pointerFile: pointerFile,
sessionId: id
};
}
var PROGRESS_RE = /\[download\]\s+([\d.]+)%\s+of\s+~?\s*([\d.\w]+i?B)\s+at\s+([\d.\w]+i?B\/s|Unknown speed)\s+ETA\s+([\d:]+|Unknown)/;
function parseProgress(logText) {
if (!logText) return null;
var lines = logText.split(/\r?\n/);
for (var i = lines.length - 1; i >= 0; i--) {
var m = PROGRESS_RE.exec(lines[i]);
if (m) {
return {
percent: parseFloat(m[1]),
size: m[2],
speed: m[3],
eta: m[4],
raw: lines[i]
};
}
}
return null;
}
function lastNonEmptyLine(logText) {
if (!logText) return "";
var lines = logText.split(/\r?\n/);
for (var i = lines.length - 1; i >= 0; i--) {
var l = lines[i].replace(/^\s+|\s+$/g, "");
if (l) return l;
}
return "";
}
return {
find: find,
gallerydlFind: gallerydlFind,
denoFind: denoFind,
buildDownloadCommand: buildDownloadCommand,
parseProgress: parseProgress,
lastNonEmptyLine: lastNonEmptyLine
};
})();
if (typeof Miku === "undefined") var Miku = {};
Miku.FFmpegModule = (function () {
var U = Miku.Utils;
var P = Miku.Process;
var OK_CONTAINERS = ["mov", "mp4", "m4v", "m4a"];
var OK_VIDEO_CODECS = ["h264", "hevc", "prores", "dnxhd", "dnxhr", "mjpeg"];
var OK_AUDIO_CODECS = ["aac", "pcm_s16le", "pcm_s24le", "pcm_s32le"];
function macBinCandidates(name) {
return [
"/opt/homebrew/bin/" + name,
"/usr/local/bin/" + name,
"/usr/bin/" + name
];
}
function winBinCandidates(name) {
return [
"C:\\ffmpeg\\bin\\" + name + ".exe",
"C:\\ProgramData\\chocolatey\\bin\\" + name + ".exe"
];
}
function findFfmpeg() {
var cfg = Miku.Config.all();
var candidates = U.isWindows() ? winBinCandidates("ffmpeg") : macBinCandidates("ffmpeg");
return P.findExecutable("ffmpeg", cfg.ffmpegPath, candidates);
}
function findFfprobe() {
var cfg = Miku.Config.all();
var candidates = U.isWindows() ? winBinCandidates("ffprobe") : macBinCandidates("ffprobe");
return P.findExecutable("ffprobe", cfg.ffprobePath, candidates);
}
function ffmpegFolder() {
var f = findFfmpeg();
if (!f) return null;
return new File(f).parent.fsName;
}
function probe(filePath) {
var ffprobe = findFfprobe();
if (!ffprobe) {
throw new Error("ffprobe introuvable. Configure son chemin dans Kizu (Config.ffprobePath).");
}
var out = P.runSyncArgv(ffprobe, [
"-v", "error",
"-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,sample_rate,channels:format=format_name,duration",
"-of", "default=noprint_wrappers=1",
filePath
]);
return parseProbeOutput(out || "");
}
function parseProbeOutput(text) {
var result = { video: null, audio: null, format: {} };
var currentSection = null;
var currentStream = null;
var lines = text.split(/\r?\n/);
for (var i = 0; i < lines.length; i++) {
var line = lines[i];
if (line.indexOf("[STREAM]") === 0) { currentSection = "stream"; currentStream = {}; continue; }
if (line.indexOf("[/STREAM]") === 0) {
if (currentStream) {
if (currentStream.codec_type === "video" && !result.video) result.video = currentStream;
else if (currentStream.codec_type === "audio" && !result.audio) result.audio = currentStream;
}
currentSection = null; currentStream = null; continue;
}
if (line.indexOf("[FORMAT]") === 0) { currentSection = "format"; continue; }
if (line.indexOf("[/FORMAT]") === 0) { currentSection = null; continue; }
var eq = line.indexOf("=");
if (eq === -1) continue;
var key = line.substring(0, eq);
var val = line.substring(eq + 1);
if (currentSection === "stream" && currentStream) currentStream[key] = val;
else if (currentSection === "format") result.format[key] = val;
}
return result;
}
function isInList(value, list) {
if (!value) return false;
value = value.toLowerCase();
for (var i = 0; i < list.length; i++) {
if (value.indexOf(list[i]) !== -1) return true;
}
return false;
}
function needsTranscode(probeData, mode, format) {
if (mode === "mute") return true;
if (format === "mov") return true;
if (!probeData || !probeData.video) return true;
var containerOk = isInList(probeData.format.format_name, OK_CONTAINERS);
var videoOk = isInList(probeData.video.codec_name, OK_VIDEO_CODECS);
var audioOk = true;
if (probeData.audio) audioOk = isInList(probeData.audio.codec_name, OK_AUDIO_CODECS);
return !(containerOk && videoOk && audioOk);
}
function buildTranscodeCommand(inputPath, mode, format) {
var ffmpeg = findFfmpeg();
if (!ffmpeg) {
throw new Error("FFmpeg introuvable. Configure son chemin dans Kizu (Config.ffmpegPath).");
}
var isMov = (format === "mov");
var ext = isMov ? "_AE.mov" : "_AE.mp4";
var baseName = Miku.Utils.basename(inputPath).replace(/\.[^\.]+$/, "");
var parentFolder = new File(inputPath).parent.fsName;
var outputPath = parentFolder + "/" + baseName + ext;
var args = [];
args.push("-y");
args.push("-nostdin");
args.push("-stats");
args.push("-i");
args.push(inputPath);
if (isMov) {
args.push("-c:v");
args.push("prores_ks");
args.push("-profile:v");
args.push("3");
args.push("-vendor");
args.push("apl0");
args.push("-pix_fmt");
args.push("yuv422p10le");
if (mode === "mute") {
args.push("-an");
} else {
args.push("-c:a");
args.push("pcm_s16le");
}
} else {
args.push("-c:v");
args.push("libx264");
args.push("-pix_fmt");
args.push("yuv420p");
args.push("-crf");
args.push("16");
args.push("-preset");
args.push("medium");
if (mode === "mute") {
args.push("-an");
} else {
args.push("-c:a");
args.push("aac");
args.push("-b:a");
args.push("320k");
}
}
args.push(outputPath);
return { exePath: ffmpeg, args: args, outputPath: outputPath };
}
return {
findFfmpeg: findFfmpeg,
findFfprobe: findFfprobe,
ffmpegFolder: ffmpegFolder,
probe: probe,
needsTranscode: needsTranscode,
buildTranscodeCommand: buildTranscodeCommand
};
})();
if (typeof Miku === "undefined") var Miku = {};
Miku.Installer = (function () {
var U = Miku.Utils;
var P = Miku.Process;
var WIN_URLS = {
ytdlp: "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe",
gallerydl: "https://github.com/mikf/gallery-dl/releases/latest/download/gallery-dl.exe"
};
var FFMPEG_WIN_ZIP_URL = "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip";
var DENO_WIN_ZIP_URL = "https://github.com/denoland/deno/releases/latest/download/deno-x86_64-pc-windows-msvc.zip";
var YTDLP_MAC_URL = "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos";
function findBrew() {
return P.findExecutable("brew", "", ["/opt/homebrew/bin/brew", "/usr/local/bin/brew"]);
}
function binFolder() {
var f = new Folder(Miku.Config.get("binFolder"));
if (!f.exists) f.create();
return f.fsName;
}
function managedPath(tool) {
var names = { ytdlp: "yt-dlp", ffmpeg: "ffmpeg", ffprobe: "ffprobe", gallerydl: "gallery-dl", deno: "deno" };
var name = names[tool] || tool;
return binFolder() + "/" + name + (U.isWindows() ? ".exe" : "");
}
function start(tool) {
return U.isWindows() ? startWindows(tool) : startMac(tool);
}
function startWindows(tool) {
var bin = binFolder();
var lines = [
"[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12"
];
if (tool === "ffmpeg") {
var tmpDir = bin + "/.kizu_ffmpeg_tmp_" + String(new Date().getTime());
lines.push("Log 'Downloading FFmpeg (gyan.dev essentials build)...'");
lines.push("New-Item -ItemType Directory -Force -Path " + P.psQuote(tmpDir) + " | Out-Null");
var zipPath = tmpDir + "/ffmpeg.zip";
lines.push("Invoke-WebRequest -Uri " + P.psQuote(FFMPEG_WIN_ZIP_URL) +
" -OutFile " + P.psQuote(zipPath) + " -UseBasicParsing");
lines.push("Log 'Extracting...'");
lines.push("Expand-Archive -Path " + P.psQuote(zipPath) + " -DestinationPath " + P.psQuote(tmpDir) + " -Force");
lines.push("$kizuExe = Get-ChildItem -Path " + P.psQuote(tmpDir) + " -Recurse -Filter 'ffmpeg.exe' | Select-Object -First 1");
lines.push("$kizuProbe = Get-ChildItem -Path " + P.psQuote(tmpDir) + " -Recurse -Filter 'ffprobe.exe' | Select-Object -First 1");
lines.push("if (-not $kizuExe -or -not $kizuProbe) { throw 'ffmpeg.exe/ffprobe.exe not found inside the downloaded archive' }");
lines.push("Copy-Item $kizuExe.FullName " + P.psQuote(bin + "/ffmpeg.exe") + " -Force");
lines.push("Copy-Item $kizuProbe.FullName " + P.psQuote(bin + "/ffprobe.exe") + " -Force");
lines.push("Remove-Item " + P.psQuote(tmpDir) + " -Recurse -Force -ErrorAction SilentlyContinue");
lines.push("Log 'FFmpeg installed.'");
} else if (tool === "deno") {
var tmpDir2 = bin + "/.kizu_deno_tmp_" + String(new Date().getTime());
lines.push("Log 'Downloading Deno...'");
lines.push("New-Item -ItemType Directory -Force -Path " + P.psQuote(tmpDir2) + " | Out-Null");
var zipPath2 = tmpDir2 + "/deno.zip";
lines.push("Invoke-WebRequest -Uri " + P.psQuote(DENO_WIN_ZIP_URL) +
" -OutFile " + P.psQuote(zipPath2) + " -UseBasicParsing");
lines.push("Log 'Extracting...'");
lines.push("Expand-Archive -Path " + P.psQuote(zipPath2) + " -DestinationPath " + P.psQuote(tmpDir2) + " -Force");
lines.push("$kizuDeno = Get-ChildItem -Path " + P.psQuote(tmpDir2) + " -Recurse -Filter 'deno.exe' | Select-Object -First 1");
lines.push("if (-not $kizuDeno) { throw 'deno.exe not found inside the downloaded archive' }");
lines.push("Copy-Item $kizuDeno.FullName " + P.psQuote(bin + "/deno.exe") + " -Force");
lines.push("Remove-Item " + P.psQuote(tmpDir2) + " -Recurse -Force -ErrorAction SilentlyContinue");
lines.push("Log 'Deno installed.'");
} else {
var url = WIN_URLS[tool];
if (!url) throw new Error("Installation directe non disponible pour \"" + tool + "\".");
var outPath = managedPath(tool);
var label = (tool === "ytdlp") ? "yt-dlp" : (tool === "gallerydl" ? "gallery-dl" : tool);
lines.push("Log 'Downloading " + label + "...'");
lines.push("Invoke-WebRequest -Uri " + P.psQuote(url) + " -OutFile " + P.psQuote(outPath) + " -UseBasicParsing");
lines.push("Log '" + label + " installed.'");
}
return { handle: P.runDetachedScript(lines), managed: true };
}
function startMac(tool) {
if (tool === "ytdlp") {
var outPath = managedPath("ytdlp");
var lines = [
"Log 'Downloading yt-dlp...'",
"curl -fL " + P.shQuote(YTDLP_MAC_URL) + " -o " + P.shQuote(outPath),
"chmod +x " + P.shQuote(outPath),
"Log 'yt-dlp installed.'"
];
return { handle: P.runDetachedScript(lines), managed: true };
}
var brew = findBrew();
if (!brew) {
throw new Error("Homebrew introuvable. Installe-le depuis https://brew.sh puis réessaie " +
"(Kizu n'exécute pas de script distant automatiquement pour ça, par sécurité).");
}
var formulas = { ffmpeg: "ffmpeg", gallerydl: "gallery-dl", deno: "deno" };
var formula = formulas[tool] || tool;
return { handle: P.runDetached(brew, ["install", formula]), managed: false };
}
return {
start: start,
managedPath: managedPath,
findBrew: findBrew,
binFolder: binFolder
};
})();
if (typeof Miku === "undefined") var Miku = {};
Miku.AEImport = (function () {
var U = Miku.Utils;
function importFinalFile(filePath) {
if (!U.fileExistsAndNotEmpty(filePath)) {
throw new Error("Le fichier final est introuvable ou vide : " + filePath);
}
if (!app.project) {
throw new Error("Aucun projet After Effects ouvert.");
}
var f = new File(filePath);
var item = null;
app.beginUndoGroup("Miku - Import");
try {
var importOptions = new ImportOptions(f);
item = app.project.importFile(importOptions);
if (item) {
try {
for (var i = 1; i <= app.project.items.length; i++) {
app.project.items[i].selected = false;
}
item.selected = true;
} catch (eSel) {
}
}
} catch (eImport) {
app.endUndoGroup();
throw new Error("Import After Effects impossible : " + eImport.toString());
}
app.endUndoGroup();
if (!item) {
throw new Error("L'import a été appelé mais n'a retourné aucun élément.");
}
return item;
}
function importFileIntoActiveComp(filePath) {
var item = importFinalFile(filePath);
var comp = app.project.activeItem;
if (!comp || !(comp instanceof CompItem)) {
throw new Error("Ouvre (sélectionne) une composition dans After Effects pour y ajouter le fichier.");
}
app.beginUndoGroup("Miku - Add to Comp");
try {
comp.layers.add(item);
} finally {
app.endUndoGroup();
}
return item;
}
return {
importFinalFile: importFinalFile,
importFileIntoActiveComp: importFileIntoActiveComp
};
})();
if (typeof Miku === "undefined") var Miku = {};
Miku.UrlHistory = (function () {
function logPath() {
return Miku.Config.getDataRoot().fsName + "/url_history.log";
}
function sanitizeField(s) {
return String(s).replace(/[\t\r\n]/g, " ");
}
function record(url, filename) {
try {
var line = String(new Date().getTime()) + "\t" + sanitizeField(filename) + "\t" + sanitizeField(url) + "\n";
Miku.Utils.appendTextFile(logPath(), line);
} catch (e) {}
}
function check(url) {
try {
var text = Miku.Utils.readTextFile(logPath());
if (!text) return null;
var target = sanitizeField(url);
var lines = text.split(/\r?\n/);
var found = null;
for (var i = 0; i < lines.length; i++) {
var line = lines[i];
if (!line) continue;
var parts = line.split("\t");
if (parts.length < 3) continue;
if (parts[2] === target) {
found = { timestamp: parseInt(parts[0], 10) || 0, filename: parts[1] };
}
}
return found;
} catch (e) {
return null;
}
}
return { record: record, check: check };
})();
if (typeof Miku === "undefined") var Miku = {};
Miku.Whisper = (function () {
var U = Miku.Utils;
var P = Miku.Process;
var PYTHON_WIN_VERSION = "3.13.15";
var PYTHON_WIN_URL = "https://www.python.org/ftp/python/" + PYTHON_WIN_VERSION +
"/python-" + PYTHON_WIN_VERSION + "-amd64.exe";
var MODELS = ["tiny", "base", "small", "medium", "large"];
function findPython() {
var cfg = Miku.Config.all();
if (cfg.pythonPath) {
var cf = new File(cfg.pythonPath);
if (cf.exists) return cf.fsName;
}
var names = U.isWindows() ? ["python", "python3"] : ["python3", "python"];
for (var i = 0; i < names.length; i++) {
var found = P.findExecutable(names[i], "", []);
if (found) return found;
}
if (U.isWindows()) {
var viaLauncher = findViaPythonLauncher();
if (viaLauncher) return viaLauncher;
var scanned = scanWindowsUserInstalls();
if (scanned) return scanned;
}
var candidates = U.isWindows() ? [managedWindowsPythonPath()] :
["/opt/homebrew/bin/python3", "/usr/local/bin/python3"];
for (var j = 0; j < candidates.length; j++) {
if (!candidates[j]) continue;
var c = new File(candidates[j]);
if (c.exists) return c.fsName;
}
return null;
}
function findViaPythonLauncher() {
var py = P.findExecutable("py", "", []);
if (!py) return null;
try {
var out = P.runSyncArgv(py, ["-3", "-c", "import sys; print(sys.executable)"]);
if (!out) return null;
var pathOut = out.replace(/^\s+|\s+$/g, "").split(/\r?\n/).pop();
var f = new File(pathOut);
return f.exists ? f.fsName : null;
} catch (e) {
return null;
}
}
function scanWindowsUserInstalls() {
var localAppData = $.getenv ? $.getenv("LOCALAPPDATA") : null;
if (!localAppData) return null;
var pyRoot = new Folder(localAppData + "\\Programs\\Python");
if (!pyRoot.exists) return null;
try {
var entries = pyRoot.getFiles("Python3*");
var names = [];
for (var i = 0; i < entries.length; i++) {
if (entries[i] instanceof Folder) names.push(entries[i].fsName);
}
names.sort();
names.reverse();
for (var j = 0; j < names.length; j++) {
var exe = new File(names[j] + "\\python.exe");
if (exe.exists) return exe.fsName;
}
} catch (e) {}
return null;
}
function managedWindowsPythonPath() {
var localAppData = $.getenv ? $.getenv("LOCALAPPDATA") : null;
if (!localAppData) return null;
var folderName = "Python" + PYTHON_WIN_VERSION.split(".").slice(0, 2).join("");
return localAppData + "\\Programs\\Python\\" + folderName + "\\python.exe";
}
function pythonVersion(pythonPath) {
var out = P.runSyncArgv(pythonPath, ["--version"]);
if (!out) return "";
return out.replace(/^\s+|\s+$/g, "").split(/\r?\n/)[0];
}
function whisperVersion(pythonPath) {
var out = P.runSyncArgv(pythonPath, ["-c", "import whisper; print('WHISPER_OK:' + whisper.__version__)"]);
if (!out) return "";
var m = /WHISPER_OK:(\S+)/.exec(out);
return m ? m[1] : "";
}
function withoutWhisper(lines) {
var out = [];
for (var i = 0; i < lines.length; i++) {
if (!/openai-whisper|OpenAI Whisper|import whisper|Verifying installation\.\.\./.test(lines[i])) out.push(lines[i]);
}
return out;
}
function buildInstallEnvScript(pythonOnly) {
var existingPython = findPython();
var lines = [];
if (U.isWindows()) {
lines.push("[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12");
var pyExe;
if (existingPython) {
pyExe = existingPython;
} else {
var installerPath = Miku.Config.get("tempFolder") + "/kizu_python_installer.exe";
lines.push("Log 'Downloading Python " + PYTHON_WIN_VERSION + " (official python.org installer)...'");
lines.push("Invoke-WebRequest -Uri " + P.psQuote(PYTHON_WIN_URL) +
" -OutFile " + P.psQuote(installerPath) + " -UseBasicParsing");
lines.push("$KizuInstallerSize = (Get-Item " + P.psQuote(installerPath) + ").Length");
lines.push("Log ('Downloaded installer size: ' + $KizuInstallerSize + ' bytes')");
lines.push("if ($KizuInstallerSize -lt 1000000) { throw 'Downloaded Python installer looks corrupted or incomplete (too small).' }");
lines.push("Unblock-File -Path " + P.psQuote(installerPath) + " -ErrorAction SilentlyContinue");
lines.push("Log 'Installing Python (no admin rights needed, per-user install)...'");
lines.push("$KizuInstallProc = Start-Process -FilePath " + P.psQuote(installerPath) +
" -ArgumentList @('/quiet','InstallAllUsers=0','PrependPath=1','Include_test=0') -Wait -PassThru");
lines.push("Log ('Python installer exit code: ' + $KizuInstallProc.ExitCode)");
lines.push("if ($KizuInstallProc.ExitCode -ne 0 -and $KizuInstallProc.ExitCode -ne 3010) { " +
"throw ('Python installer failed with exit code ' + $KizuInstallProc.ExitCode) }");
lines.push("Remove-Item " + P.psQuote(installerPath) + " -Force -ErrorAction SilentlyContinue");
pyExe = managedWindowsPythonPath();
if (!pyExe) {
throw new Error("Impossible de déterminer le dossier d'installation Python " +
"(variable d'environnement LOCALAPPDATA introuvable).");
}
lines.push("Log 'Verifying Python installation...'");
lines.push("$KizuPyExe = " + P.psQuote(pyExe));
lines.push("$KizuAttempts = 0");
lines.push("while (-not (Test-Path $KizuPyExe) -and $KizuAttempts -lt 30) { Start-Sleep -Seconds 2; $KizuAttempts++ }");
lines.push("if (-not (Test-Path $KizuPyExe)) { throw ('Python installation did not complete: python.exe not found at ' + $KizuPyExe) }");
}
lines.push("Log 'Upgrading pip...'");
lines.push("& " + P.psQuote(pyExe) + " -m pip install --upgrade pip --quiet");
lines.push("Log 'Installing OpenAI Whisper (downloads PyTorch too, can take several minutes)...'");
lines.push("& " + P.psQuote(pyExe) + " -m pip install -U openai-whisper --quiet");
lines.push("Log 'Verifying installation...'");
lines.push("& " + P.psQuote(pyExe) + " -c \"import whisper; print('WHISPER_OK:' + whisper.__version__)\"");
return { lines: pythonOnly ? withoutWhisper(lines) : lines, pythonPath: pyExe };
} else {
var pyExeMac;
if (existingPython) {
pyExeMac = existingPython;
} else {
var brew = Miku.Installer.findBrew();
if (!brew) {
throw new Error("Homebrew introuvable. Installe-le depuis https://brew.sh puis réessaie " +
"(Kizu n'exécute pas de script distant automatiquement, par sécurité).");
}
lines.push("Log 'Installing Python via Homebrew...'");
lines.push(P.shQuote(brew) + " install python");
var brewPrefix = brew.replace(/\/bin\/brew$/, "");
pyExeMac = brewPrefix + "/bin/python3";
}
lines.push("Log 'Upgrading pip...'");
lines.push(P.shQuote(pyExeMac) + " -m pip install --upgrade pip --quiet");
lines.push("Log 'Installing OpenAI Whisper (downloads PyTorch too, can take several minutes)...'");
lines.push(P.shQuote(pyExeMac) + " -m pip install -U openai-whisper --quiet");
lines.push("Log 'Verifying installation...'");
lines.push(P.shQuote(pyExeMac) + " -c \"import whisper; print('WHISPER_OK:' + whisper.__version__)\"");
return { lines: pythonOnly ? withoutWhisper(lines) : lines, pythonPath: pyExeMac };
}
}
function modelsFolder() {
var f = new Folder(Miku.Config.getDataRoot().fsName + "/whisper_models");
if (!f.exists) f.create();
return f.fsName;
}
function modelPath(name) {
return modelsFolder() + "/" + name + ".pt";
}
function isModelInstalled(name) {
var f = new File(modelPath(name));
return f.exists && f.length > 0;
}
function listModels() {
var out = {};
for (var i = 0; i < MODELS.length; i++) out[MODELS[i]] = isModelInstalled(MODELS[i]);
return out;
}
function uninstallModel(name) {
var f = new File(modelPath(name));
if (!f.exists) throw new Error("Ce modèle n'est pas installé.");
if (!f.remove()) throw new Error("Suppression impossible (fichier peut-être en cours d'utilisation).");
return true;
}
function scriptPath(name) {
if (!Miku.ExtensionRoot) {
throw new Error("Chemin de l'extension pas encore initialisé. Réessaie dans un instant, " +
"ou recharge le panel si le problème persiste.");
}
return Miku.ExtensionRoot + "/python/" + name;
}
function buildDownloadModelCommand(modelName) {
var pyExe = findPython();
if (!pyExe) throw new Error("Python introuvable. Installe d'abord l'environnement (onglet Auto Captions).");
return {
exePath: pyExe,
args: [scriptPath("download_model.py"), modelName, modelsFolder()]
};
}
function buildTranscribeCommand(audioPath, modelName, wordsPerLine, language) {
var pyExe = findPython();
if (!pyExe) throw new Error("Python introuvable. Installe d'abord l'environnement (onglet Auto Captions).");
var cfg = Miku.Config.all();
var id = String(new Date().getTime());
var outputPath = cfg.tempFolder + "/kizu_captions_" + id + ".txt";
var ffmpegDir = "";
try {
var ff = Miku.FFmpegModule.findFfmpeg();
if (ff) ffmpegDir = new File(ff).parent.fsName;
} catch (e) {}
var args = [
scriptPath("transcribe.py"),
"--audio", audioPath,
"--model", modelName,
"--model-dir", modelsFolder(),
"--language", language || "auto",
"--words-per-line", String(wordsPerLine || 6),
"--output", outputPath
];
if (ffmpegDir) { args.push("--ffmpeg-dir"); args.push(ffmpegDir); }
return { exePath: pyExe, args: args, outputPath: outputPath };
}
return {
MODELS: MODELS,
findPython: findPython,
pythonVersion: pythonVersion,
whisperVersion: whisperVersion,
buildInstallEnvScript: buildInstallEnvScript,
modelsFolder: modelsFolder,
isModelInstalled: isModelInstalled,
listModels: listModels,
uninstallModel: uninstallModel,
buildDownloadModelCommand: buildDownloadModelCommand,
buildTranscribeCommand: buildTranscribeCommand
};
})();
if (typeof Miku === "undefined") var Miku = {};
Miku.Captions = (function () {
function parseCaptionsFile(path) {
var text = Miku.Utils.readTextFile(path);
if (!text) return [];
var lines = text.split(/\r?\n/);
var captions = [];
for (var i = 0; i < lines.length; i++) {
var line = lines[i];
if (!line) continue;
var parts = line.split("\t");
if (parts.length < 3) continue;
var start = parseFloat(parts[0]);
var end = parseFloat(parts[1]);
var content = parts.slice(2).join("\t");
if (isNaN(start) || isNaN(end)) continue;
captions.push({ start: start, end: end, text: content });
}
return captions;
}
function getActiveComp() {
var comp = app.project.activeItem;
if (!comp || !(comp instanceof CompItem)) {
throw new Error("Ouvre (sélectionne) une composition dans After Effects avant de générer les sous-titres.");
}
return comp;
}
var KEYFRAME_SAFETY_MARGIN_SECONDS = 0.05;
var FALLBACK_FADE_OUT_BUFFER_SECONDS = 1.0;
function findLastKeyframeTime(propertyGroup) {
var maxTime = null;
var count = 0;
try { count = propertyGroup.numProperties; } catch (eCount) { return null; }
for (var i = 1; i <= count; i++) {
var prop;
try { prop = propertyGroup.property(i); } catch (eProp) { continue; }
if (!prop) continue;
try {
if (prop.propertyType === PropertyType.PROPERTY) {
if (prop.numKeys && prop.numKeys > 0) {
var lastKeyTime = prop.keyTime(prop.numKeys);
if (maxTime === null || lastKeyTime > maxTime) maxTime = lastKeyTime;
}
} else {
var subMax = findLastKeyframeTime(prop);
if (subMax !== null && (maxTime === null || subMax > maxTime)) maxTime = subMax;
}
} catch (eRead) {
}
}
return maxTime;
}
function createCaptionLayers(captions) {
if (!captions || captions.length === 0) {
throw new Error("Aucun sous-titre à créer (transcription vide).");
}
var comp = getActiveComp();
var created = 0;
var originalTime = comp.time;
function loadFfx(settingKey) {
try {
var p = Miku.Config.get(settingKey);
if (!p) return null;
var f = new File(p);
return f.exists ? f : null;
} catch (eCfg) {
return null;
}
}
var ffxFile = loadFfx("captionsFfxPath");
var glowFfxFile = loadFfx("captionsGlowFfxPath");
app.beginUndoGroup("Miku - Auto Captions");
try {
for (var i = 0; i < captions.length; i++) {
var c = captions[i];
if (c.end <= c.start) continue;
var layer = comp.layers.addText(c.text);
layer.name = "Caption " + (i + 1);
layer.inPoint = c.start;
layer.outPoint = c.end;
if (ffxFile || glowFfxFile) {
comp.time = c.start;
if (ffxFile) {
try { layer.applyPreset(ffxFile); }
catch (ePreset) {
Miku.Utils.log("Animation preset non appliqué sur \"" + c.text + "\" : " +
(ePreset.message || ePreset));
}
}
if (glowFfxFile) {
try { layer.applyPreset(glowFfxFile); }
catch (eGlow) {
Miku.Utils.log("Glow preset non appliqué sur \"" + c.text + "\" : " +
(eGlow.message || eGlow));
}
}
var lastKeyTime = findLastKeyframeTime(layer);
var minOutPoint = lastKeyTime !== null
? (lastKeyTime + KEYFRAME_SAFETY_MARGIN_SECONDS)
: (c.end + FALLBACK_FADE_OUT_BUFFER_SECONDS);
if (minOutPoint > layer.outPoint) {
layer.outPoint = Math.min(comp.duration, minOutPoint);
}
}
created++;
}
} finally {
comp.time = originalTime;
app.endUndoGroup();
}
return created;
}
function importCaptionsFile(path) {
var captions = parseCaptionsFile(path);
return createCaptionLayers(captions);
}
return {
parseCaptionsFile: parseCaptionsFile,
createCaptionLayers: createCaptionLayers,
importCaptionsFile: importCaptionsFile
};
})();
if (typeof Miku === "undefined") var Miku = {};
Miku.AEUtils = (function () {
function getActiveComp() {
var comp = app.project.activeItem;
if (!comp || !(comp instanceof CompItem)) {
throw new Error("Ouvre (sélectionne) une composition dans After Effects.");
}
return comp;
}
function scaleEaseArray(easeArray, scale) {
if (!easeArray) return null;
var out = [];
for (var i = 0; i < easeArray.length; i++) {
var e = easeArray[i];
out.push(new KeyframeEase(e.speed / scale, e.influence));
}
return out;
}
function findKeyIndexByTime(prop, time) {
for (var i = 1; i <= prop.numKeys; i++) {
if (Math.abs(prop.keyTime(i) - time) < 0.0001) return i;
}
return null;
}
function rescaleSelectedKeyframesOnProperty(prop, targetStart, targetSpan) {
var selectedIndices = null;
try { selectedIndices = prop.selectedKeys; } catch (eSel) { return false; }
if (!selectedIndices || selectedIndices.length < 2) return false;
selectedIndices = selectedIndices.slice().sort(function (a, b) {
return prop.keyTime(a) - prop.keyTime(b);
});
var firstTime = prop.keyTime(selectedIndices[0]);
var lastTime = prop.keyTime(selectedIndices[selectedIndices.length - 1]);
var originalSpan = lastTime - firstTime;
if (originalSpan <= 0) return false;
var scale = targetSpan / originalSpan;
var isSpatial = false;
try { isSpatial = prop.isSpatial; } catch (eSpatial) {}
var keyData = [];
for (var s = 0; s < selectedIndices.length; s++) {
var k = selectedIndices[s];
var oldTime = prop.keyTime(k);
var entry = {
newTime: targetStart + (oldTime - firstTime) * scale,
value: prop.keyValue(k),
inInterp: prop.keyInInterpolationType(k),
outInterp: prop.keyOutInterpolationType(k),
inEase: null,
outEase: null,
inTangent: null,
outTangent: null,
roving: false
};
try { entry.inEase = prop.keyInTemporalEase(k); } catch (e1) {}
try { entry.outEase = prop.keyOutTemporalEase(k); } catch (e2) {}
if (isSpatial) {
try { entry.inTangent = prop.keyInSpatialTangent(k); } catch (e3) {}
try { entry.outTangent = prop.keyOutSpatialTangent(k); } catch (e4) {}
try { entry.roving = prop.keyRoving(k); } catch (e5) {}
}
keyData.push(entry);
}
var indicesDesc = selectedIndices.slice().sort(function (a, b) { return b - a; });
for (var r = 0; r < indicesDesc.length; r++) {
prop.removeKey(indicesDesc[r]);
}
for (var c = 0; c < keyData.length; c++) {
prop.setValueAtTime(keyData[c].newTime, keyData[c].value);
}
for (var f = 0; f < keyData.length; f++) {
var idx = findKeyIndexByTime(prop, keyData[f].newTime);
if (idx === null) continue;
var d = keyData[f];
try { prop.setInterpolationTypeAtKey(idx, d.inInterp, d.outInterp); } catch (eInterp) {}
try {
if (d.inEase && d.outEase) {
prop.setTemporalEaseAtKey(idx, scaleEaseArray(d.inEase, scale), scaleEaseArray(d.outEase, scale));
}
} catch (eEase) {}
if (isSpatial) {
try { if (d.inTangent && d.outTangent) prop.setSpatialTangentsAtKey(idx, d.inTangent, d.outTangent); } catch (eTan) {}
try { prop.setRovingAtKey(idx, d.roving); } catch (eRov) {}
}
}
return true;
}
function rescalePropertyGroupKeyframes(propertyGroup, targetStart, targetSpan) {
var count = 0;
var n = 0;
try { n = propertyGroup.numProperties; } catch (eCount) { return 0; }
for (var i = 1; i <= n; i++) {
var prop;
try { prop = propertyGroup.property(i); } catch (eProp) { continue; }
if (!prop) continue;
try {
if (prop.propertyType === PropertyType.PROPERTY) {
if (rescaleSelectedKeyframesOnProperty(prop, targetStart, targetSpan)) count++;
} else {
count += rescalePropertyGroupKeyframes(prop, targetStart, targetSpan);
}
} catch (eWalk) {
}
}
return count;
}
function adjustKeyframesToLayerDuration() {
var comp = getActiveComp();
var selected = comp.selectedLayers;
if (!selected || selected.length === 0) {
throw new Error("Sélectionne au moins un calque dans la composition.");
}
var totalProps = 0;
app.beginUndoGroup("Miku - Adjust Keyframes");
try {
for (var i = 0; i < selected.length; i++) {
var layer = selected[i];
var targetStart = layer.inPoint;
var targetSpan = layer.outPoint - layer.inPoint;
if (targetSpan <= 0) continue;
totalProps += rescalePropertyGroupKeyframes(layer, targetStart, targetSpan);
}
} finally {
app.endUndoGroup();
}
if (totalProps === 0) {
throw new Error("Aucune image-clé sélectionnée (au moins 2, sur une même propriété).");
}
return totalProps;
}
function getSortedBeatTimes(comp) {
var beatTimes = [];
var markerProp = comp.markerProperty;
if (markerProp && markerProp.numKeys > 0) {
for (var i = 1; i <= markerProp.numKeys; i++) beatTimes.push(markerProp.keyTime(i));
}
beatTimes.sort(function (a, b) { return a - b; });
return beatTimes;
}
function findSurroundingBeats(beatTimes, ref) {
var before = null, after = null;
for (var k = 0; k < beatTimes.length; k++) {
if (beatTimes[k] <= ref) before = beatTimes[k];
if (beatTimes[k] > ref && after === null) after = beatTimes[k];
}
return { before: before, after: after };
}
function logSkipDiagnostic(layer, beatTimes) {
var msg = "Adjust Layer to Beats : \"" + layer.name + "\" ignoré — inPoint=" +
layer.inPoint.toFixed(3) + "s. " + beatTimes.length + " marqueur(s) trouvé(s) : [" +
beatTimes.map(function (t) { return t.toFixed(3); }).join(", ") + "]s.";
Miku.Utils.log(msg);
}
function adjustLayersToBeats() {
var comp = getActiveComp();
var selected = comp.selectedLayers;
if (!selected || selected.length === 0) {
throw new Error("Sélectionne au moins un calque dans la composition.");
}
var beatTimes = getSortedBeatTimes(comp);
if (beatTimes.length < 2) {
throw new Error("Il faut au moins 2 marqueurs de battement dans la composition active (voir AutoBeat).");
}
var adjusted = 0, skipped = 0;
app.beginUndoGroup("Miku - Adjust Layer to Beats");
try {
for (var j = 0; j < selected.length; j++) {
var layer = selected[j];
var beats = findSurroundingBeats(beatTimes, layer.inPoint);
if (beats.before === null || beats.after === null) {
logSkipDiagnostic(layer, beatTimes);
skipped++;
continue;
}
layer.outPoint = comp.duration;
layer.inPoint = beats.before;
layer.outPoint = beats.after;
adjusted++;
}
} finally {
app.endUndoGroup();
}
return { adjusted: adjusted, skipped: skipped };
}
function precomposeSelectedIndividually() {
var comp = getActiveComp();
var selected = comp.selectedLayers;
if (!selected || selected.length === 0) {
throw new Error("Sélectionne au moins un calque dans la composition.");
}
var layers = [];
for (var i = 0; i < selected.length; i++) layers.push(selected[i]);
var count = 0;
app.beginUndoGroup("Miku - Precompose Individually");
try {
for (var j = 0; j < layers.length; j++) {
var layer = layers[j];
var idx = layer.index;
var origInPoint = layer.inPoint;
var origOutPoint = layer.outPoint;
var span = origOutPoint - origInPoint;
var precompName = layer.name + " precomp";
var newComp = comp.layers.precompose([idx], precompName, true);
if (newComp && newComp.numLayers >= 1) {
var innerLayer = newComp.layer(1);
innerLayer.startTime = 0;
innerLayer.inPoint = 0;
innerLayer.outPoint = span;
newComp.duration = span;
}
var outerLayer = comp.layer(idx);
if (outerLayer) {
outerLayer.startTime = origInPoint;
outerLayer.inPoint = origInPoint;
outerLayer.outPoint = origOutPoint;
}
count++;
}
} finally {
app.endUndoGroup();
}
return count;
}
function createAdjustmentLayer() {
var comp = getActiveComp();
app.beginUndoGroup("Miku - Adjustment Layer");
var layer;
try {
layer = comp.layers.addSolid([1, 1, 1], "Adjustment Layer", comp.width, comp.height, comp.pixelAspect, comp.duration);
layer.adjustmentLayer = true;
} finally {
app.endUndoGroup();
}
return layer.name;
}
function createNull() {
var comp = getActiveComp();
app.beginUndoGroup("Miku - Null Object");
var layer;
try {
layer = comp.layers.addNull(comp.duration);
} finally {
app.endUndoGroup();
}
return layer.name;
}
function createCamera() {
var comp = getActiveComp();
app.beginUndoGroup("Miku - Camera");
var layer;
try {
layer = comp.layers.addCamera("Camera", [comp.width / 2, comp.height / 2]);
} finally {
app.endUndoGroup();
}
return layer.name;
}
function hexToRgb01(hex) {
hex = String(hex).replace("#", "");
var r = parseInt(hex.substring(0, 2), 16) / 255;
var g = parseInt(hex.substring(2, 4), 16) / 255;
var b = parseInt(hex.substring(4, 6), 16) / 255;
return [r, g, b];
}
function createSolid(hexColor) {
var comp = getActiveComp();
var rgb = hexToRgb01(hexColor || "#ffffff");
app.beginUndoGroup("Miku - Solid");
var layer;
try {
layer = comp.layers.addSolid(rgb, "Solid", comp.width, comp.height, comp.pixelAspect, comp.duration);
} finally {
app.endUndoGroup();
}
return layer.name;
}
function createShapeLayer() {
var comp = getActiveComp();
app.beginUndoGroup("Miku - Shape Layer");
var layer;
try {
layer = comp.layers.addShape();
} finally {
app.endUndoGroup();
}
return layer.name;
}
function purgeCache() {
app.purge(PurgeTarget.ALL_CACHES);
return "ok";
}
function listFfxFiles(folderPath) {
var folder = new Folder(folderPath);
if (!folder.exists) throw new Error("Dossier introuvable : " + folderPath);
var entries = folder.getFiles("*.ffx");
var result = [];
for (var i = 0; i < entries.length; i++) {
if (!(entries[i] instanceof File)) continue;
var name = Miku.Utils.basename(entries[i].fsName).replace(/\.ffx$/i, "");
result.push({ name: name, path: entries[i].fsName });
}
result.sort(function (a, b) { return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0); });
return result;
}
function applyFfxToSelectedLayers(ffxPath) {
var comp = getActiveComp();
var selected = comp.selectedLayers;
if (!selected || selected.length === 0) {
throw new Error("Sélectionne au moins un calque dans la composition.");
}
var f = new File(ffxPath);
if (!f.exists) throw new Error("Fichier .ffx introuvable.");
var count = 0;
app.beginUndoGroup("Miku - Apply Effect");
try {
for (var i = 0; i < selected.length; i++) {
try {
selected[i].applyPreset(f);
count++;
} catch (eApply) {
Miku.Utils.log("Effet non appliqué sur \"" + selected[i].name + "\" : " +
(eApply.message || eApply));
}
}
} finally {
app.endUndoGroup();
}
return count;
}
function addBeatMarkers(beatTimes) {
var comp = getActiveComp();
if (!beatTimes || beatTimes.length === 0) {
throw new Error("Aucun battement détecté.");
}
app.beginUndoGroup("Miku - AutoBeat Markers");
try {
for (var i = 0; i < beatTimes.length; i++) {
var mv = new MarkerValue("Beat " + (i + 1));
comp.markerProperty.setValueAtTime(beatTimes[i], mv);
}
} finally {
app.endUndoGroup();
}
return beatTimes.length;
}
function importBeatsFile(path) {
var text = Miku.Utils.readTextFile(path);
if (!text) throw new Error("Aucun battement détecté.");
var lines = text.split(/\r?\n/);
var times = [];
var tempo = null;
for (var i = 0; i < lines.length; i++) {
var line = lines[i];
if (!line) continue;
if (line.indexOf("TEMPO\t") === 0) {
tempo = parseFloat(line.split("\t")[1]);
continue;
}
var t = parseFloat(line);
if (!isNaN(t)) times.push(t);
}
var count = addBeatMarkers(times);
return { count: count, tempo: tempo };
}
function getOrCreateFolder(name) {
var root = app.project.rootFolder;
for (var i = 1; i <= root.numItems; i++) {
var it = root.item(i);
if (it instanceof FolderItem && it.name === name) return it;
}
return app.project.items.addFolder(name);
}
function organizeProject() {
var root = app.project.rootFolder;
var items = [];
for (var i = 1; i <= root.numItems; i++) items.push(root.item(i));
var folderCache = {};
function folderFor(key, label) {
if (!folderCache[key]) folderCache[key] = getOrCreateFolder(label);
return folderCache[key];
}
var counts = { comps: 0, precomps: 0, videos: 0, audio: 0, images: 0, solids: 0, other: 0 };
app.beginUndoGroup("Miku - Organize Project");
try {
for (var j = 0; j < items.length; j++) {
var item = items[j];
if (item instanceof FolderItem) continue;
if (item instanceof CompItem) {
if (item.usedIn && item.usedIn.length > 0) {
item.parentFolder = folderFor("precomps", "Precomps");
counts.precomps++;
} else {
item.parentFolder = folderFor("comps", "Compositions");
counts.comps++;
}
} else if (item instanceof FootageItem) {
if (item.mainSource instanceof SolidSource) {
item.parentFolder = folderFor("solids", "Solids");
counts.solids++;
} else if (item.hasAudio && !item.hasVideo) {
item.parentFolder = folderFor("audio", "Audio");
counts.audio++;
} else if (item.hasVideo && item.hasAudio) {
item.parentFolder = folderFor("videos", "Videos");
counts.videos++;
} else if (item.hasVideo && !item.hasAudio) {
if (item.frameRate && item.frameRate > 0) {
item.parentFolder = folderFor("videos", "Videos");
counts.videos++;
} else {
item.parentFolder = folderFor("images", "Images");
counts.images++;
}
} else {
item.parentFolder = folderFor("other", "Other");
counts.other++;
}
} else {
item.parentFolder = folderFor("other", "Other");
counts.other++;
}
}
} finally {
app.endUndoGroup();
}
return counts;
}
return {
precomposeSelectedIndividually: precomposeSelectedIndividually,
createAdjustmentLayer: createAdjustmentLayer,
createNull: createNull,
createCamera: createCamera,
createSolid: createSolid,
createShapeLayer: createShapeLayer,
purgeCache: purgeCache,
organizeProject: organizeProject,
listFfxFiles: listFfxFiles,
applyFfxToSelectedLayers: applyFfxToSelectedLayers,
addBeatMarkers: addBeatMarkers,
importBeatsFile: importBeatsFile,
adjustKeyframesToLayerDuration: adjustKeyframesToLayerDuration,
adjustLayersToBeats: adjustLayersToBeats
};
})();
if (typeof Miku === "undefined") var Miku = {};
Miku.AutoBeat = (function () {
var U = Miku.Utils;
var P = Miku.Process;
function findPython() {
return Miku.Whisper.findPython();
}
function scriptPath(name) {
if (!Miku.ExtensionRoot) {
throw new Error("Chemin de l'extension pas encore initialisé. Réessaie dans un instant, " +
"ou recharge le panel si le problème persiste.");
}
return Miku.ExtensionRoot + "/python/" + name;
}
function buildInstallLibrosaScript() {
var pyExe = findPython();
if (!pyExe) {
throw new Error("Python introuvable. Installe-le d'abord depuis l'onglet Auto Captions (Environment).");
}
var lines = [];
var quote = U.isWindows() ? P.psQuote : P.shQuote;
var call = U.isWindows() ? "& " : "";
lines.push("Log 'Installing librosa (audio beat detection)...'");
lines.push(call + quote(pyExe) + " -m pip install -U librosa --quiet");
lines.push("Log 'Verifying installation...'");
lines.push(call + quote(pyExe) + " -c \"import librosa; print('LIBROSA_OK:' + librosa.__version__)\"");
return lines;
}
function buildCheckLibrosaScriptFile() {
var pyExe = findPython();
if (!pyExe) return null;
var code = "try:\n" +
"    import librosa\n" +
"    print('LIBROSA_OK:' + librosa.__version__)\n" +
"except Exception as e:\n" +
"    print('LIBROSA_MISSING:' + str(e))\n";
var checkScriptPath = Miku.Config.get("tempFolder") + "/kizu_librosa_check.py";
U.writeTextFile(checkScriptPath, code);
return { pyExe: pyExe, scriptPath: checkScriptPath };
}
function buildDetectBeatsCommand(audioPath) {
var pyExe = findPython();
if (!pyExe) {
throw new Error("Python introuvable. Installe-le d'abord depuis l'onglet Auto Captions (Environment).");
}
var outputPath = Miku.Config.get("tempFolder") + "/kizu_beats_" + String(new Date().getTime()) + ".txt";
var args = [scriptPath("detect_beats.py"), "--audio", audioPath, "--output", outputPath];
return { exePath: pyExe, args: args, outputPath: outputPath };
}
return {
findPython: findPython,
buildInstallLibrosaScript: buildInstallLibrosaScript,
buildCheckLibrosaScriptFile: buildCheckLibrosaScriptFile,
buildDetectBeatsCommand: buildDetectBeatsCommand
};
})();
if (typeof Miku === "undefined") var Miku = {};
Miku.VocalRemover = (function () {
var U = Miku.Utils;
var P = Miku.Process;
function findPython() {
return Miku.Whisper.findPython();
}
function scriptPath(name) {
if (!Miku.ExtensionRoot) {
throw new Error("Chemin de l'extension pas encore initialisé. Réessaie dans un instant, " +
"ou recharge le panel si le problème persiste.");
}
return Miku.ExtensionRoot + "/python/" + name;
}
function buildInstallDemucsScript() {
var pyExe = findPython();
if (!pyExe) {
throw new Error("Python introuvable. Clique sur Install dependencies dans l'onglet Vocals.");
}
var lines = [];
var quote = U.isWindows() ? P.psQuote : P.shQuote;
var call = U.isWindows() ? "& " : "";
lines.push("Log 'Installing demucs (vocal separation)...'");
lines.push(call + quote(pyExe) + " -m pip install -U demucs --quiet");
lines.push("Log 'Verifying installation...'");
lines.push(call + quote(pyExe) + " -c \"import demucs; print('DEMUCS_OK')\"");
return lines;
}
function buildCheckDemucsScriptFile() {
var pyExe = findPython();
if (!pyExe) return null;
var code = "try:\n" +
"    import demucs\n" +
"    print('DEMUCS_OK')\n" +
"except Exception as e:\n" +
"    print('DEMUCS_MISSING:' + str(e))\n";
var checkScriptPath = Miku.Config.get("tempFolder") + "/kizu_demucs_check.py";
U.writeTextFile(checkScriptPath, code);
return { pyExe: pyExe, scriptPath: checkScriptPath };
}
var MODELS = [
{ name: "htdemucs", label: "htdemucs — default, ~80 MB, fast" },
{ name: "htdemucs_ft", label: "htdemucs_ft — fine-tuned, ~320 MB, slower but better" },
{ name: "htdemucs_6s", label: "htdemucs_6s — 6 stems, ~80 MB" },
{ name: "mdx_extra", label: "mdx_extra — ~230 MB" },
{ name: "mdx_extra_q", label: "mdx_extra_q — quantized, ~120 MB, faster" }
];
function modelsRootFolder() {
var f = new Folder(Miku.Config.getDataRoot().fsName + "/demucs_models");
if (!f.exists) f.create();
return f;
}
function modelCacheFolder(modelName) {
var f = new Folder(modelsRootFolder().fsName + "/" + modelName);
if (!f.exists) f.create();
return f.fsName;
}
function folderHasAnyFile(folder) {
var entries = folder.getFiles();
for (var i = 0; i < entries.length; i++) {
if (entries[i] instanceof File) return true;
if (entries[i] instanceof Folder && folderHasAnyFile(entries[i])) return true;
}
return false;
}
function isModelInstalled(modelName) {
var f = new Folder(modelsRootFolder().fsName + "/" + modelName);
return f.exists && folderHasAnyFile(f);
}
function listModels() {
var out = {};
for (var i = 0; i < MODELS.length; i++) out[MODELS[i].name] = isModelInstalled(MODELS[i].name);
return out;
}
function deleteFolderRecursive(folder) {
var entries = folder.getFiles();
for (var i = 0; i < entries.length; i++) {
if (entries[i] instanceof File) entries[i].remove();
else if (entries[i] instanceof Folder) deleteFolderRecursive(entries[i]);
}
folder.remove();
}
function uninstallModel(modelName) {
var f = new Folder(modelsRootFolder().fsName + "/" + modelName);
if (!f.exists) throw new Error("Ce modèle n'est pas installé.");
deleteFolderRecursive(f);
return true;
}
function buildDownloadModelCommand(modelName) {
var pyExe = findPython();
if (!pyExe) {
throw new Error("Python introuvable. Clique sur Install dependencies dans l'onglet Vocals.");
}
return {
exePath: pyExe,
args: [scriptPath("download_demucs_model.py"), "--model", modelName, "--cache-dir", modelCacheFolder(modelName)]
};
}
function buildSeparateVocalsCommand(audioPath, modelName) {
var pyExe = findPython();
if (!pyExe) {
throw new Error("Python introuvable. Clique sur Install dependencies dans l'onglet Vocals.");
}
modelName = modelName || "htdemucs";
var id = String(new Date().getTime());
var workDir = Miku.Config.get("tempFolder") + "/kizu_vocals_work_" + id;
var outputPath = Miku.Config.get("downloadFolder") + "/vocals_" + id + ".wav";
var args = [
scriptPath("separate_vocals.py"),
"--audio", audioPath,
"--output", outputPath,
"--work-dir", workDir,
"--model", modelName,
"--cache-dir", modelCacheFolder(modelName)
];
return { exePath: pyExe, args: args, outputPath: outputPath, workDir: workDir };
}
return {
MODELS: MODELS,
findPython: findPython,
buildInstallDemucsScript: buildInstallDemucsScript,
buildCheckDemucsScriptFile: buildCheckDemucsScriptFile,
listModels: listModels,
uninstallModel: uninstallModel,
buildDownloadModelCommand: buildDownloadModelCommand,
buildSeparateVocalsCommand: buildSeparateVocalsCommand
};
})();
if (typeof Miku === "undefined") var Miku = {};
Miku.Sfx = (function () {
var SFX_EXTENSIONS = { mp3: 1, wav: 1 };
function listSfxFiles(folderPath) {
var folder = new Folder(folderPath);
if (!folder.exists) throw new Error("Dossier introuvable : " + folderPath);
var entries = folder.getFiles();
var result = [];
for (var i = 0; i < entries.length; i++) {
if (!(entries[i] instanceof File)) continue;
var ext = Miku.Utils.extname(entries[i].fsName);
if (!SFX_EXTENSIONS[ext]) continue;
result.push({ name: Miku.Utils.basename(entries[i].fsName), path: entries[i].fsName });
}
result.sort(function (a, b) { return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0); });
return result;
}
function importSfxAtCurrentTime(filePath) {
var item = Miku.AEImport.importFinalFile(filePath);
var comp = app.project.activeItem;
if (!comp || !(comp instanceof CompItem)) {
throw new Error("Ouvre (sélectionne) une composition dans After Effects pour y ajouter le son.");
}
app.beginUndoGroup("Miku - Add SFX");
try {
var layer = comp.layers.add(item);
layer.startTime = comp.time;
} finally {
app.endUndoGroup();
}
return item;
}
return {
listSfxFiles: listSfxFiles,
importSfxAtCurrentTime: importSfxAtCurrentTime
};
})();
if (typeof Miku === "undefined") var Miku = {};
Miku.FlowFrame = (function () {
var VIDEO_EXTENSIONS = { mp4: 1, mov: 1, mkv: 1, webm: 1, avi: 1, m4v: 1 };
function folderHasVideoFile(folder) {
var entries = folder.getFiles();
for (var i = 0; i < entries.length; i++) {
if (entries[i] instanceof File) {
var ext = Miku.Utils.extname(entries[i].fsName);
if (VIDEO_EXTENSIONS[ext]) return true;
}
}
return false;
}
function listVideoSubfolders(rootPath) {
var root = new Folder(rootPath);
if (!root.exists) throw new Error("Dossier introuvable : " + rootPath);
var entries = root.getFiles();
var result = [];
for (var i = 0; i < entries.length; i++) {
if (!(entries[i] instanceof Folder)) continue;
if (folderHasVideoFile(entries[i])) {
result.push({ name: entries[i].name, path: entries[i].fsName });
}
}
result.sort(function (a, b) { return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0); });
return result;
}
function listVideoFilesInFolder(folderPath) {
var folder = new Folder(folderPath);
if (!folder.exists) throw new Error("Dossier introuvable : " + folderPath);
var entries = folder.getFiles();
var result = [];
for (var i = 0; i < entries.length; i++) {
if (!(entries[i] instanceof File)) continue;
var ext = Miku.Utils.extname(entries[i].fsName);
if (VIDEO_EXTENSIONS[ext]) result.push(entries[i].fsName);
}
return result;
}
function importRandomVideos(folderPath, count) {
var videos = listVideoFilesInFolder(folderPath);
if (videos.length === 0) {
throw new Error("Aucune vidéo trouvée dans ce dossier.");
}
for (var i = videos.length - 1; i > 0; i--) {
var j = Math.floor(Math.random() * (i + 1));
var tmp = videos[i]; videos[i] = videos[j]; videos[j] = tmp;
}
var picked = videos.slice(0, Math.min(count, videos.length));
var comp = app.project.activeItem;
if (!comp || !(comp instanceof CompItem)) {
throw new Error("Ouvre (sélectionne) une composition dans After Effects pour y ajouter les vidéos.");
}
var cursor = comp.time;
var imported = 0;
app.beginUndoGroup("Miku - FlowFrame Import");
try {
for (var k = 0; k < picked.length; k++) {
try {
var item = Miku.AEImport.importFinalFile(picked[k]);
var layer = comp.layers.add(item);
layer.startTime = cursor;
cursor = layer.outPoint;
imported++;
} catch (eOne) {
Miku.Utils.log("FlowFrame : import échoué pour \"" + picked[k] + "\" : " + (eOne.message || eOne));
}
}
} finally {
app.endUndoGroup();
}
return imported;
}
return {
listVideoSubfolders: listVideoSubfolders,
importRandomVideos: importRandomVideos
};
})();
if (typeof Miku === "undefined") var Miku = {};
Miku.Overlay = (function () {
var VIDEO_EXTENSIONS = { mp4: 1, mov: 1, mkv: 1, webm: 1, avi: 1, m4v: 1 };
function listOverlayFiles(folderPath) {
var folder = new Folder(folderPath);
if (!folder.exists) throw new Error("Dossier introuvable : " + folderPath);
var entries = folder.getFiles();
var result = [];
for (var i = 0; i < entries.length; i++) {
if (!(entries[i] instanceof File)) continue;
var ext = Miku.Utils.extname(entries[i].fsName);
if (!VIDEO_EXTENSIONS[ext]) continue;
result.push({ name: Miku.Utils.basename(entries[i].fsName), path: entries[i].fsName });
}
result.sort(function (a, b) { return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0); });
return result;
}
function importOverlayAtCurrentTime(filePath) {
var item = Miku.AEImport.importFinalFile(filePath);
var comp = app.project.activeItem;
if (!comp || !(comp instanceof CompItem)) {
throw new Error("Ouvre (sélectionne) une composition dans After Effects pour y ajouter l'overlay.");
}
app.beginUndoGroup("Miku - Add Overlay");
try {
var layer = comp.layers.add(item);
layer.startTime = comp.time;
} finally {
app.endUndoGroup();
}
return item;
}
return {
listOverlayFiles: listOverlayFiles,
importOverlayAtCurrentTime: importOverlayAtCurrentTime
};
})();
if (typeof Miku === "undefined") var Miku = {};
Miku.ProjectFiles = (function () {
function listAepFiles(folderPath) {
var folder = new Folder(folderPath);
if (!folder.exists) throw new Error("Dossier introuvable : " + folderPath);
var entries = folder.getFiles();
var result = [];
for (var i = 0; i < entries.length; i++) {
if (!(entries[i] instanceof File)) continue;
var ext = Miku.Utils.extname(entries[i].fsName);
if (ext !== "aep") continue;
result.push({ name: Miku.Utils.basename(entries[i].fsName), path: entries[i].fsName });
}
result.sort(function (a, b) { return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0); });
return result;
}
function importAepFiles(paths) {
if (!app.project) {
throw new Error("Aucun projet After Effects ouvert.");
}
var importedItems = [];
var failedCount = 0;
app.beginUndoGroup("Miku - Import Project Files");
try {
for (var i = 0; i < paths.length; i++) {
var p = paths[i];
if (!Miku.Utils.fileExistsAndNotEmpty(p)) {
failedCount++;
Miku.Utils.log("Project Files : fichier introuvable ou vide : " + p);
continue;
}
try {
var f = new File(p);
var importOptions = new ImportOptions(f);
var item = app.project.importFile(importOptions);
if (item) importedItems.push(item);
} catch (eOne) {
failedCount++;
Miku.Utils.log("Project Files : import échoué pour \"" + p + "\" : " + (eOne.message || eOne));
}
}
try {
for (var j = 1; j <= app.project.items.length; j++) app.project.items[j].selected = false;
for (var k = 0; k < importedItems.length; k++) importedItems[k].selected = true;
} catch (eSel) {
}
} finally {
app.endUndoGroup();
}
return { imported: importedItems.length, failed: failedCount };
}
return {
listAepFiles: listAepFiles,
importAepFiles: importAepFiles
};
})();
if (typeof Miku === "undefined") var Miku = {};
Miku.CompLibrary = (function () {
var SKIP_COPY = { psd: 1, ai: 1, pdf: 1, eps: 1 };
var SEQUENCE = { png: 1, jpg: 1, jpeg: 1, tif: 1, tiff: 1, exr: 1, tga: 1, dpx: 1 };
function root() {
var path = Miku.Config.get("compFolderPath") || (Miku.Config.getDataRoot().fsName + "/comps");
var f = new Folder(path);
if (!f.exists && !f.create()) throw new Error("Cannot create folder: " + path);
return f;
}
function openComp() {
if (!app.project) throw new Error("No project open");
try { if (app.activeViewer) app.activeViewer.setActive(); } catch (e) {}
var comp = app.project.activeItem;
if (!app.activeViewer || !(comp instanceof CompItem)) throw new Error("Click in the timeline of a comp, then try again");
return comp;
}
function timelineComp() {
var comp = openComp(), layers = comp.selectedLayers, found = [];
for (var i = 0; i < layers.length; i++) if (layers[i] instanceof AVLayer && layers[i].source instanceof CompItem) found.push(layers[i].source);
if (found.length > 1) throw new Error("Select only ONE precomp in the timeline");
return found.length ? found[0] : comp;
}
function collectMedia(folder) {
var media = new Folder(folder.fsName + "/media"), linked = 0, used = {};
for (var i = 1; i <= app.project.numItems; i++) {
var item = app.project.item(i);
if (!(item instanceof FootageItem) || !(item.mainSource instanceof FileSource)) continue;
try {
var src = item.mainSource.file;
var ext = Miku.Utils.extname(src.fsName);
if (item.footageMissing || !src.exists || SKIP_COPY[ext] || (SEQUENCE[ext] && !item.mainSource.isStill)) { linked++; continue; }
if (!media.exists) media.create();
var name = src.name;
while (used[name.toLowerCase()]) name = "_" + name;
used[name.toLowerCase()] = 1;
var copy = new File(media.fsName + "/" + name);
if (!src.copy(copy.fsName)) { linked++; continue; }
var s = item.mainSource, keep = {}, keys = ["alphaMode", "premulColor", "conformFrameRate", "loop"];
for (var k = 0; k < keys.length; k++) { try { keep[keys[k]] = s[keys[k]]; } catch (e1) {} }
var label = item.name;
item.replace(copy);
item.name = label;
for (var j in keep) { try { item.mainSource[j] = keep[j]; } catch (e2) {} }
} catch (e) { linked++; }
}
return linked;
}
var step = "";
function save(name) {
step = "timeline";
var comp = timelineComp();
var original = app.project.file;
if (!original) throw new Error("Save your project first (Ctrl/Cmd+S)");
var openId = openComp().id, savedId = comp.id;
var clean = String(name || comp.name).replace(/[\\\/:*?"<>|#%]/g, "_").replace(/^[\s.]+|[\s.]+$/g, "") || "comp";
var base = root().fsName, folder = new Folder(base + "/" + clean), n = 2;
while (folder.exists) folder = new Folder(base + "/" + clean + " " + (n++));
step = "saving your project";
app.project.save();
original.copy(Miku.Config.get("tempFolder") + "/miku_last_backup.aep");
if (!folder.create()) throw new Error("Cannot create: " + folder.fsName);
var linked = 0;
app.beginSuppressDialogs();
try {
step = "reducing the project";
app.project.reduceProject([comp]);
step = "copying media";
linked = collectMedia(folder);
step = "saving the comp file";
app.project.save(new File(folder.fsName + "/" + clean + ".aep"));
} finally {
app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);
app.open(original);
app.endSuppressDialogs(false);
for (var i = 1; i <= app.project.numItems; i++) if (app.project.item(i).id === openId) app.project.item(i).openInViewer();
}
thumbnail(savedId, folder);
return linked;
}
function thumbnail(id, folder) {
try {
for (var i = 1; i <= app.project.numItems; i++) {
var item = app.project.item(i);
if (item.id === id) { item.saveFrameToPng(item.time, new File(folder.fsName + "/thumb.png")); return; }
}
} catch (e) {}
}
function list() {
var out = [], entries = root().getFiles();
for (var i = 0; i < entries.length; i++) {
if (!(entries[i] instanceof Folder)) continue;
var files = entries[i].getFiles("*.aep");
var thumb = new File(entries[i].fsName + "/thumb.png");
if (files.length) out.push({ name: Miku.Utils.basename(files[0].fsName).replace(/\.aep$/i, ""), path: files[0].fsName, thumb: thumb.exists ? thumb.fsName : "" });
}
out.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
return out;
}
function wipe(folder) {
var entries = folder.getFiles();
for (var i = 0; i < entries.length; i++) {
if (entries[i] instanceof Folder) wipe(entries[i]);
else if (!entries[i].remove()) throw new Error("Cannot delete: " + entries[i].fsName);
}
if (!folder.remove()) throw new Error("Cannot delete folder: " + folder.fsName);
}
function remove(path) {
var file = new File(path), folder = file.parent;
if (!/\.aep$/i.test(file.name) || !file.exists || !folder.parent || folder.parent.fsName !== root().fsName)
throw new Error("Not a saved comp");
var inside = folder.fsName + (folder.fsName.indexOf("\\") >= 0 ? "\\" : "/");
for (var i = 1; app.project && i <= app.project.numItems; i++) {
var it = app.project.item(i);
if (it instanceof FootageItem && it.file && it.file.fsName.indexOf(inside) === 0)
throw new Error("This comp's media are used in the open project");
}
wipe(folder);
}
function mainComp(item, name) {
var found = null;
(function scan(folder) {
for (var i = 1; i <= folder.numItems; i++) {
var it = folder.item(i);
if (it instanceof FolderItem) scan(it);
else if (it instanceof CompItem && !it.usedIn.length && (!found || it.name === name)) found = it;
}
})(item);
return found;
}
function importComp(path) {
var target = null;
try { target = openComp(); } catch (e) {}
var item = Miku.AEImport.importFinalFile(path);
if (!target) return false;
var comp = item instanceof FolderItem ? mainComp(item, Miku.Utils.basename(path).replace(/\.aep$/i, "")) : null;
if (!comp) throw new Error("Imported, but no comp found to add to the timeline");
app.beginUndoGroup("Miku - Add to Timeline");
try { target.layers.add(comp).startTime = target.time; } finally { app.endUndoGroup(); }
target.openInViewer();
return true;
}
return { remove: remove, importComp: importComp, step: function () { return step; }, save: save, list: list, root: root, timelineComp: timelineComp };
})();
if (typeof Miku === "undefined") var Miku = {};
Miku.Tools = (function () {
function comp() {
var c = app.project && app.project.activeItem;
if (!(c instanceof CompItem)) throw new Error("Open a composition first");
return c;
}
function selected(c, min) {
var l = c.selectedLayers;
if (l.length < min) throw new Error("Select at least " + min + " layer(s) in the timeline");
return l.slice(0).sort(function (a, b) { return a.index - b.index; });
}
function undo(name, fn) {
app.beginUndoGroup("Miku - " + name);
try { return fn(); } finally { app.endUndoGroup(); }
}
function shift(prop, delta) {
function add(v) {
if (typeof v === "number") return v + delta;
var out = [];
for (var i = 0; i < v.length; i++) out.push(v[i] + (delta[i] || 0));
return out;
}
if (!prop.numKeys) { prop.setValue(add(prop.value)); return; }
for (var k = 1; k <= prop.numKeys; k++) prop.setValueAtKey(k, add(prop.keyValue(k)));
}
function anchor(px, py) {
var c = comp(), layers = selected(c, 1);
return undo("Anchor point", function () {
var done = 0;
for (var i = 0; i < layers.length; i++) {
var layer = layers[i];
if (!(layer instanceof AVLayer || layer instanceof TextLayer || layer instanceof ShapeLayer) || layer.locked) continue;
var tr = layer.property("ADBE Transform Group");
var ap = tr.property("ADBE Anchor Point"), pos = tr.property("ADBE Position");
if (ap.expressionEnabled || pos.expressionEnabled) continue;
if (layer.threeDLayer && (tr.property("ADBE Rotate X").value || tr.property("ADBE Rotate Y").value)) continue;
var r = layer.sourceRectAtTime(c.time, false), old = ap.value;
var dx = r.left + r.width * Number(px) - old[0], dy = r.top + r.height * Number(py) - old[1];
var s = tr.property("ADBE Scale").value, a = tr.property("ADBE Rotate Z").value * Math.PI / 180;
var x = dx * s[0] / 100, y = dy * s[1] / 100;
var mx = x * Math.cos(a) - y * Math.sin(a), my = x * Math.sin(a) + y * Math.cos(a);
shift(ap, [dx, dy, 0]);
if (pos.dimensionsSeparated) {
shift(tr.property("ADBE Position_0"), mx);
shift(tr.property("ADBE Position_1"), my);
} else shift(pos, [mx, my, 0]);
done++;
}
if (!done) throw new Error("No layer could be changed (locked, expression or 3D rotation)");
return "Anchor point moved on " + done + " layer(s)";
});
}
function stagger(frames) {
var c = comp(), layers = selected(c, 2), n = Number(frames);
if (!n) throw new Error("Enter a number of frames");
return undo("Stagger", function () {
var base = layers[0].inPoint;
for (var i = 1; i < layers.length; i++) base = Math.min(base, layers[i].inPoint);
for (var j = 0; j < layers.length; j++) {
var from = n > 0 ? j : layers.length - 1 - j;
layers[j].startTime += base + from * Math.abs(n) * c.frameDuration - layers[j].inPoint;
}
return layers.length + " layers staggered";
});
}
function trim() {
var c = comp(), layers = selected(c, 1), a = c.workAreaStart, b = a + c.workAreaDuration;
return undo("Trim to work area", function () {
var done = 0;
for (var i = 0; i < layers.length; i++) {
var l = layers[i], inP = l.inPoint, outP = l.outPoint;
if (l.locked || outP <= a || inP >= b) continue;
if (inP < a) l.inPoint = a;
l.outPoint = Math.min(outP, b);
done++;
}
if (!done) throw new Error("No selected layer crosses the work area");
return done + " layer(s) trimmed to the work area";
});
}
function sequenceBeats() {
var c = comp(), layers = selected(c, 1), m = c.markerProperty, beats = [];
for (var k = 1; k <= m.numKeys; k++) if (m.keyTime(k) >= c.time - c.frameDuration / 2) beats.push(m.keyTime(k));
if (beats.length < 2) throw new Error("Need at least 2 comp markers after the playhead");
return undo("Sequence on beats", function () {
var count = Math.min(layers.length, beats.length - 1);
for (var i = 0; i < count; i++) {
layers[i].startTime += beats[i] - layers[i].inPoint;
layers[i].outPoint = beats[i + 1];
}
return count + " layer(s) placed on the beats" + (count < layers.length ? ", not enough markers for the others" : "");
});
}
function saveFrame() {
var c = comp();
var file = File.saveDialog("Save the current frame", "PNG:*.png");
if (!file) return "Cancelled";
if (!/\.png$/i.test(file.name)) file = new File(file.fsName + ".png");
c.saveFrameToPng(c.time, file);
return "Frame saved: " + decodeURI(file.name);
}
function exportPresets(encoded) {
var file = File.saveDialog("Export Miku presets", "JSON:*.json");
if (!file) return false;
if (!/\.json$/i.test(file.name)) file = new File(file.fsName + ".json");
file.encoding = "UTF-8";
if (!file.open("w")) throw new Error("Cannot write the file");
file.write(decodeURIComponent(encoded));
file.close();
return true;
}
function importPresets() {
var file = File.openDialog("Import Miku presets", "JSON:*.json");
if (!file) return "";
file.encoding = "UTF-8";
if (!file.open("r")) throw new Error("Cannot read the file");
var text = file.read();
file.close();
return encodeURIComponent(text);
}
return { anchor: anchor, stagger: stagger, trim: trim, sequenceBeats: sequenceBeats, saveFrame: saveFrame,
exportPresets: exportPresets, importPresets: importPresets };
})();
function Miku_applyCurve(x1, y1, x2, y2) {
x1 = Number(x1); y1 = Number(y1); x2 = Number(x2); y2 = Number(y2);
var comp = app.project && app.project.activeItem;
if (!(comp instanceof CompItem)) return "ERROR:Open a composition first";
function clamp(v) { return Math.min(100, Math.max(0.1, v)); }
var outInf = clamp(x1 * 100), inInf = clamp((1 - x2) * 100);
var outRatio = y1 / (outInf / 100), inRatio = (1 - y2) / (inInf / 100);
var props = comp.selectedProperties, count = 0;
app.beginUndoGroup("Miku curve");
try {
for (var p = 0; p < props.length; p++) {
var pr = props[p];
if (pr.propertyType !== PropertyType.PROPERTY || !pr.canVaryOverTime) continue;
var keys = pr.selectedKeys;
for (var s = 0; s + 1 < keys.length; s++) {
var a = keys[s], b = keys[s + 1];
if (b !== a + 1) continue;
var dt = pr.keyTime(b) - pr.keyTime(a), v0 = pr.keyValue(a), v1 = pr.keyValue(b);
var spatial = pr.propertyValueType === PropertyValueType.TwoD_SPATIAL || pr.propertyValueType === PropertyValueType.ThreeD_SPATIAL;
var easeOut = [], easeIn = [], n = pr.keyOutTemporalEase(a).length;
for (var d = 0; d < n; d++) {
var dv = 1;
if (spatial) {
var sum = 0;
for (var c = 0; c < v0.length; c++) sum += Math.pow(v1[c] - v0[c], 2);
dv = Math.sqrt(sum);
} else if (typeof v0 === "number") dv = v1 - v0;
else if (n > 1) dv = v1[d] - v0[d];
easeOut.push(new KeyframeEase(outRatio * dv / dt, outInf));
easeIn.push(new KeyframeEase(inRatio * dv / dt, inInf));
}
pr.setInterpolationTypeAtKey(a, pr.keyInInterpolationType(a), KeyframeInterpolationType.BEZIER);
pr.setInterpolationTypeAtKey(b, KeyframeInterpolationType.BEZIER, pr.keyOutInterpolationType(b));
pr.setTemporalEaseAtKey(a, pr.keyInTemporalEase(a), easeOut);
pr.setTemporalEaseAtKey(b, easeIn, pr.keyOutTemporalEase(b));
count++;
}
}
} catch (e) { return "ERROR:" + e.toString() + " | line " + e.line; }
finally { app.endUndoGroup(); }
return count ? "ok:" + count : "ERROR:Select at least 2 neighbouring keyframes in the timeline";
}
function Miku_readCurve() {
try {
var comp = app.project && app.project.activeItem;
if (!(comp instanceof CompItem)) return "ERROR:Open a composition first";
var props = comp.selectedProperties;
for (var p = 0; p < props.length; p++) {
var pr = props[p];
if (pr.propertyType !== PropertyType.PROPERTY || !pr.canVaryOverTime) continue;
var keys = pr.selectedKeys;
for (var s = 0; s + 1 < keys.length; s++) {
var a = keys[s], b = keys[s + 1];
if (b !== a + 1) continue;
var outType = pr.keyOutInterpolationType(a), inType = pr.keyInInterpolationType(b);
if (outType === KeyframeInterpolationType.HOLD) continue;
var dt = pr.keyTime(b) - pr.keyTime(a), v0 = pr.keyValue(a), v1 = pr.keyValue(b), dim = 0, dv = 0, d;
var spatial = pr.propertyValueType === PropertyValueType.TwoD_SPATIAL || pr.propertyValueType === PropertyValueType.ThreeD_SPATIAL;
if (typeof v0 === "number") dv = v1 - v0;
else if (spatial) {
for (d = 0; d < v0.length; d++) dv += Math.pow(v1[d] - v0[d], 2);
dv = Math.sqrt(dv);
} else {
var n = pr.keyOutTemporalEase(a).length;
for (d = 0; d < n; d++) if (Math.abs(v1[d] - v0[d]) > Math.abs(dv)) { dv = v1[d] - v0[d]; dim = d; }
}
if (!dv) return "ERROR:Both keyframes have the same value";
var x1 = 0.25, y1 = 0.25, x2 = 0.75, y2 = 0.75;
if (outType === KeyframeInterpolationType.BEZIER) {
var out = pr.keyOutTemporalEase(a)[dim];
x1 = out.influence / 100; y1 = out.speed * dt / dv * x1;
}
if (inType === KeyframeInterpolationType.BEZIER) {
var inn = pr.keyInTemporalEase(b)[dim];
x2 = 1 - inn.influence / 100; y2 = 1 - inn.speed * dt / dv * (inn.influence / 100);
}
return "ok:" + [x1, y1, x2, y2].join(",");
}
}
return "ERROR:Select 2 neighbouring keyframes in the timeline";
} catch (e) { return "ERROR:" + e.toString(); }
}
if (typeof Miku === "undefined") var Miku = {};
Miku.Controller = (function () {
var state = "ready";
var lastError = "";
var lastProgress = null;
var lastItemName = "";
var currentMode = null;
var currentFormat = null;
var currentUrl = null;
var currentPointerFile = null;
var currentHandle = null;
var currentStage = null;
var lastActivityLog = "";
var lastActivityTime = 0;
var downloadedFile = null;
var ffmpegOutputPath = null;
var ffmpegDuration = 0;
function log(msg) { Miku.Utils.log(msg); }
function setState(s, err) {
state = s;
lastError = err || "";
}
function getSnapshot() {
return {
state: state,
error: lastError,
progress: lastProgress,
itemName: lastItemName
};
}
function startDownload(url, mode, options) {
if (state === "downloading" || state === "processing" || state === "importing") {
throw new Error("Un téléchargement est déjà en cours.");
}
url = (url || "").replace(/^\s+|\s+$/g, "");
if (!url) { throw new Error("L'URL est vide."); }
var ffmpegFolder = null;
try { ffmpegFolder = Miku.FFmpegModule.ffmpegFolder(); } catch (e) {}
var built = Miku.YtDlp.buildDownloadCommand(url, mode, options, ffmpegFolder);
currentMode = mode;
currentFormat = options.format || (mode === "audio" ? "wav" : "mp4");
currentUrl = url;
currentPointerFile = built.pointerFile;
lastProgress = null;
lastItemName = "";
log("URL : " + url);
log("Mode : " + mode + " — lancement de yt-dlp...");
setState("downloading");
currentHandle = Miku.Process.runDetached(built.exePath, built.args);
currentStage = "download";
lastActivityLog = "";
lastActivityTime = new Date().getTime();
}
function reset() {
currentHandle = null;
currentStage = null;
lastProgress = null;
setState("ready");
}
function cancel() {
if (!currentHandle || (state !== "downloading" && state !== "processing")) return;
Miku.Process.cancel(currentHandle);
log("Téléchargement annulé par l'utilisateur.");
Miku.Process.cleanup(currentHandle);
currentHandle = null;
currentStage = null;
lastProgress = null;
setState("ready");
}
function poll() {
if (!currentHandle || (state !== "downloading" && state !== "processing")) {
return getSnapshot();
}
var res = Miku.Process.poll(currentHandle);
if (res.log !== lastActivityLog) {
lastActivityLog = res.log;
lastActivityTime = new Date().getTime();
}
var now = new Date().getTime();
if (!res.finished && (now - lastActivityTime) > Miku.Config.get("watchdogTimeoutMs")) {
Miku.Process.cancel(currentHandle);
Miku.Process.cleanup(currentHandle);
currentHandle = null;
setState("error", "Aucune activité détectée depuis trop longtemps : le process semble bloqué.");
return getSnapshot();
}
if (currentStage === "download") {
var prog = Miku.YtDlp.parseProgress(res.log);
if (prog) lastProgress = prog;
else {
var lastLine = Miku.YtDlp.lastNonEmptyLine(res.log);
if (lastLine) lastProgress = { raw: lastLine };
}
if (res.finished) {
Miku.Process.cleanup(currentHandle);
if (res.exitCode !== 0) {
logProcessOutput(res.log);
setState("error", "yt-dlp a échoué (code " + res.exitCode + "). Voir le journal.");
return getSnapshot();
}
onDownloadFinished();
}
} else if (currentStage === "ffmpeg") {
var lastLine2 = Miku.YtDlp.lastNonEmptyLine(res.log);
var pct2 = parseFfmpegPercent(res.log);
if (pct2 !== null) lastProgress = { percent: pct2, raw: lastLine2 };
else if (lastLine2) lastProgress = { raw: lastLine2 };
if (res.finished) {
Miku.Process.cleanup(currentHandle);
if (res.exitCode !== 0) {
logProcessOutput(res.log);
setState("error", "FFmpeg a échoué (code " + res.exitCode + "). Voir le journal.");
return getSnapshot();
}
onFfmpegFinished();
}
}
return getSnapshot();
}
function logProcessOutput(rawLog) {
if (!rawLog) { log("(aucune sortie capturée)"); return; }
var lines = rawLog.split(/\r?\n/);
var meaningful = [];
for (var i = 0; i < lines.length; i++) {
var l = lines[i].replace(/^\s+|\s+$/g, "");
if (l) meaningful.push(l);
}
var tail = meaningful.slice(-15);
for (var j = 0; j < tail.length; j++) log(tail[j]);
}
var TIME_RE = /time=(\d+):(\d+):(\d+\.\d+)/;
function parseFfmpegPercent(logText) {
if (!logText || !ffmpegDuration) return null;
var lines = logText.split(/\r?\n/);
for (var i = lines.length - 1; i >= 0; i--) {
var m = TIME_RE.exec(lines[i]);
if (m) {
var seconds = (parseInt(m[1], 10) * 3600) + (parseInt(m[2], 10) * 60) + parseFloat(m[3]);
var pct = (seconds / ffmpegDuration) * 100;
if (pct > 99) pct = 99;
if (pct < 0) pct = 0;
return pct;
}
}
return null;
}
function onDownloadFinished() {
log("Téléchargement terminé.");
var pointerText = Miku.Utils.readTextFile(currentPointerFile);
if (!pointerText) {
setState("error", "Téléchargement terminé mais impossible de déterminer le fichier final " +
"(mets à jour yt-dlp : la version installée est probablement trop ancienne pour --print-to-file).");
return;
}
var finalPath = pointerText.split(/\r?\n/)[0].replace(/^\s+|\s+$/g, "");
if (currentMode === "gallery") finalPath = finalPath.replace(/\.[^\.\\\/]+$/, ".png");
if (!Miku.Utils.fileExistsAndNotEmpty(finalPath)) {
setState("error", "Le fichier téléchargé est introuvable ou vide : " + finalPath);
return;
}
downloadedFile = finalPath;
if (currentMode === "gallery" || currentMode === "audio") {
proceedToImport(finalPath);
return;
}
setState("processing");
log("Analyse du fichier avec ffprobe...");
try {
var probeData = Miku.FFmpegModule.probe(finalPath);
ffmpegDuration = (probeData && probeData.format && probeData.format.duration)
? parseFloat(probeData.format.duration) : 0;
var needsT = Miku.FFmpegModule.needsTranscode(probeData, currentMode, currentFormat);
if (!needsT) {
log("Fichier déjà compatible After Effects, pas de transcodage nécessaire.");
proceedToImport(finalPath);
return;
}
log("Transcodage FFmpeg nécessaire, lancement...");
var built = Miku.FFmpegModule.buildTranscodeCommand(finalPath, currentMode, currentFormat);
ffmpegOutputPath = built.outputPath;
currentHandle = Miku.Process.runDetached(built.exePath, built.args);
currentStage = "ffmpeg";
lastActivityLog = "";
lastActivityTime = new Date().getTime();
} catch (e) {
setState("error", e.message || String(e));
}
}
function onFfmpegFinished() {
log("Transcodage terminé.");
proceedToImport(ffmpegOutputPath);
}
function proceedToImport(path) {
setState("importing");
log("Import dans After Effects...");
try {
var item = Miku.AEImport.importFinalFile(path);
lastItemName = item.name;
log("Import réussi : " + item.name);
if (currentUrl) {
try { Miku.UrlHistory.record(currentUrl, item.name); } catch (eHist) {}
}
if (downloadedFile && downloadedFile !== path) {
try {
var oldFile = new File(downloadedFile);
if (oldFile.exists) oldFile.remove();
} catch (eCleanup) {}
}
setState("done");
} catch (e) {
setState("error", e.message || String(e));
}
}
return {
startDownload: startDownload,
reset: reset,
cancel: cancel,
poll: poll,
getSnapshot: getSnapshot
};
})();
if (typeof Miku === "undefined") var Miku = {};
Miku.Bridge = (function () {
function jsonStr(s) {
if (s === null || s === undefined) return "null";
s = String(s);
s = s.replace(/\\/g, "\\\\")
.replace(/"/g, '\\"')
.replace(/\r/g, "\\r")
.replace(/\n/g, "\\n")
.replace(/\t/g, "\\t")
.replace(/[\x00-\x1f]/g, " ");
return '"' + s + '"';
}
function jsonNum(n) {
if (n === null || n === undefined || isNaN(n)) return "null";
return String(n);
}
function jsonBool(b) { return b ? "true" : "false"; }
function encodeFlat(obj) {
var parts = [];
for (var k in obj) {
if (!obj.hasOwnProperty(k)) continue;
var v = obj[k];
var t = typeof v;
if (v === null || v === undefined) parts.push(jsonStr(k) + ":null");
else if (t === "number") parts.push(jsonStr(k) + ":" + jsonNum(v));
else if (t === "boolean") parts.push(jsonStr(k) + ":" + jsonBool(v));
else if (t === "object") parts.push(jsonStr(k) + ":" + encodeFlat(v));
else parts.push(jsonStr(k) + ":" + jsonStr(v));
}
return "{" + parts.join(",") + "}";
}
return {
jsonStr: jsonStr,
jsonNum: jsonNum,
jsonBool: jsonBool,
encodeFlat: encodeFlat
};
})();
var __mikuInstallHandle = null;
var __mikuLogBuffer = [];
function __mikuPushLog(line) {
__mikuLogBuffer.push(line);
if (__mikuLogBuffer.length > 300) __mikuLogBuffer.shift();
}
Miku.Utils.setLogListener(__mikuPushLog);
function __mikuForwardNewLog(text, lastLen) {
text = text || "";
if (text.length <= lastLen) return lastLen;
var newPart = text.substring(lastLen);
var lines = newPart.split(/\r?\n/);
for (var i = 0; i < lines.length; i++) {
var l = lines[i].replace(/^\s+|\s+$/g, "");
if (l) __mikuPushLog(l);
}
return text.length;
}
function Miku_setExtensionRoot(path) {
Miku.ExtensionRoot = path;
return "ok";
}
function Miku_getSettings() {
return Miku.Bridge.encodeFlat(Miku.Config.all());
}
function Miku_setSetting(key, value) {
try {
var v = String(value);
if (String(key) === "downloadFolder" && !v) v = Miku.Config.getDataRoot().fsName + "/downloads";
Miku.Config.set(String(key), v);
if (String(key) === "downloadFolder") { var d = new Folder(v); if (!d.exists) d.create(); }
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_checkDependencies() {
var ytdlp = "", ffmpeg = "", ffprobe = "", gallerydl = "", deno = "";
try { ytdlp = Miku.YtDlp.find() || ""; } catch (e) {}
try { ffmpeg = Miku.FFmpegModule.findFfmpeg() || ""; } catch (e) {}
try { ffprobe = Miku.FFmpegModule.findFfprobe() || ""; } catch (e) {}
try { gallerydl = Miku.YtDlp.gallerydlFind() || ""; } catch (e) {}
try { deno = Miku.YtDlp.denoFind() || ""; } catch (e) {}
var brewFound = false;
try { brewFound = !!Miku.Installer.findBrew(); } catch (e) {}
return Miku.Bridge.encodeFlat({
ytdlp: ytdlp, ffmpeg: ffmpeg, ffprobe: ffprobe, gallerydl: gallerydl, deno: deno,
platform: Miku.Utils.isWindows() ? "windows" : "mac",
brewFound: brewFound
});
}
function Miku_startDownload(url, mode, optionsJson) {
try {
var options = { playlist: false, subtitles: false, thumbnail: false, format: "", quality: "best" };
if (optionsJson) {
options.playlist = optionsJson.indexOf('"playlist":true') !== -1;
options.subtitles = optionsJson.indexOf('"subtitles":true') !== -1;
options.thumbnail = optionsJson.indexOf('"thumbnail":true') !== -1;
var m = /"format":"([a-z0-9]+)"/.exec(optionsJson);
if (m) options.format = m[1];
var q = /"quality":"([a-z0-9]+)"/.exec(optionsJson);
if (q) options.quality = q[1];
}
Miku.Controller.startDownload(url, mode, options);
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_cancelDownload() {
try { Miku.Controller.cancel(); return "ok"; }
catch (e) { return "ERROR:" + (e.message || e); }
}
function Miku_checkDuplicate(url) {
var found = null;
try { found = Miku.UrlHistory.check(url); } catch (e) {}
if (!found) return Miku.Bridge.encodeFlat({ found: false });
return Miku.Bridge.encodeFlat({ found: true, filename: found.filename, timestamp: found.timestamp });
}
function Miku_poll() {
var snap;
try {
snap = Miku.Controller.poll();
} catch (e) {
snap = { state: "error", error: (e.message || String(e)), progress: null, itemName: "" };
}
var progressJson = "null";
if (snap.progress) {
progressJson = Miku.Bridge.encodeFlat({
percent: (typeof snap.progress.percent === "number") ? snap.progress.percent : null,
size: snap.progress.size || null,
speed: snap.progress.speed || null,
eta: snap.progress.eta || null,
raw: snap.progress.raw || null
});
}
var logTail = __mikuLogBuffer.slice(-40).join("\n");
return "{" +
'"state":' + Miku.Bridge.jsonStr(snap.state) + "," +
'"error":' + Miku.Bridge.jsonStr(snap.error) + "," +
'"itemName":' + Miku.Bridge.jsonStr(snap.itemName) + "," +
'"progress":' + progressJson + "," +
'"log":' + Miku.Bridge.jsonStr(logTail) +
"}";
}
function Miku_reset() {
try { Miku.Controller.reset(); return "ok"; }
catch (e) { return "ERROR:" + (e.message || e); }
}
function Miku_openDownloadFolder() {
try {
var folder = new Folder(Miku.Config.get("downloadFolder"));
if (!folder.exists) folder.create();
folder.execute();
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
var VIDEO_EXTENSIONS = { mp4: 1, mov: 1, mkv: 1, webm: 1, avi: 1, m4v: 1 };
var AUDIO_EXTENSIONS = { mp3: 1, wav: 1, m4a: 1, flac: 1, ogg: 1 };
function Miku_listDownloads() {
try {
var folder = new Folder(Miku.Config.get("downloadFolder"));
if (!folder.exists) return "[]";
var entries = folder.getFiles();
var items = [];
for (var i = 0; i < entries.length; i++) {
var f = entries[i];
if (!(f instanceof File)) continue;
var ext = Miku.Utils.extname(f.fsName);
var category = VIDEO_EXTENSIONS[ext] ? "video" : (AUDIO_EXTENSIONS[ext] ? "audio" : null);
if (!category) continue;
var mtime = 0;
try { mtime = f.modified ? f.modified.getTime() : 0; } catch (eDate) {}
items.push({
name: Miku.Utils.basename(f.fsName),
path: f.fsName,
category: category,
size: f.length,
mtime: mtime
});
}
items.sort(function (a, b) { return b.mtime - a.mtime; });
var parts = [];
for (var j = 0; j < items.length; j++) parts.push(Miku.Bridge.encodeFlat(items[j]));
return "[" + parts.join(",") + "]";
} catch (e) {
return "[]";
}
}
function Miku_importDownload(path) {
try {
var item = Miku.AEImport.importFinalFile(path);
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_deleteDownload(path) {
try {
var folder = new Folder(Miku.Config.get("downloadFolder"));
var target = new File(path);
if (target.parent.fsName !== folder.fsName) {
return "ERROR:Chemin invalide.";
}
if (!target.exists) return "ERROR:Fichier introuvable.";
return target.remove() ? "ok" : "ERROR:Suppression impossible.";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_browseFolder() {
var f = Folder.selectDialog("Select folder");
return f ? f.fsName : "";
}
function Miku_browseFile() {
var f = File.openDialog("Choose a file");
return f ? f.fsName : "";
}
function Miku_browseMedia() {
var f = File.openDialog("Choose an image, GIF or video");
return f ? f.fsName : "";
}
function Miku_readClipboard() {
try {
var cmd = Miku.Utils.isWindows()
? 'powershell -NoProfile -Command "Get-Clipboard"'
: "pbpaste";
var clip = Miku.Process.runSync(cmd);
if (!clip) return "";
return clip.replace(/\r?\n$/, "");
} catch (e) {
return "";
}
}
var __mikuInstallTool = null;
var __mikuInstallManaged = false;
var __mikuInstallLogLen = 0;
function Miku_installStart(tool) {
try {
var result = Miku.Installer.start(tool);
__mikuInstallHandle = result.handle;
__mikuInstallTool = tool;
__mikuInstallManaged = result.managed;
__mikuInstallLogLen = 0;
__mikuPushLog("Installing " + tool + "...");
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_installPoll() {
if (!__mikuInstallHandle) {
return Miku.Bridge.encodeFlat({ finished: true, exitCode: 0, running: false });
}
var res = Miku.Process.poll(__mikuInstallHandle);
__mikuInstallLogLen = __mikuForwardNewLog(res.log, __mikuInstallLogLen);
if (res.finished) {
var handle = __mikuInstallHandle;
var tool = __mikuInstallTool;
var managed = __mikuInstallManaged;
__mikuInstallHandle = null;
__mikuInstallTool = null;
Miku.Process.cleanup(handle);
if (res.exitCode === 0 && tool && managed) {
try {
if (tool === "ffmpeg") {
Miku.Config.set("ffmpegPath", Miku.Installer.managedPath("ffmpeg"));
Miku.Config.set("ffprobePath", Miku.Installer.managedPath("ffprobe"));
} else if (tool === "ytdlp") {
Miku.Config.set("ytdlpPath", Miku.Installer.managedPath("ytdlp"));
} else if (tool === "gallerydl") {
Miku.Config.set("gallerydlPath", Miku.Installer.managedPath("gallerydl"));
} else if (tool === "deno") {
Miku.Config.set("denoPath", Miku.Installer.managedPath("deno"));
}
} catch (e) {}
}
}
return Miku.Bridge.encodeFlat({
finished: res.finished,
exitCode: res.finished ? res.exitCode : null,
running: !res.finished
});
}
function Miku_ytdlpVersion() {
try {
var ytdlp = Miku.YtDlp.find();
if (!ytdlp) return "";
var out = Miku.Process.runSyncArgv(ytdlp, ["--version"]);
return out ? out.replace(/^\s+|\s+$/g, "").split(/\r?\n/)[0] : "";
} catch (e) {
return "";
}
}
var __mikuUpdateHandle = null;
var __mikuUpdateLogLen = 0;
function Miku_ytdlpUpdateStart() {
try {
var ytdlp = Miku.YtDlp.find();
if (!ytdlp) throw new Error("yt-dlp introuvable.");
__mikuUpdateHandle = Miku.Process.runDetached(ytdlp, ["-U"]);
__mikuUpdateLogLen = 0;
__mikuPushLog("Checking for yt-dlp updates...");
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_ytdlpUpdatePoll() {
if (!__mikuUpdateHandle) {
return Miku.Bridge.encodeFlat({ finished: true, exitCode: 0, running: false, log: "" });
}
var res = Miku.Process.poll(__mikuUpdateHandle);
__mikuUpdateLogLen = __mikuForwardNewLog(res.log, __mikuUpdateLogLen);
var resultText = "";
if (res.finished) {
var handle = __mikuUpdateHandle;
__mikuUpdateHandle = null;
resultText = (res.log || "").replace(/^\s+|\s+$/g, "").split(/\r?\n/).slice(-1)[0] || "";
Miku.Process.cleanup(handle);
}
return Miku.Bridge.encodeFlat({
finished: res.finished,
exitCode: res.finished ? res.exitCode : null,
running: !res.finished,
log: resultText
});
}
function Miku_whisperCheckEnv() {
var pythonPath = "", pythonVer = "";
try {
pythonPath = Miku.Whisper.findPython() || "";
if (pythonPath) pythonVer = Miku.Whisper.pythonVersion(pythonPath);
} catch (e) {}
return Miku.Bridge.encodeFlat({
pythonFound: !!pythonPath,
pythonVersion: pythonVer
});
}
var __mikuWhisperCheckHandle = null;
function Miku_whisperCheckWhisperStart() {
try {
var pyExe = Miku.Whisper.findPython();
if (!pyExe) return "ERROR:Python introuvable.";
var code = "import sys\n" +
"try:\n" +
"    import whisper\n" +
"    print('WHISPER_OK:' + whisper.__version__)\n" +
"except Exception as e:\n" +
"    print('WHISPER_MISSING:' + str(e))\n";
var scriptPath = Miku.Config.get("tempFolder") + "/kizu_whisper_check.py";
Miku.Utils.writeTextFile(scriptPath, code);
__mikuWhisperCheckHandle = Miku.Process.runDetached(pyExe, [scriptPath]);
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_whisperCheckWhisperPoll() {
if (!__mikuWhisperCheckHandle) {
return Miku.Bridge.encodeFlat({ finished: true, installed: false, version: "" });
}
var res = Miku.Process.poll(__mikuWhisperCheckHandle);
if (!res.finished) {
return Miku.Bridge.encodeFlat({ finished: false, installed: false, version: "" });
}
var handle = __mikuWhisperCheckHandle;
__mikuWhisperCheckHandle = null;
Miku.Process.cleanup(handle);
var m = /WHISPER_OK:(\S+)/.exec(res.log || "");
return Miku.Bridge.encodeFlat({
finished: true,
installed: !!m,
version: m ? m[1] : ""
});
}
var __mikuWhisperEnvHandle = null;
var __mikuWhisperEnvPythonPath = null;
var __mikuWhisperEnvLogLen = 0;
function Miku_whisperInstallEnvStart(mode) {
if (__mikuWhisperEnvHandle) {
return "ERROR:Une installation est déjà en cours.";
}
try {
var built = Miku.Whisper.buildInstallEnvScript(mode === "python");
__mikuWhisperEnvHandle = Miku.Process.runDetachedScript(built.lines);
__mikuWhisperEnvPythonPath = built.pythonPath;
__mikuWhisperEnvLogLen = 0;
__mikuPushLog("Installing Python/Whisper environment...");
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_whisperInstallEnvPoll() {
if (!__mikuWhisperEnvHandle) {
return Miku.Bridge.encodeFlat({ finished: true, exitCode: 0, running: false });
}
var res = Miku.Process.poll(__mikuWhisperEnvHandle);
__mikuWhisperEnvLogLen = __mikuForwardNewLog(res.log, __mikuWhisperEnvLogLen);
if (res.finished) {
var handle = __mikuWhisperEnvHandle;
var pyPath = __mikuWhisperEnvPythonPath;
__mikuWhisperEnvHandle = null;
__mikuWhisperEnvPythonPath = null;
Miku.Process.cleanup(handle);
if (res.exitCode === 0 && pyPath) {
try { Miku.Config.set("pythonPath", pyPath); } catch (e) {}
}
}
return Miku.Bridge.encodeFlat({
finished: res.finished,
exitCode: res.finished ? res.exitCode : null,
running: !res.finished
});
}
function Miku_whisperListModels() {
var models = {};
try { models = Miku.Whisper.listModels(); } catch (e) {}
return Miku.Bridge.encodeFlat(models);
}
function Miku_whisperUninstallModel(modelName) {
try {
Miku.Whisper.uninstallModel(modelName);
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
var __mikuModelDownloadHandle = null;
var __mikuModelDownloadLogLen = 0;
function Miku_whisperDownloadModelStart(modelName) {
if (__mikuModelDownloadHandle) {
return "ERROR:Un téléchargement de modèle est déjà en cours.";
}
try {
var built = Miku.Whisper.buildDownloadModelCommand(modelName);
__mikuModelDownloadHandle = Miku.Process.runDetached(built.exePath, built.args);
__mikuModelDownloadLogLen = 0;
__mikuPushLog("Downloading Whisper model '" + modelName + "'...");
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_whisperDownloadModelPoll() {
if (!__mikuModelDownloadHandle) {
return Miku.Bridge.encodeFlat({ finished: true, exitCode: 0, running: false });
}
var res = Miku.Process.poll(__mikuModelDownloadHandle);
__mikuModelDownloadLogLen = __mikuForwardNewLog(res.log, __mikuModelDownloadLogLen);
if (res.finished) {
var handle = __mikuModelDownloadHandle;
__mikuModelDownloadHandle = null;
Miku.Process.cleanup(handle);
}
return Miku.Bridge.encodeFlat({
finished: res.finished,
exitCode: res.finished ? res.exitCode : null,
running: !res.finished
});
}
var __mikuCaptionsHandle = null;
var __mikuCaptionsOutputPath = null;
var __mikuCaptionsLogLen = 0;
function Miku_generateCaptionsStart(audioPath, modelName, wordsPerLine, language) {
if (__mikuCaptionsHandle) {
return "ERROR:Une transcription est déjà en cours.";
}
try {
var built = Miku.Whisper.buildTranscribeCommand(audioPath, modelName, parseInt(wordsPerLine, 10) || 6, language);
__mikuCaptionsHandle = Miku.Process.runDetached(built.exePath, built.args);
__mikuCaptionsOutputPath = built.outputPath;
__mikuCaptionsLogLen = 0;
__mikuPushLog("Transcribing with Whisper (" + modelName + ")...");
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_cancelCaptions() {
if (__mikuCaptionsHandle) {
try { Miku.Process.cancel(__mikuCaptionsHandle); } catch (e) {}
try { Miku.Process.cleanup(__mikuCaptionsHandle); } catch (e) {}
__mikuCaptionsHandle = null;
__mikuCaptionsOutputPath = null;
__mikuPushLog("Transcription cancelled.");
}
return "ok";
}
function Miku_generateCaptionsPoll() {
if (!__mikuCaptionsHandle) {
return Miku.Bridge.encodeFlat({ finished: true, exitCode: 0, running: false, layersCreated: 0, error: "" });
}
var res = Miku.Process.poll(__mikuCaptionsHandle);
__mikuCaptionsLogLen = __mikuForwardNewLog(res.log, __mikuCaptionsLogLen);
var layersCreated = 0;
var errorMsg = "";
var exitCode = null;
if (res.finished) {
var handle = __mikuCaptionsHandle;
var outputPath = __mikuCaptionsOutputPath;
__mikuCaptionsHandle = null;
__mikuCaptionsOutputPath = null;
Miku.Process.cleanup(handle);
exitCode = res.exitCode;
if (res.exitCode === 0) {
try {
layersCreated = Miku.Captions.importCaptionsFile(outputPath);
__mikuPushLog("Created " + layersCreated + " caption layer(s) in the active composition.");
} catch (eImport) {
errorMsg = eImport.message || String(eImport);
exitCode = 1;
}
} else {
errorMsg = "Whisper transcription failed (code " + res.exitCode + "). See log.";
}
}
return Miku.Bridge.encodeFlat({
finished: res.finished,
exitCode: exitCode,
running: !res.finished,
layersCreated: layersCreated,
error: errorMsg
});
}
function Miku_utilsPrecomposeSelected() {
try {
var count = Miku.AEUtils.precomposeSelectedIndividually();
return "ok:" + count;
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_utilsCreateAdjustmentLayer() {
try { Miku.AEUtils.createAdjustmentLayer(); return "ok"; }
catch (e) { return "ERROR:" + (e.message || e); }
}
function Miku_utilsCreateNull() {
try { Miku.AEUtils.createNull(); return "ok"; }
catch (e) { return "ERROR:" + (e.message || e); }
}
function Miku_utilsCreateCamera() {
try { Miku.AEUtils.createCamera(); return "ok"; }
catch (e) { return "ERROR:" + (e.message || e); }
}
function Miku_utilsCreateSolid(hexColor) {
try { Miku.AEUtils.createSolid(hexColor); return "ok"; }
catch (e) { return "ERROR:" + (e.message || e); }
}
function Miku_utilsCreateShapeLayer() {
try { Miku.AEUtils.createShapeLayer(); return "ok"; }
catch (e) { return "ERROR:" + (e.message || e); }
}
function Miku_utilsPurgeCache() {
try { Miku.AEUtils.purgeCache(); return "ok"; }
catch (e) { return "ERROR:" + (e.message || e); }
}
function Miku_utilsOrganizeProject() {
try {
var counts = Miku.AEUtils.organizeProject();
return Miku.Bridge.encodeFlat(counts);
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_effectsListFfx() {
try {
var folderPath = Miku.Config.get("effectsFolderPath");
if (!folderPath) return "[]";
var items = Miku.AEUtils.listFfxFiles(folderPath);
var parts = [];
for (var i = 0; i < items.length; i++) parts.push(Miku.Bridge.encodeFlat(items[i]));
return "[" + parts.join(",") + "]";
} catch (e) {
return "[]";
}
}
function Miku_effectsApply(ffxPath) {
try {
var count = Miku.AEUtils.applyFfxToSelectedLayers(ffxPath);
return "ok:" + count;
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_utilsAdjustKeyframes() {
try {
var count = Miku.AEUtils.adjustKeyframesToLayerDuration();
return "ok:" + count;
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_utilsAdjustLayerToBeats() {
try {
var result = Miku.AEUtils.adjustLayersToBeats();
return Miku.Bridge.encodeFlat(result);
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
var __mikuAutobeatCheckHandle = null;
function Miku_autobeatCheckLibrosaStart() {
try {
var info = Miku.AutoBeat.buildCheckLibrosaScriptFile();
if (!info) return "ERROR:Python introuvable.";
__mikuAutobeatCheckHandle = Miku.Process.runDetached(info.pyExe, [info.scriptPath]);
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_autobeatCheckLibrosaPoll() {
if (!__mikuAutobeatCheckHandle) {
return Miku.Bridge.encodeFlat({ finished: true, installed: false, version: "" });
}
var res = Miku.Process.poll(__mikuAutobeatCheckHandle);
if (!res.finished) {
return Miku.Bridge.encodeFlat({ finished: false, installed: false, version: "" });
}
var handle = __mikuAutobeatCheckHandle;
__mikuAutobeatCheckHandle = null;
Miku.Process.cleanup(handle);
var m = /LIBROSA_OK:(\S+)/.exec(res.log || "");
return Miku.Bridge.encodeFlat({
finished: true,
installed: !!m,
version: m ? m[1] : ""
});
}
var __mikuAutobeatInstallHandle = null;
var __mikuAutobeatInstallLogLen = 0;
function Miku_autobeatInstallStart() {
if (__mikuAutobeatInstallHandle) {
return "ERROR:Une installation est déjà en cours.";
}
try {
var lines = Miku.AutoBeat.buildInstallLibrosaScript();
__mikuAutobeatInstallHandle = Miku.Process.runDetachedScript(lines);
__mikuAutobeatInstallLogLen = 0;
__mikuPushLog("Installing librosa...");
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_autobeatInstallPoll() {
if (!__mikuAutobeatInstallHandle) {
return Miku.Bridge.encodeFlat({ finished: true, exitCode: 0, running: false });
}
var res = Miku.Process.poll(__mikuAutobeatInstallHandle);
__mikuAutobeatInstallLogLen = __mikuForwardNewLog(res.log, __mikuAutobeatInstallLogLen);
if (res.finished) {
var handle = __mikuAutobeatInstallHandle;
__mikuAutobeatInstallHandle = null;
Miku.Process.cleanup(handle);
}
return Miku.Bridge.encodeFlat({
finished: res.finished,
exitCode: res.finished ? res.exitCode : null,
running: !res.finished
});
}
var __mikuAutobeatHandle = null;
var __mikuAutobeatOutputPath = null;
var __mikuAutobeatLogLen = 0;
function Miku_autobeatGenerateStart(audioPath) {
if (__mikuAutobeatHandle) {
return "ERROR:Une détection est déjà en cours.";
}
try {
var built = Miku.AutoBeat.buildDetectBeatsCommand(audioPath);
__mikuAutobeatHandle = Miku.Process.runDetached(built.exePath, built.args);
__mikuAutobeatOutputPath = built.outputPath;
__mikuAutobeatLogLen = 0;
__mikuPushLog("Detecting beats...");
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_cancelAutobeat() {
if (__mikuAutobeatHandle) {
try { Miku.Process.cancel(__mikuAutobeatHandle); } catch (e) {}
try { Miku.Process.cleanup(__mikuAutobeatHandle); } catch (e) {}
__mikuAutobeatHandle = null;
__mikuAutobeatOutputPath = null;
__mikuPushLog("Beat detection cancelled.");
}
return "ok";
}
function Miku_autobeatGeneratePoll() {
if (!__mikuAutobeatHandle) {
return Miku.Bridge.encodeFlat({ finished: true, exitCode: 0, running: false, markersCreated: 0, tempo: null, error: "" });
}
var res = Miku.Process.poll(__mikuAutobeatHandle);
__mikuAutobeatLogLen = __mikuForwardNewLog(res.log, __mikuAutobeatLogLen);
var markersCreated = 0;
var tempo = null;
var errorMsg = "";
var exitCode = null;
if (res.finished) {
var handle = __mikuAutobeatHandle;
var outputPath = __mikuAutobeatOutputPath;
__mikuAutobeatHandle = null;
__mikuAutobeatOutputPath = null;
Miku.Process.cleanup(handle);
exitCode = res.exitCode;
if (res.exitCode === 0) {
try {
var result = Miku.AEUtils.importBeatsFile(outputPath);
markersCreated = result.count;
tempo = result.tempo;
__mikuPushLog("Created " + markersCreated + " beat marker(s)" +
(tempo ? " (tempo: " + tempo.toFixed(1) + " BPM)" : "") + ".");
} catch (eImport) {
errorMsg = eImport.message || String(eImport);
exitCode = 1;
}
} else {
errorMsg = "Beat detection failed (code " + res.exitCode + "). See log.";
}
}
return Miku.Bridge.encodeFlat({
finished: res.finished,
exitCode: exitCode,
running: !res.finished,
markersCreated: markersCreated,
tempo: tempo,
error: errorMsg
});
}
var __mikuVocalCheckHandle = null;
function Miku_vocalRemoverCheckDemucsStart() {
try {
var info = Miku.VocalRemover.buildCheckDemucsScriptFile();
if (!info) return "ERROR:Python introuvable.";
__mikuVocalCheckHandle = Miku.Process.runDetached(info.pyExe, [info.scriptPath]);
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_vocalRemoverCheckDemucsPoll() {
if (!__mikuVocalCheckHandle) {
return Miku.Bridge.encodeFlat({ finished: true, installed: false });
}
var res = Miku.Process.poll(__mikuVocalCheckHandle);
if (!res.finished) {
return Miku.Bridge.encodeFlat({ finished: false, installed: false });
}
var handle = __mikuVocalCheckHandle;
__mikuVocalCheckHandle = null;
Miku.Process.cleanup(handle);
var installed = (res.log || "").indexOf("DEMUCS_OK") !== -1;
return Miku.Bridge.encodeFlat({ finished: true, installed: installed });
}
var __mikuVocalInstallHandle = null;
var __mikuVocalInstallLogLen = 0;
function Miku_vocalRemoverInstallStart() {
if (__mikuVocalInstallHandle) {
return "ERROR:Une installation est déjà en cours.";
}
try {
var lines = Miku.VocalRemover.buildInstallDemucsScript();
__mikuVocalInstallHandle = Miku.Process.runDetachedScript(lines);
__mikuVocalInstallLogLen = 0;
__mikuPushLog("Installing demucs...");
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_vocalRemoverInstallPoll() {
if (!__mikuVocalInstallHandle) {
return Miku.Bridge.encodeFlat({ finished: true, exitCode: 0, running: false });
}
var res = Miku.Process.poll(__mikuVocalInstallHandle);
__mikuVocalInstallLogLen = __mikuForwardNewLog(res.log, __mikuVocalInstallLogLen);
if (res.finished) {
var handle = __mikuVocalInstallHandle;
__mikuVocalInstallHandle = null;
Miku.Process.cleanup(handle);
}
return Miku.Bridge.encodeFlat({
finished: res.finished,
exitCode: res.finished ? res.exitCode : null,
running: !res.finished
});
}
var __mikuVocalHandle = null;
var __mikuVocalOutputPath = null;
var __mikuVocalLogLen = 0;
function Miku_vocalRemoverGenerateStart(audioPath, modelName) {
if (__mikuVocalHandle) {
return "ERROR:Une séparation est déjà en cours.";
}
try {
var built = Miku.VocalRemover.buildSeparateVocalsCommand(audioPath, modelName);
__mikuVocalHandle = Miku.Process.runDetached(built.exePath, built.args);
__mikuVocalOutputPath = built.outputPath;
__mikuVocalLogLen = 0;
__mikuPushLog("Separating vocals from music...");
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_vocalRemoverListModels() {
var models = {};
try { models = Miku.VocalRemover.listModels(); } catch (e) {}
return Miku.Bridge.encodeFlat(models);
}
function Miku_vocalRemoverUninstallModel(modelName) {
try {
Miku.VocalRemover.uninstallModel(modelName);
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
var __mikuDemucsModelDownloadHandle = null;
var __mikuDemucsModelDownloadLogLen = 0;
function Miku_vocalRemoverDownloadModelStart(modelName) {
if (__mikuDemucsModelDownloadHandle) {
return "ERROR:Un téléchargement de modèle est déjà en cours.";
}
try {
var built = Miku.VocalRemover.buildDownloadModelCommand(modelName);
__mikuDemucsModelDownloadHandle = Miku.Process.runDetached(built.exePath, built.args);
__mikuDemucsModelDownloadLogLen = 0;
__mikuPushLog("Downloading demucs model '" + modelName + "'...");
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_vocalRemoverDownloadModelPoll() {
if (!__mikuDemucsModelDownloadHandle) {
return Miku.Bridge.encodeFlat({ finished: true, exitCode: 0, running: false });
}
var res = Miku.Process.poll(__mikuDemucsModelDownloadHandle);
__mikuDemucsModelDownloadLogLen = __mikuForwardNewLog(res.log, __mikuDemucsModelDownloadLogLen);
if (res.finished) {
var handle = __mikuDemucsModelDownloadHandle;
__mikuDemucsModelDownloadHandle = null;
Miku.Process.cleanup(handle);
}
return Miku.Bridge.encodeFlat({
finished: res.finished,
exitCode: res.finished ? res.exitCode : null,
running: !res.finished
});
}
function Miku_cancelVocalRemover() {
if (__mikuVocalHandle) {
try { Miku.Process.cancel(__mikuVocalHandle); } catch (e) {}
try { Miku.Process.cleanup(__mikuVocalHandle); } catch (e) {}
__mikuVocalHandle = null;
__mikuVocalOutputPath = null;
__mikuPushLog("Vocal separation cancelled.");
}
return "ok";
}
function Miku_vocalRemoverGeneratePoll() {
if (!__mikuVocalHandle) {
return Miku.Bridge.encodeFlat({ finished: true, exitCode: 0, running: false, itemName: "", error: "" });
}
var res = Miku.Process.poll(__mikuVocalHandle);
__mikuVocalLogLen = __mikuForwardNewLog(res.log, __mikuVocalLogLen);
var itemName = "";
var errorMsg = "";
var exitCode = null;
if (res.finished) {
var handle = __mikuVocalHandle;
var outputPath = __mikuVocalOutputPath;
__mikuVocalHandle = null;
__mikuVocalOutputPath = null;
Miku.Process.cleanup(handle);
exitCode = res.exitCode;
if (res.exitCode === 0 && (res.log || "").indexOf("VOCALS_OK") !== -1) {
try {
var item = Miku.AEImport.importFileIntoActiveComp(outputPath);
itemName = item.name;
__mikuPushLog("Imported \"" + itemName + "\" into the active composition.");
} catch (eImport) {
errorMsg = eImport.message || String(eImport);
exitCode = 1;
}
} else {
errorMsg = "Vocal separation failed (code " + res.exitCode + "). See log.";
exitCode = exitCode || 1;
}
}
return Miku.Bridge.encodeFlat({
finished: res.finished,
exitCode: exitCode,
running: !res.finished,
itemName: itemName,
error: errorMsg
});
}
function Miku_sfxListFiles() {
try {
var folderPath = Miku.Config.get("sfxFolderPath");
if (!folderPath) return "[]";
var items = Miku.Sfx.listSfxFiles(folderPath);
var parts = [];
for (var i = 0; i < items.length; i++) parts.push(Miku.Bridge.encodeFlat(items[i]));
return "[" + parts.join(",") + "]";
} catch (e) {
return "[]";
}
}
function Miku_sfxImport(filePath) {
try {
Miku.Sfx.importSfxAtCurrentTime(filePath);
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_flowframeListFolders() {
try {
var rootPath = Miku.Config.get("flowframeFolderPath");
if (!rootPath) return "[]";
var items = Miku.FlowFrame.listVideoSubfolders(rootPath);
var parts = [];
for (var i = 0; i < items.length; i++) parts.push(Miku.Bridge.encodeFlat(items[i]));
return "[" + parts.join(",") + "]";
} catch (e) {
return "[]";
}
}
function Miku_flowframeImport(folderPath, count) {
try {
var imported = Miku.FlowFrame.importRandomVideos(folderPath, parseInt(count, 10) || 1);
return "ok:" + imported;
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_projectFilesListAep() {
try {
var folderPath = Miku.Config.get("projectFilesFolderPath");
if (!folderPath) return "[]";
var items = Miku.ProjectFiles.listAepFiles(folderPath);
var parts = [];
for (var i = 0; i < items.length; i++) parts.push(Miku.Bridge.encodeFlat(items[i]));
return "[" + parts.join(",") + "]";
} catch (e) {
return "[]";
}
}
function Miku_projectFilesImport(pathsJoined) {
try {
var paths = pathsJoined ? pathsJoined.split("\n") : [];
var result = Miku.ProjectFiles.importAepFiles(paths);
return Miku.Bridge.encodeFlat(result);
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_overlayListFiles() {
try {
var folderPath = Miku.Config.get("overlayFolderPath");
if (!folderPath) return "[]";
var items = Miku.Overlay.listOverlayFiles(folderPath);
var parts = [];
for (var i = 0; i < items.length; i++) parts.push(Miku.Bridge.encodeFlat(items[i]));
return "[" + parts.join(",") + "]";
} catch (e) {
return "[]";
}
}
function Miku_overlayImport(filePath) {
try {
Miku.Overlay.importOverlayAtCurrentTime(filePath);
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function Miku_compSelected() {
try { return "ok:" + Miku.CompLibrary.timelineComp().name; } catch (e) { return "ERROR:" + (e.message || e); }
}
function Miku_compSave(name) {
try { return "ok:" + Miku.CompLibrary.save(name); } catch (e) { return "ERROR:" + Miku.CompLibrary.step() + " | " + e.toString() + " | line " + e.line; }
}
function Miku_compList() {
try {
var items = Miku.CompLibrary.list(), parts = [];
for (var i = 0; i < items.length; i++) parts.push(Miku.Bridge.encodeFlat(items[i]));
return "[" + parts.join(",") + "]";
} catch (e) { return "[]"; }
}
function Miku_compImport(path) {
try { return Miku.CompLibrary.importComp(path) ? "ok:timeline" : "ok:project"; } catch (e) { return "ERROR:" + (e.message || e); }
}
function Miku_compRemove(path) {
try { Miku.CompLibrary.remove(path); return "ok"; } catch (e) { return "ERROR:" + (e.message || e); }
}
function Miku_compOpenFolder() {
try { Miku.CompLibrary.root().execute(); return "ok"; } catch (e) { return "ERROR:" + (e.message || e); }
}
function __mikuTool(fn) { try { return "ok:" + fn(); } catch (e) { return "ERROR:" + (e.message || e); } }
function Miku_toolAnchor(x, y) { return __mikuTool(function () { return Miku.Tools.anchor(x, y); }); }
function Miku_toolStagger(n) { return __mikuTool(function () { return Miku.Tools.stagger(n); }); }
function Miku_toolTrim() { return __mikuTool(function () { return Miku.Tools.trim(); }); }
function Miku_toolSequence() { return __mikuTool(function () { return Miku.Tools.sequenceBeats(); }); }
function Miku_toolSaveFrame() { return __mikuTool(function () { return Miku.Tools.saveFrame(); }); }
function Miku_presetsExport(data) { return __mikuTool(function () { return Miku.Tools.exportPresets(data) ? "saved" : ""; }); }
function Miku_presetsImport() { return __mikuTool(function () { return Miku.Tools.importPresets(); }); }
Miku.ExtensionRoot = "";
Miku.Config.init();
Miku.Config.load();

var __mikuLalalHandle = null;
var __mikuLalalImport = false;
var __mikuLalalExt = "";
function __mikuLalalFile(name) {
var dir = new Folder(Folder.userData.fsName + "/Miku");
if (!dir.exists) dir.create();
return new File(dir.fsName + "/" + name);
}
function __mikuLalalWrite(name, text) {
var f = __mikuLalalFile(name);
f.encoding = "UTF-8"; f.open("w"); f.write(text); f.close();
return f;
}
function __mikuLalalArgs(job) {
var kf = __mikuLalalFile("lalal_key.txt");
var script = new File(__mikuLalalExt + "/python/lalal.py");
return [script.fsName, job.fsName, Miku.Config.get("downloadFolder"), kf.fsName];
}
function Miku_lalalLoadKey() {
var f = __mikuLalalFile("lalal_key.txt");
if (!f.exists) return "";
f.encoding = "UTF-8"; f.open("r"); var k = f.read(); f.close();
return k;
}
function Miku_lalalPickFiles() {
var picked = File.openDialog("Choose audio or video files", undefined, true);
if (!picked) return "";
if (!(picked instanceof Array)) picked = [picked];
var out = [];
for (var i = 0; i < picked.length; i++) out.push(picked[i].fsName);
return out.join("\n");
}
function Miku_lalalLayerFiles() {
var comp = app.project.activeItem;
if (!comp || !(comp instanceof CompItem)) return "ERROR:Open a composition first.";
var layers = comp.selectedLayers, out = [];
for (var i = 0; i < layers.length; i++) {
var src = layers[i].source;
if (src && src.file && src.file.exists) out.push(src.file.fsName);
}
return out.length ? out.join("\n") : "ERROR:Select a layer that comes from an audio or video file.";
}
function Miku_lalalBusy() { return __mikuLalalHandle ? "1" : ""; }
function Miku_lalalStart(extPath, jobJson, key, doImport) {
if (__mikuLalalHandle) return "ERROR:A LALAL.AI task is already running.";
try {
var py = Miku.VocalRemover.findPython();
if (!py) return "ERROR:Python not found. Use Install dependencies in the Vocals tab.";
__mikuLalalExt = extPath;
__mikuLalalImport = !!doImport;
__mikuLalalWrite("lalal_key.txt", key);
var job = __mikuLalalWrite("lalal_job.json", jobJson);
__mikuLalalHandle = Miku.Process.runDetached(py, __mikuLalalArgs(job));
return "ok";
} catch (e) {
return "ERROR:" + (e.message || e);
}
}
function __mikuLalalLines(text) {
return (text || "").replace(/\r/g, "").replace(/\s+$/, "").split("\n");
}
/* Returns "state\nmessage\ndata lines" */
function Miku_lalalPoll() {
if (!__mikuLalalHandle) return "done\n";
var res = Miku.Process.poll(__mikuLalalHandle);
var lines = __mikuLalalLines(res.log), msg = "", data = [], files = [];
for (var i = 0; i < lines.length; i++) {
var l = lines[i].replace(/^\uFEFF/, "");
if (l.indexOf("FILE:") === 0) files.push(decodeURIComponent(l.substring(5)));
else if (l.indexOf("MINUTES:") === 0 || l.indexOf("VOICE:") === 0) data.push(l);
else if (l && l !== "LALAL_OK" && l.indexOf("TASK:") !== 0) msg = l;
}
if (!res.finished) return "running\n" + msg;
Miku.Process.cleanup(__mikuLalalHandle);
__mikuLalalHandle = null;
var ok = res.exitCode === 0 && (res.log || "").indexOf("LALAL_OK") !== -1;
/* import what was downloaded even after an error: those minutes are already spent */
var importError = "";
if (__mikuLalalImport) {
for (var j = 0; j < files.length; j++) {
try { Miku.AEImport.importFileIntoActiveComp(files[j]); } catch (e) { importError = String(e.message || e); }
}
}
if (!ok) return "error\n" + msg + (files.length ? " (" + files.length + " file(s) already saved)" : "") + "\n";
if (importError) return "error\nSaved, but not added to the composition: " + importError + "\n";
if (files.length) msg = "Done. " + files.length + " file(s) " + (__mikuLalalImport ? "added to your composition." : "saved in the download folder.");
else msg = data.length ? "" : "Done.";
return "done\n" + msg + "\n" + data.join("\n");
}
function Miku_lalalCancel() {
if (!__mikuLalalHandle) return "ok";
var pid = Miku.Utils.readTextFile(__mikuLalalHandle.pidFile);
if (pid) {
pid = pid.replace(/[^0-9]/g, "");
system.callSystem(Miku.Utils.isWindows() ? "taskkill /PID " + pid + " /T /F" : '/bin/sh -c "pkill -TERM -P ' + pid + '; kill -TERM ' + pid + '"');
}
var lines = __mikuLalalLines(Miku.Utils.readTextFile(__mikuLalalHandle.logFile)), ids = [];
for (var i = 0; i < lines.length; i++) {
var m = /TASK:([0-9A-Za-z\-]+)/.exec(lines[i]);
if (m) ids.push('"' + m[1] + '"');
}
Miku.Process.cleanup(__mikuLalalHandle);
__mikuLalalHandle = null;
/* also stop the task on LALAL.AI, only the last one can still be running */
if (ids.length) {
try {
var job = __mikuLalalWrite("lalal_job.json", '{"action":"cancel","task_ids":[' + ids[ids.length - 1] + ']}');
Miku.Process.runSyncArgv(Miku.VocalRemover.findPython(), __mikuLalalArgs(job));
} catch (e) {}
}
return "ok";
}

function __mkRun(name, fn) {
try {
var comp = app.project.activeItem;
if (!comp || !(comp instanceof CompItem)) return "ERROR:Open a composition first.";
app.beginUndoGroup(name);
try { return fn(comp); } finally { app.endUndoGroup(); }
} catch (e) { return "ERROR:" + (e.message || e); }
}
function __mkSelected(comp) {
var out = [], s = comp.selectedLayers;
for (var i = 0; i < s.length; i++) out.push(s[i]);
return out;
}
function __mkRgb(hex) {
return [parseInt(hex.substr(1, 2), 16) / 255, parseInt(hex.substr(3, 2), 16) / 255, parseInt(hex.substr(5, 2), 16) / 255];
}
function __mkHex(c) {
var s = "#";
for (var i = 0; i < 3; i++) { var h = Math.round(c[i] * 255).toString(16); s += (h.length < 2 ? "0" : "") + h; }
return s;
}
function __mkFills(group, out) {
for (var i = 1; i <= group.numProperties; i++) {
var p = group.property(i);
if (p.matchName === "ADBE Vector Graphic - Fill") out.push(p.property("ADBE Vector Fill Color"));
else if (p.numProperties) __mkFills(p, out);
}
return out;
}
function Miku_applyColor(hex) {
return __mkRun("Miku - Color", function (comp) {
var layers = __mkSelected(comp), rgb = __mkRgb(hex), n = 0;
for (var i = 0; i < layers.length; i++) {
var l = layers[i];
if (l instanceof TextLayer) {
var sp = l.property("ADBE Text Properties").property("ADBE Text Document"), d = sp.value;
d.applyFill = true; d.fillColor = rgb;
if (sp.numKeys) sp.setValueAtTime(comp.time, d); else sp.setValue(d);
n++;
} else if (l instanceof ShapeLayer) {
var f = __mkFills(l.property("ADBE Root Vectors Group"), []);
for (var j = 0; j < f.length; j++) { if (f[j].numKeys) f[j].setValueAtTime(comp.time, rgb); else f[j].setValue(rgb); }
if (f.length) n++;
} else if (l.source && l.source.mainSource instanceof SolidSource) { l.source.mainSource.color = rgb; n++; }
}
return n ? "Color applied to " + n + " layer(s)." : "ERROR:Select a text, shape or solid layer.";
});
}
function Miku_pickColor() {
return __mkRun("Miku - Pick color", function (comp) {
var l = __mkSelected(comp)[0];
if (l instanceof TextLayer) { var d = l.property("ADBE Text Properties").property("ADBE Text Document").value; if (d.applyFill) return __mkHex(d.fillColor); }
if (l instanceof ShapeLayer) { var f = __mkFills(l.property("ADBE Root Vectors Group"), []); if (f.length) return __mkHex(f[0].value); }
if (l && l.source && l.source.mainSource instanceof SolidSource) return __mkHex(l.source.mainSource.color);
return "ERROR:Select a text, shape or solid layer.";
});
}
function Miku_bulkRename(base, find, rep) {
return __mkRun("Miku - Rename", function (comp) {
var layers = __mkSelected(comp);
if (!layers.length) return "ERROR:Select layers first.";
if (!base && !find) return "ERROR:Type a new name or a text to find.";
layers.sort(function (a, b) { return a.index - b.index; });
for (var i = 0; i < layers.length; i++) {
if (base) {
var m = base.match(/#+/), num = String(i + 1);
if (m) { while (num.length < m[0].length) num = "0" + num; layers[i].name = base.replace(m[0], num); }
else layers[i].name = base + " " + num;
} else layers[i].name = layers[i].name.split(find).join(rep);
}
return layers.length + " layer(s) renamed.";
});
}
function __mkTargets(comp, text) {
if (text) {
var l = comp.layers.addText(text);
l.startTime = comp.time;
return [l];
}
return __mkSelected(comp);
}
function __mkKeys(prop, t, times, values) {
for (var i = 0; i < times.length; i++) prop.setValueAtTime(t + times[i], values[i]);
}
function Miku_textAnim(kind, text) {
return __mkRun("Miku - Text animation", function (comp) {
var layers = __mkTargets(comp, text), n = 0;
for (var i = 0; i < layers.length; i++) {
var l = layers[i];
if (!(l instanceof TextLayer)) continue;
var tr = l.property("ADBE Transform Group"), t = Math.max(comp.time, l.inPoint);
var op = tr.property("ADBE Opacity");
if (kind === "pop") {
var sc = tr.property("ADBE Scale"), v = sc.value;
__mkKeys(sc, t, [0, 0.2, 0.32], [[0, 0, v[2]], [v[0] * 1.15, v[1] * 1.15, v[2]], v]);
} else if (kind === "slide") {
var pos = tr.property("ADBE Position");
if (pos.dimensionsSeparated) pos = tr.property("ADBE Position_1");
var p = pos.value;
__mkKeys(pos, t, [0, 0.4], [p instanceof Array ? [p[0], p[1] + 80, p[2]] : p + 80, p]);
__mkKeys(op, t, [0, 0.3], [0, 100]);
} else if (kind === "fade") {
__mkKeys(op, t, [0, 0.6], [0, 100]);
} else {
var an = l.property("ADBE Text Properties").property("ADBE Text Animators").addProperty("ADBE Text Animator");
var props = an.property("ADBE Text Animator Properties");
props.addProperty("ADBE Text Opacity").setValue(0);
if (kind === "blur") props.addProperty("ADBE Text Blur").setValue([40, 40]);
var sel = an.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
__mkKeys(sel.property("ADBE Text Percent Start"), t, [0, 1], [0, 100]);
}
n++;
}
return n ? "Animation added to " + n + " text layer(s)." : "ERROR:Type a text or select a text layer.";
});
}
function __mkAnimDir() {
var a = new Folder(Folder.userData.fsName + "/Miku"); if (!a.exists) a.create();
var d = new Folder(a.fsName + "/textanims"); if (!d.exists) d.create();
return d;
}
function Miku_importAnims() {
var picked = File.openDialog("Choose .ffx presets", undefined, true);
if (!picked) return "Import cancelled.";
if (!(picked instanceof Array)) picked = [picked];
var dir = __mkAnimDir().fsName, n = 0, exts = [".gif", ".png"];
for (var i = 0; i < picked.length; i++) {
var f = picked[i];
if (!/\.ffx$/i.test(f.fsName)) continue;
var name = decodeURI(f.name);
if (f.copy(dir + "/" + name)) n++;
for (var j = 0; j < exts.length; j++) {
var prev = new File(f.fsName.replace(/\.ffx$/i, exts[j]));
if (prev.exists) prev.copy(dir + "/" + name.replace(/\.ffx$/i, exts[j]));
}
}
return n + " preset(s) imported.";
}
function Miku_listAnims() {
var files = __mkAnimDir().getFiles(), out = [];
for (var i = 0; i < files.length; i++) {
var f = files[i];
if (!(f instanceof File) || !/\.ffx$/i.test(f.fsName)) continue;
var stem = f.fsName.replace(/\.ffx$/i, ""), prev = "";
if (new File(stem + ".gif").exists) prev = stem + ".gif"; else if (new File(stem + ".png").exists) prev = stem + ".png";
out.push(decodeURI(f.name).replace(/\.ffx$/i, "") + "|" + f.fsName + "|" + prev);
}
return out.join("\n");
}
function Miku_removeAnim(path) {
var stem = path.replace(/\.ffx$/i, ""), ext = [".ffx", ".gif", ".png"];
for (var i = 0; i < ext.length; i++) { var f = new File(stem + ext[i]); if (f.exists) f.remove(); }
return "ok";
}
function Miku_applyAnim(path, text) {
return __mkRun("Miku - Text preset", function (comp) {
var preset = new File(path);
if (!preset.exists) return "ERROR:Preset not found.";
var layers = __mkTargets(comp, text);
if (!layers.length) return "ERROR:Type a text or select a layer.";
for (var i = 0; i < layers.length; i++) {
for (var j = 1; j <= comp.numLayers; j++) comp.layer(j).selected = false;
layers[i].selected = true;
layers[i].applyPreset(preset);
}
return "Preset applied to " + layers.length + " layer(s).";
});
}

var __mikuSilence = null;
function Miku_silenceStart(db, minDur) {
try {
if (__mikuSilence && !__mikuSilence.log) return "ERROR:Already working on a layer.";
__mikuSilence = null;
var comp = app.project.activeItem;
if (!comp || !(comp instanceof CompItem)) return "ERROR:Open a composition first.";
if (comp.selectedLayers.length !== 1) return "ERROR:Select one layer with audio.";
var l = comp.selectedLayers[0];
if (!l.hasAudio || !l.source || !l.source.file) return "ERROR:Select a video or audio file layer (not a precomp).";
if (l.timeRemapEnabled || l.stretch <= 0) return "ERROR:Remove time remapping or reverse first.";
var ff = Miku.FFmpegModule.findFfmpeg();
if (!ff) return "ERROR:FFmpeg not found. Install it from Settings.";
var handle = Miku.Process.runDetached(ff, ["-hide_banner", "-nostats", "-i", l.source.file.fsName, "-vn", "-af", "silencedetect=noise=" + db + "dB:d=" + minDur, "-f", "null", "-"]);
__mikuSilence = { handle: handle, comp: comp, layer: l };
return "ok";
} catch (e) { return "ERROR:" + (e.message || e); }
}
function __mikuSilenceRanges(log) {
var out = [], lines = String(log).split("\n"), start = null;
for (var i = 0; i < lines.length; i++) {
var a = lines[i].match(/silence_start:\s*(-?[0-9.]+)/), b = lines[i].match(/silence_end:\s*(-?[0-9.]+)/);
if (a) start = Math.max(0, parseFloat(a[1]));
if (b && start !== null) { out.push([start, parseFloat(b[1])]); start = null; }
}
if (start !== null) out.push([start, 1e9]);
return out;
}
function Miku_silencePoll(pad, closeGaps, apply) {
if (!__mikuSilence) return "Ready";
var job = __mikuSilence;
if (!job.log) {
var res = Miku.Process.poll(job.handle);
if (!res.finished) return "running";
Miku.Process.cleanup(job.handle);
if (res.exitCode !== 0) { __mikuSilence = null; return "ERROR:FFmpeg could not read this file."; }
job.log = res.log || " ";
}
try {
var l = job.layer, k = l.stretch / 100, st = l.startTime, inT = l.inPoint, outT = l.outPoint;
var from = (inT - st) / k, to = (outT - st) / k, ranges = __mikuSilenceRanges(job.log), keep = [], cur = from;
for (var i = 0; i < ranges.length; i++) {
var s = ranges[i][0] + pad, e = ranges[i][1] - pad;
if (ranges[i][0] <= from) s = from;
if (ranges[i][1] >= to) e = to;
s = Math.max(s, cur); e = Math.min(e, to);
if (e <= s) continue;
if (s - cur > 0.02) keep.push([cur, s]);
cur = e;
}
if (to - cur > 0.02) keep.push([cur, to]);
if (cur === from) return "No silence found. Try a higher dB value, like -30.";
if (!keep.length) return "Everything is below the threshold. Try a lower dB value, like -45.";
if (keep.length > 300) return "ERROR:Too many cuts. Raise the minimum silence.";
if (!apply) {
var kept = 0;
for (var q = 0; q < keep.length; q++) kept += keep[q][1] - keep[q][0];
return "PREVIEW:" + keep.length + " clip(s), " + ((to - from - kept) * k).toFixed(1) + " s of silence to remove.";
}
__mikuSilence = null;
app.beginUndoGroup("Miku - Cut silences");
try {
var place = inT, removed = (to - from) * k;
for (var j = 0; j < keep.length; j++) {
var d = l.duplicate(), a = st + keep[j][0] * k, len = (keep[j][1] - keep[j][0]) * k;
var shift = closeGaps ? a - place : 0;
d.startTime = st - shift;
d.inPoint = a - shift;
d.outPoint = a - shift + len;
d.name = l.name + " " + (j + 1);
place += len; removed -= len;
}
if (l.hasVideo) l.enabled = false;
l.audioEnabled = false;
} finally { app.endUndoGroup(); }
return "Done: " + keep.length + " clip(s), " + removed.toFixed(1) + " s of silence removed.";
} catch (err) { return "ERROR:" + (err.message || err); }
}

function Miku_openLink(url) {
if (!/^https:\/\/[A-Za-z0-9._~:\/?#=%+-]+$/.test(url)) return "ERROR:Invalid link.";
system.callSystem($.os.indexOf("Windows") !== -1 ? 'cmd /c start "" "' + url + '"' : 'open "' + url + '"');
return "ok";
}
