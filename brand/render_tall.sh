B="C:/Program Files (x86)/Steam/steamapps/common/Blender/blender.exe"
"$B" -b --python D:/cooks/plaintext/brand/scene.py -- herotall D:/cooks/plaintext/brand/out/herotall.png 2>&1 | grep -E "Saved|Error"
echo DONE
