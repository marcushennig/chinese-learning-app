"""Wandelt eine Aufnahme auf dem eigenen Rechner in eine Abschrift für „Familienwörter“ um. Nichts wird hochgeladen.
Einmalig: pip install faster-whisper
Aufruf:   python3 transcribe.py gespraech.m4a [--modell large-v3] [--loeschen]
Bitte nur Gespräche aufnehmen, denen alle Beteiligten zugestimmt haben."""
import argparse, json, pathlib
a = argparse.ArgumentParser(); a.add_argument('datei', type=pathlib.Path); a.add_argument('--modell', default='large-v3', help='small ist schneller, aber ungenauer')
a.add_argument('--loeschen', action='store_true', help='Aufnahme nach dem Umwandeln löschen'); o = a.parse_args()
if not o.datei.is_file(): raise SystemExit(f'Datei nicht gefunden: {o.datei}')

def lines(segments):
    """Unsicher Erkanntes wird markiert und in der App nicht vorausgewählt."""
    return [{'text': s.text.strip(), 'sure': s.avg_logprob > -0.7 and s.no_speech_prob < 0.5} for s in segments if s.text.strip()]

if __name__ == '__main__':
    from faster_whisper import WhisperModel
    # Der Anfangstext lenkt das Modell auf vereinfachte Schriftzeichen.
    seg, _ = WhisperModel(o.modell, compute_type='auto').transcribe(str(o.datei), language='zh', vad_filter=True, initial_prompt='以下是普通话的句子，使用简体中文。')
    out = o.datei.with_suffix('.json'); r = lines(seg)
    out.write_text(json.dumps({'app': 'hanzi-transcript', 'lines': r}, ensure_ascii=False, indent=1), encoding='utf-8')
    if o.loeschen: o.datei.unlink()
    print(f'{len(r)} Zeilen, davon {sum(not x["sure"] for x in r)} unsicher. In der App unter Lesen, Familienwörter, „Datei“ laden: {out}')
