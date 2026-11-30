B="C:/Program Files (x86)/Steam/steamapps/common/Blender/blender.exe"
for sh in logo hero board screen chest top; do "$B" -b --python D:/cooks/plaintext/brand/scene.py -- $sh D:/cooks/plaintext/brand/out/$sh.png 2>&1 | grep -E "Saved|Error|Traceback"; done
echo ALLDONE
