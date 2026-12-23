"""
Kizu - detect_beats.py
Détecte le tempo et les temps de battement d'un fichier audio via librosa
(bibliothèque standard pour l'analyse audio en Python), et écrit le résultat
dans un fichier texte simple :

    TEMPO\t<bpm>
    <temps du battement 1 en secondes>
    <temps du battement 2 en secondes>
    ...

Un format texte simple plutôt que JSON : plus facile et plus fiable à
relire depuis ExtendScript, qui n'a pas de parseur JSON natif garanti
selon les versions.

Appelé par Kizu via : python detect_beats.py --audio <path> --output <path>
"""
import argparse


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--audio", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()

    print("Loading audio analysis library...", flush=True)
    import librosa

    print("Loading audio...", flush=True)
    y, sr = librosa.load(args.audio, sr=None, mono=True)

    print("Detecting tempo and beats...", flush=True)
    tempo, beat_frames = librosa.beat.beat_track(y=y, sr=sr)
    beat_times = librosa.frames_to_time(beat_frames, sr=sr)

    # Selon la version de librosa, tempo peut être un scalaire ou un tableau
    # à un seul élément.
    try:
        tempo_value = float(tempo)
    except TypeError:
        tempo_value = float(tempo[0])

    print("Detected tempo: %.1f BPM, %d beats" % (tempo_value, len(beat_times)), flush=True)

    with open(args.output, "w", encoding="utf-8") as f:
        f.write("TEMPO\t%.2f\n" % tempo_value)
        for t in beat_times:
            f.write("%.3f\n" % t)

    print("BEATS_OK:%d" % len(beat_times), flush=True)


if __name__ == "__main__":
    main()
