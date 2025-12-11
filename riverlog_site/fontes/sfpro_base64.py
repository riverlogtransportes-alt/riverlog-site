import base64
from pathlib import Path

FONT_FILE = "SF Pro.ttf"   # troque para "TitilliumWeb-Regular.ttf" quando for a outra fonte
VAR_NAME  = "SFPRO_BASE64" # troque o nome da variável se quiser

font_path = Path(FONT_FILE)

if not font_path.exists():
    raise SystemExit(f"Arquivo de fonte não encontrado: {font_path}")

data = font_path.read_bytes()
b64 = base64.b64encode(data).decode("ascii")

print(f"const {VAR_NAME} = `")
for i in range(0, len(b64), 76):
    print(b64[i:i+76])
print("`;")