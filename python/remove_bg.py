
import sys
from pathlib import Path
from rembg import remove, new_session
from PIL import Image

MODEL_NAME = "u2net"
session = new_session(MODEL_NAME)

def remove_background(input_path, output_path, background="transparent"):
    source = Image.open(input_path).convert("RGBA")

    result = remove(source, session=session)
    result = result.convert("RGBA")

    if background == "white":
        white = Image.new("RGBA", result.size, (255, 255, 255, 255))
        white.alpha_composite(result)
        white.convert("RGB").save(output_path, "JPEG", quality=95)
    else:
        result.save(output_path, "PNG")

    return output_path

if __name__ == "__main__":
    if len(sys.argv) != 4:
        print("Usage: remove_bg.py input output transparent|white")
        sys.exit(1)

    try:
        remove_background(sys.argv[1], sys.argv[2], sys.argv[3])
        print("SUCCESS")
    except Exception as error:
        print(f"ERROR: {error}", file=sys.stderr)
        sys.exit(1)
