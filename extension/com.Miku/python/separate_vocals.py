"""
Kizu - separate_vocals.py
Sépare les voix de la musique dans un fichier audio via Demucs (Meta AI
Research, https://github.com/facebookresearch/demucs) — modèle "htdemucs"
par défaut, --two-stems vocals pour ne produire que vocals.wav (pas de
séparation batterie/basse/autre inutile ici).

Le premier lancement télécharge le modèle (plusieurs centaines de Mo),
c'est normal et ne se reproduit pas aux lancements suivants.

Appelé par Kizu via :
    python separate_vocals.py --audio <path> --output <path> --work-dir <path>
                               --model <name> --cache-dir <path>
"""
import argparse
import os
import shutil
import sys


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--audio", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--work-dir", required=True)
    parser.add_argument("--model", default="htdemucs")
    parser.add_argument("--cache-dir", default="")
    args = parser.parse_args()
    # a path with unusual characters must not crash the final print
    sys.stdout.reconfigure(errors="replace")

    if args.cache_dir:
        # Même dossier de cache isolé par modèle que download_demucs_model.py
        # (voir ce fichier pour l'explication) — DOIT être posé AVANT
        # d'importer demucs/torch.
        os.environ["TORCH_HOME"] = args.cache_dir

    print("Loading vocal separation model (first run downloads it, can take a while)...", flush=True)
    import demucs.separate

    print("Separating vocals from music...", flush=True)
    demucs.separate.main([
        "-n", args.model,
        "--two-stems", "vocals",
        "-o", args.work_dir,
        args.audio
    ])

    # Localise le fichier vocals.wav généré par demucs. Structure de sortie
    # habituelle : <work_dir>/<model_name>/<track_name>/vocals.wav — on
    # parcourt le dossier plutôt que de supposer le chemin exact, pour rester
    # robuste aux variations de version de demucs.
    found = None
    for root, dirs, files in os.walk(args.work_dir):
        for f in files:
            if f == "vocals.wav":
                found = os.path.join(root, f)
                break
        if found:
            break

    if not found:
        print("VOCALS_ERROR:vocals.wav not found in demucs output", flush=True)
        return

    shutil.copy(found, args.output)
    # the separated tracks weigh hundreds of MB and are no longer needed
    shutil.rmtree(args.work_dir, ignore_errors=True)
    print("VOCALS_OK:%s" % args.output, flush=True)


if __name__ == "__main__":
    main()
