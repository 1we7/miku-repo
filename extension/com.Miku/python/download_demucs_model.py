"""
Kizu - download_demucs_model.py
Télécharge (ou vérifie déjà présent) un modèle Demucs donné, isolé dans son
propre dossier de cache via TORCH_HOME — chaque modèle a son dossier dédié,
ce qui permet de savoir avec certitude s'il est installé et de le supprimer
proprement sans connaître la structure interne exacte du cache de Demucs.

Appelé par Kizu via : python download_demucs_model.py --model <name> --cache-dir <path>
"""
import argparse
import os


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", required=True)
    parser.add_argument("--cache-dir", required=True)
    args = parser.parse_args()

    # TORCH_HOME : variable d'environnement standard PyTorch, respectée par
    # torch.hub (que demucs utilise pour ses modèles pré-entraînés) — DOIT
    # être posée AVANT d'importer demucs/torch.
    os.environ["TORCH_HOME"] = args.cache_dir

    print("Loading demucs module...", flush=True)
    from demucs.pretrained import get_model

    print("Downloading model '%s' (this can take a while for larger models)..." % args.model, flush=True)
    get_model(args.model)
    print("MODEL_OK:%s" % args.model, flush=True)


if __name__ == "__main__":
    main()
