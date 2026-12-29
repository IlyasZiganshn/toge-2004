# Shared Haruna indirect HDRI
**Overcast Soil (Pure Sky)**, Poly Haven.
Original: Sergej Majboroda. Sky edits: Jarod Guest (author fields from official asset API).
Asset: https://polyhaven.com/a/overcast_soil_puresky
Official CC0 licensing policy: https://polyhaven.com/license
CC0 1.0 public domain dedication: https://creativecommons.org/publicdomain/zero/1.0/
Official asset information: https://api.polyhaven.com/info/overcast_soil_puresky
Official file metadata: https://api.polyhaven.com/files/overcast_soil_puresky
Exact source 1K Radiance RGBE: https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/overcast_soil_puresky_1k.hdr

Unmodified 1024×512 HDR file, 1,195,816 bytes. MD5 from API and independently
verified: 7fbca6264f4618a787092b9e1679a578.
SHA256: 2dbbbbb1323a8e8989db2e8306bd13099b215539e5adba41b85738a250a7904e.
Git blob: fd2bfaf9d2f7a0e82f3f9edc19c02fb7b789fd3a.
No different location is portrayed as actual Haruna; this pure-sky HDRI is for
indirect illumination/reflections only. Original procedural astronomical
sky, time/date, fog, visible sun, local terrain bounce, day/night, direct
headlamps, physics and scenery are retained. The source has soft broad
overcast radiance, no narrow high-intensity solar disk (max RGB 5.5625, 99.9th
percentile luminance 2.9852). Upper hemisphere cosine-weighted horizontal
irradiance divided by pi is [1.4964367444844613, 1.483153402578305,
1.4898716479589624] RGB. Each channel is normalized to unit mean and scaled
to the existing scene's native upper-sky irradiance divided by pi. We mix
indirect analytic and measured sky rather than adding a second sun or ambient
illuminant; the original lower hemisphere ground bounce is retained. Real
daylight-map radiance is never used as a bright nighttime background. In
dynamic Haruna, the daytime blend fades to a small calibrated nighttime
blend normalized to native twilight/night irradiance; fixed night-only use
likewise normalizes to tiny native nighttime irradiance and retains existing
night luminance and direct road/vehicle lights.
