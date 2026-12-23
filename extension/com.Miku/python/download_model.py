"""
Kizu - download_model.py
Télécharge (ou vérifie déjà présent) un modèle Whisper dans un dossier
donné. Appelé par Kizu via : python download_model.py <model_name> <download_root>
"""
import sys


def main():
    if len(sys.argv) < 3:
        print("Usage: download_model.py <model_name> <download_root>", flush=True)
        sys.exit(2)

    name = sys.argv[1]
    download_root = sys.argv[2]

    print("Loading whisper module...", flush=True)
    import whisper

    print("Downloading model '%s' (this can take a while for larger models)..." % name, flush=True)
    whisper.load_model(name, download_root=download_root)
    print("MODEL_OK:%s" % name, flush=True)


if __name__ == "__main__":
    main()
