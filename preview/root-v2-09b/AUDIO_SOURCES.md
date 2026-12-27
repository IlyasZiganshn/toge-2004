# Vehicle audio source ledger

## Starting a car and driving

- Artist stephan, PDSounds 194. [Original recording and public domain statement](https://commons.wikimedia.org/wiki/File:Starting_a_car_and_driving.ogg). [Download](https://upload.wikimedia.org/wikipedia/commons/e/eb/Starting_a_car_and_driving.ogg).
- Public domain via PDSounds dedication. Redistribution, adaptation and commercial use permitted. Voluntary credit above. Car model unknown. Cabin recording for transient events only.
- Source time in seconds. buckle.wav 6.28-7.32, key.wav 14.65-14.96, crank.wav 14.96-15.87, catch.wav 15.87-17.38. Consecutive crank and catch parts contain some overlapping mechanical sounds. 44.1 kHz mono PCM with fades, DC removal and gain staging.

## Honda S2000 - engine and exhaust sound

- Y Racing, HONDA S2000 VTEC フル加速サウンド. [Original](https://www.youtube.com/watch?v=aTd8viYxxnU), [Commons Opus](https://commons.wikimedia.org/wiki/File:Honda_S2000_-_engine_and_exhaust_sound_(YouTube_aTd8viYxxnU).opus).
- [CC BY 3.0 Unported](https://creativecommons.org/licenses/by/3.0/). Retain source, licence, author and modification credit for redistribution. No endorsement implied. See also public/motor.txt.
- Four new falling-pitch regions with audible deceleration. coast95.wav 43-45 s, coast140.wav 63.75-65.5 s, coast180.wav 62-63.375 s, coast210.wav 61.125-62.25 s. RPM 2850, 4200, 5400 and 6300 inferred from measured dominant frequency assuming two firing events per revolution. No tachometer, throttle, gear or torque data available. These are not isolated dyno stems. Exterior movement, microphone perspective and road noise affect inference.
- Mono 48 kHz PCM. Stabilised using quadratic fit to successive short-window spectral peaks and resampling in firing phase. Loops trimmed to a multiple of four pulses, cosine seam crossfade, DC removal and peak limited RMS normalisation.

## Reproduction

Run python scripts/samples.py Starting_a_car_and_driving.ogg Honda.opus from repository root using Python with soundfile and NumPy. The script checks SHA-256 of both source files and produces eight WAVs in src/samples. Files are raw material, not proof of in-game playback or a completed audio spec.

## Evening cicadas

- Higurashi 06c5856 by Cory (ISAKA Yoji), 1 August 2006, Higashitakane Shinrin-koen, Kawasaki, Kanagawa, Japan. [Source and attribution](https://commons.wikimedia.org/wiki/File:Higurashi_06c5856.ogg), [original Ogg](https://upload.wikimedia.org/wikipedia/commons/b/b5/Higurashi_06c5856.ogg).
- Selected [Creative Commons Attribution 2.1 Japan](https://creativecommons.org/licenses/by/2.1/jp/). Redistribution and adaptation require acknowledgement of Cory, identification of this recording and licence, source link and notice of changes. Include this credit with game distributions.
- ambienceHigurashi.wav uses seconds 23-39, high-pass at 1050 Hz to reduce background traffic and wind. The original is mono 7812 Hz. Resampling does not restore missing high frequencies. Recorded in August in Kanagawa, not on the Gunma route itself.

## Rain shower

- Rain (1), ezwa, PDSounds 682. [Public domain statement](https://commons.wikimedia.org/wiki/File:Rain_(1).ogg), [original Ogg](https://upload.wikimedia.org/wikipedia/commons/0/0e/Rain_(1).ogg). Public domain, redistribution and adaptation permitted without conditions. Credit voluntary.
- ambienceRain.wav uses seconds 5-18 with a 75 Hz high-pass. This is a wash of outdoor rainfall, not a recording from inside a vehicle.

## Ambient loop processing

Run python scripts/samples_ambience.py Higurashi_06c5856.ogg "Rain_(1).ogg" using NumPy and soundfile from the project root. Both original streams are checksum-verified, filtered, Fourier resampled to 24 kHz mono, crossfaded for 1.25 s with equal-power weights, centred, normalised and written to PCM16. Source excerpts were auditioned for music and speech. Final loop durations are 14.75 and 11.75 seconds respectively.

## Recorded vehicle and roadside foley

CC0 recordings from Freesound. The game uses trimmed excerpts of the public high-quality audio previews. The processing script removes DC offset, resamples to 24 kHz, adds fades or loop crossfades, levels peaks and encodes Ogg Vorbis. The recordings are from several different vehicles and locations.

| Game clips | Recorder | Source | Source excerpts in seconds |
| --- | --- | --- | --- |
| gear | greatsoundstube | [Freesound 629324](https://freesound.org/people/greatsoundstube/sounds/629324/) | 0.18-0.73 |
| handbrake, release | mhtaylor67 | [Freesound 126043](https://freesound.org/people/mhtaylor67/sounds/126043/) | 0.04-0.53, 2.3-2.76 |
| indicatorOn, indicatorOff | artemditkovsky | [Freesound 860718](https://freesound.org/people/artemditkovsky/sounds/860718/) | 16.02-16.17, 16.47-16.62 |
| switch | adamdavidsmith | [Freesound 877181](https://freesound.org/people/adamdavidsmith/sounds/877181/) | 6.36-6.86 |
| wiper | kev_durr | [Freesound 349188](https://freesound.org/people/kev_durr/sounds/349188/) | 1.2-1.96 |
| wetBlade | evsecrets | [Freesound 337152](https://freesound.org/people/evsecrets/sounds/337152/) | 9.2-9.91 |
| glass | innov8ting | [Freesound 322001](https://freesound.org/people/innov8ting/sounds/322001/) | 12-20 |
| dryRoad | gecop | [Freesound 521766](https://freesound.org/people/gecop/sounds/521766/) | 12-20 |
| wetRoad | bmacphail | [Freesound 795866](https://freesound.org/people/bmacphail/sounds/795866/) | 55-63 |
| gravel | seth-m | [Freesound 341069](https://freesound.org/people/seth-m/sounds/341069/) | 0.3-7 |
| skid | johnnydekk | [Freesound 614627](https://freesound.org/people/johnnydekk/sounds/614627/) | 12.68-14.13 |
| passDry | Breviceps | [Freesound 508170](https://freesound.org/people/Breviceps/sounds/508170/) | 1.8-4.9 |
| passWet | RoxanneFelsner | [Freesound 837114](https://freesound.org/people/RoxanneFelsner/sounds/837114/) | 0.28-3.78 |
| bump | Cinetony | [Freesound 563291](https://freesound.org/people/Cinetony/sounds/563291/) | 9.51-9.98 |
| impact | Osvoldon | [Freesound 653294](https://freesound.org/people/Osvoldon/sounds/653294/) | 0.03-0.77 |
| scrape | qubodup | [Freesound 743259](https://freesound.org/people/qubodup/sounds/743259/) | 0-0.16 |
| turbo | EwanPenman11 | [Freesound 659544](https://freesound.org/people/EwanPenman11/sounds/659544/) | 0.55-1.11 |
| forest | Nox_Sound | [Freesound 530908](https://freesound.org/people/Nox_Sound/sounds/530908/) | 1.5-10.5 |
| shop | doom.blu | [Freesound 636034](https://freesound.org/people/doom.blu/sounds/636034/) | 4.5-10.5 |
| roof | SpaceJoe | [Freesound 486690](https://freesound.org/people/SpaceJoe/sounds/486690/) | 18-27 |

| crickets | RutgerMuller | [Freesound 364860](https://freesound.org/people/RutgerMuller/sounds/364860/) | 14-24 |
| air | RutgerMuller | [Freesound 50901](https://freesound.org/people/RutgerMuller/sounds/50901/) | 4-10 |

Run `python scripts/build_foley.py qa/foley-source` with the source excerpts named by the script. The CC0 terms are available from [Creative Commons](https://creativecommons.org/publicdomain/zero/1.0/).
