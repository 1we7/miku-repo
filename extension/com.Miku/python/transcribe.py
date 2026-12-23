"""
Kizu - transcribe.py
Transcrit un fichier audio avec Whisper (timestamps mot-à-mot), regroupe
les mots en lignes de sous-titres selon --words-per-line, écrit le résultat
dans un fichier texte simple (une ligne par sous-titre) :

    <start_secondes>\t<end_secondes>\t<texte>

Un format texte simple plutôt que JSON : plus facile et plus fiable à
relire depuis ExtendScript, qui n'a pas de parseur JSON natif garanti
selon les versions.

Appelé par Kizu via :
    python transcribe.py --audio <path> --model <name> --model-dir <path>
                          --language <code|auto> --words-per-line <n>
                          --output <path> [--ffmpeg-dir <path>]
"""
import argparse
import os
import sys


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--audio", required=True)
    parser.add_argument("--model", required=True)
    parser.add_argument("--model-dir", required=True)
    parser.add_argument("--language", default="auto")
    parser.add_argument("--words-per-line", type=int, default=6)
    parser.add_argument("--output", required=True)
    parser.add_argument("--ffmpeg-dir", default="")
    args = parser.parse_args()

    # Whisper appelle "ffmpeg" via subprocess (résolu dans le PATH) pour
    # décoder l'audio. Le ffmpeg géré par Kizu n'est pas forcément sur le
    # PATH système -> on l'ajoute explicitement à l'environnement de CE
    # process avant d'importer whisper.
    if args.ffmpeg_dir:
        os.environ["PATH"] = args.ffmpeg_dir + os.pathsep + os.environ.get("PATH", "")

    print("Loading whisper module...", flush=True)
    import whisper

    print("Loading model '%s'..." % args.model, flush=True)
    model = whisper.load_model(args.model, download_root=args.model_dir)

    lang = None if args.language == "auto" else args.language

    print("Transcribing (this can take a while depending on model size and audio length)...", flush=True)
    result = model.transcribe(args.audio, language=lang, word_timestamps=True, verbose=True)

    words = []
    for seg in result.get("segments", []) or []:
        for w in (seg.get("words", []) or []):
            text = (w.get("word") or "").strip()
            if not text:
                continue
            words.append((w.get("start", seg.get("start", 0.0)), w.get("end", seg.get("end", 0.0)), text))

    if not words:
        print("No words recognized in the audio.", flush=True)
        with open(args.output, "w", encoding="utf-8") as f:
            f.write("")
        return

    # Regroupe jusqu'à N mots par sous-titre, MAIS coupe plus tôt dès qu'un
    # silence significatif sépare deux mots (fin de phrase, respiration...).
    # Objectif : rester collé à l'endroit réel où la voix parle plutôt que
    # de forcer un découpage rigide tous les N mots, qui pouvait faire
    # apparaître un sous-titre pendant un silence ou décaler la synchro
    # perçue quand une phrase est dite très vite.
    GAP_THRESHOLD = 0.6  # secondes de silence au-delà desquelles on coupe

    def flush_chunk(chunk):
        start = chunk[0][0]
        end = chunk[-1][1]
        text = " ".join(w[2] for w in chunk)
        text = text.replace("\t", " ").replace("\r", " ").replace("\n", " ")
        return "%.3f\t%.3f\t%s" % (start, end, text)

    n = max(1, args.words_per_line)
    lines = []
    current = []

    for w in words:
        if current:
            gap = w[0] - current[-1][1]
            if gap > GAP_THRESHOLD or len(current) >= n:
                lines.append(flush_chunk(current))
                current = []
        current.append(w)

    if current:
        lines.append(flush_chunk(current))

    with open(args.output, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

    print("CAPTIONS_OK:%d" % len(lines), flush=True)


if __name__ == "__main__":
    main()
