"""LALAL.AI API v1: stems, voice cleaning, music removal, voice change. Standard library only.

Usage: lalal.py <job.json> <output folder> <key file>
"""
import json, os, re, sys, time, urllib.error, urllib.request
from urllib.parse import quote

API = "https://www.lalal.ai/api/v1/"


def say(msg):
    # ASCII only: the Windows console encoding would garble accented text
    print(msg.encode("ascii", "replace").decode(), flush=True)


def call(path, key, data=None, headers=None):
    h = {"X-License-Key": key}
    h.update(headers or {})
    req = urllib.request.Request(API + path, data=data, headers=h, method="POST")
    with urllib.request.urlopen(req, timeout=300) as r:
        raw = r.read()
    return json.loads(raw) if raw.strip() else {}


def post_json(path, key, body):
    return call(path, key, json.dumps(body).encode(), {"Content-Type": "application/json"})


def requests_for(job):
    """One (endpoint, presets) pair per task to run on each file."""
    op, extra = job["op"], {}
    if job.get("dereverb"):
        extra["dereverb_enabled"] = True
    splitter = job.get("splitter") or "auto"
    if op == "clean":
        return [("split/voice_clean/", dict(extra, stem="voice", noise_cancelling_level=job["noise"], splitter=splitter))]
    if op == "music":
        return [("split/demuser/", dict(extra, stem="music"))]
    if op == "voice":
        presets = dict(extra, voice_pack_id=job["voice"], accent=job["accent"],
                       tonality_reference=job["tonality"], dereverb_enabled=bool(job.get("dereverb")))
        if splitter != "auto":
            presets["splitter"] = splitter
        return [("change_voice/", presets)]
    out = []
    for stem in job["stems"]:
        presets = dict(extra, stem=stem, extraction_level=job["extraction"], splitter=splitter)
        if stem == "vocals" and job.get("multivocal"):
            presets["multivocal"] = "lead_back"
        out.append(("split/stem_separator/", presets))
    return out


def wait(task, key, step):
    while True:
        info = post_json("check/", key, {"task_ids": [task]})["result"][task]
        status = info.get("status")
        if status == "success":
            return info["result"]["tracks"]
        if status != "progress":
            raise RuntimeError("Task %s: %s" % (status, info.get("error") or json.dumps(info)))
        say("%s %s%%" % (step, info.get("progress", 0)))
        time.sleep(5)


def download(track, key, out_dir, stem_name, fallback_ext):
    req = urllib.request.Request(track["url"], headers={"X-License-Key": key})
    with urllib.request.urlopen(req, timeout=300) as r:
        ext = os.path.splitext(r.headers.get_filename() or "")[1] \
            or os.path.splitext(track["url"].split("?")[0])[1] or fallback_ext
        label = re.sub(r"[^\w-]+", "_", str(track.get("label") or track.get("type") or "track"))
        base = os.path.join(out_dir, "%s_%s_%d" % (stem_name, label, int(time.time())))
        path, n = base + ext, 2
        while os.path.exists(path):
            path, n = "%s_%d%s" % (base, n, ext), n + 1
        with open(path, "wb") as f:
            while True:
                chunk = r.read(65536)
                if not chunk:
                    break
                f.write(chunk)
    say("FILE:" + quote(path, safe=""))


def process(job, out_dir, key):
    files, tasks = job["files"], requests_for(job)
    for i, audio in enumerate(files):
        name = os.path.basename(audio)
        prefix = "[%d/%d] " % (i + 1, len(files))
        say(prefix + "Uploading...")
        with open(audio, "rb") as f:
            source = call("upload/", key, f, {
                "Content-Disposition": "attachment; filename*=utf-8''" + quote(name),
                "Content-Type": "application/octet-stream",
                "Content-Length": str(os.path.getsize(audio))})["id"]
        for n, (endpoint, presets) in enumerate(tasks):
            step = prefix + "Processing %d/%d..." % (n + 1, len(tasks))
            say(step)
            task = post_json(endpoint, key, {"source_id": source, "presets": presets})["task_id"]
            say("TASK:" + task)
            tracks = wait(task, key, step)
            want = "both" if job["op"] == "voice" else job.get("output", "both")
            chosen = [t for t in tracks if want == "both" or (t.get("type") == "back") == (want == "back")]
            for track in chosen or tracks:
                download(track, key, out_dir, os.path.splitext(name)[0], os.path.splitext(name)[1])
        if job.get("remove"):
            try:
                post_json("delete/", key, {"source_id": source})
            except Exception as e:
                say("Could not delete from LALAL.AI: %s" % e)


def main():
    job_file, out_dir, key_file = sys.argv[1:4]
    with open(job_file, encoding="utf-8-sig") as f:
        job = json.load(f)
    with open(key_file, encoding="utf-8-sig") as f:
        key = f.read().strip()
    action = job["action"]
    if action == "minutes":
        say("MINUTES:%s" % call("limits/minutes_left/", key)["minutes_left"])
    elif action == "voices":
        say("Loading voices...")
        for pack in call("voice_packs/list/", key)["packs"]:
            if pack.get("ready_to_use"):
                say("VOICE:%s|%s" % (quote(pack["pack_id"]), quote(pack["name"])))
    elif action == "cancel":
        post_json("cancel/", key, {"task_ids": job["task_ids"]})
    else:
        process(job, out_dir, key)
    say("LALAL_OK")


if __name__ == "__main__":
    try:
        main()
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", "replace").replace("\n", " ")[:200]
        say("ERROR: LALAL.AI answered %s %s" % (e.code, body))
        sys.exit(1)
    except Exception as e:
        say("ERROR: %s" % e)
        sys.exit(1)
