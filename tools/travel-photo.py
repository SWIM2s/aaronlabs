#!/usr/bin/env python3
"""Prepares a photo for the travel page: turns it upright, makes it smaller and removes all hidden data.

    python3 tools/travel-photo.py <photo> <name>      writes site/travels/photos/<name>.jpg

Needs Pillow, and pillow-heif for iPhone photos (.heic): pip install pillow pillow-heif
"""
import io
import pathlib
import re
import sys

from PIL import Image, ImageCms, ImageOps

try:
    import pillow_heif
    pillow_heif.register_heif_opener()
except ImportError:
    pass

if len(sys.argv) != 3 or not re.fullmatch(r'[a-z0-9-]+', sys.argv[2]):
    sys.exit('Usage: travel-photo.py <photo> <name>, with only a-z, 0-9 and - in the name')

photo = ImageOps.exif_transpose(Image.open(sys.argv[1]))
profile = photo.info.get('icc_profile')
if profile and photo.mode == 'RGB':  # iPhones save Display P3; browsers expect sRGB without a profile
    photo = ImageCms.profileToProfile(photo, ImageCms.ImageCmsProfile(io.BytesIO(profile)), ImageCms.createProfile('sRGB'))
photo = photo.convert('RGB')
photo.thumbnail((1600, 1600), Image.Resampling.LANCZOS)

# A new picture that gets only the pixels, so nothing from the original file can come along
clean = Image.new('RGB', photo.size)
clean.paste(photo)
out = pathlib.Path(__file__).parent.parent / 'site/travels/photos' / f'{sys.argv[2]}.jpg'
out.parent.mkdir(parents=True, exist_ok=True)
clean.save(out, quality=80, progressive=True)

left = Image.open(out)
if left.getexif() or {'exif', 'icc_profile', 'xmp', 'comment'} & left.info.keys():
    out.unlink()
    sys.exit('Hidden data was still in the file, so it was deleted')
print(f'{out}: {clean.width} x {clean.height}, {out.stat().st_size // 1024} KB, no hidden data')
