#!/bin/bash
# Rasmlarni videokarta formatiga (KTX2) o'tkazadi: src/{tex,avto,mebel,odam}/*.webp -> src/ktx/. Kerak: ImageMagick va KTX-Software (toktx, ktx).
# Ishlatish: KTX=/yo'l/bin tools/ktx.sh. Avval yengil usul (ETC1S) sinaladi; asl nusxadan farqi sezilsa (PSNR < 39, tashqi ko'rinishda < 37) yuqori sifatli usul (UASTC) olinadi. Bir xil rasmlar bitta fayl bo'ladi.
set -e; cd "$(dirname "$0")/../src"; export LD_LIBRARY_PATH="$KTX/../lib" OMP_NUM_THREADS=1 W=$(mktemp -d); mkdir -p ktx
one() {
  k=$1; out=ktx/${k//\//_}.ktx2; [ -s "$out" ] && exit 0; n=$W/${k//\//_}; [[ $k == tex/* || $k == odam/* ]] && F=-flip || F=
  read -r w h o < <(identify -format '%w %h %[opaque]\n' "$k.webp"); w=$(( (w + 3) / 4 * 4 )); h=$(( (h + 3) / 4 * 4 )); [[ ${o,,} == true ]] && P=PNG24 || P=PNG32
  convert "$k.webp" $F -resize "${w}x${h}!" "$P:$n.png"; [[ $k =~ ^tex/.*-[nr]$ || $2 == linear ]] && T=linear || T=srgb
  enc() { "$KTX/toktx" --t2 --threads 1 --assign_oetf $T --filter box "$@"; }; E="--encode etc1s --clevel 2 --max_endpoints 16128 --max_selectors 16128"
  enc $E "$n-1.ktx2" "$n.png"; "$KTX/ktx" extract --transcode rgba8 --level 0 "$n-1.ktx2" "$n-1.png"
  q=$(compare -metric PSNR "$n.png" "$n-1.png" null: 2>&1 | awk '{print $1}' || true)
  # rang rasmlarida yengil usul kulrangga yashil yoki pushti tus qo'shadi, shuning uchun ular doim UASTC; relyef va g'adir-budurlikda bu bilinmaydi (asfaltdan tashqari)
  lim=39; [[ $k == tex/* ]] && lim=37; [[ $k =~ ^tex/(.*-c|oyna.*|asfalt-n)$ ]] && lim=999
  if awk -v lim=$lim "BEGIN{exit !($q+0>=lim||$q+0==0&&lim<999)}"; then enc --genmipmap $E "$out" "$n.png"; m=etc1s; else enc --genmipmap --encode uastc --uastc_quality 1 --uastc_rdo_l 1.5 --zcmp 18 "$out" "$n.png"; m=uastc; fi
  echo "$k $m $q $(stat -c %s "$k.webp") $(stat -c %s "$out")"; rm -f "$n"*
}
export -f one; export KTX
# avto: normal va metall xaritalari chiziqli, rangi sRGB (materiallar kaliti: tur|rang|normal|g'adir)
LIN=$(python3 - <<'P'
import json,glob,re
s=set()
for f in glob.glob('avto/avto*-*.json'):
    i=re.search(r'avto(\d)-',f)[1]
    for k in json.load(open(f)):
        q=(k.split('|')+['']*4)[:4]; s|={f'avto/avto{i}-{x}' for x in q[2:] if x}
print(' '.join(s))
P
)
md5sum {tex,avto,mebel,odam}/*.webp | sort | LIN="$LIN" python3 -c '
import sys,os,json
seen={};m={};lin=set(os.environ["LIN"].split());jobs=[]
for l in sys.stdin:
    h,p=l.split(); k=p[:-5]; t="linear" if k in lin else "srgb"; key=(h,t if k.startswith("avto") else k.split("-")[-1] if k.startswith("tex") else "")
    if key not in seen: seen[key]=k; jobs.append((-os.path.getsize(p),k,t))
    m[k]=seen[key].replace("/","_")
json.dump(dict(sorted(m.items())),open("ktx/nomlar.json","w"),indent=0)
for _,k,t in sorted(jobs): print(k,t)' | xargs -P "${P:-3}" -L1 bash -c 'one "$0" "$1"'
# Og'ir (UASTC) rasmlarning yengil nusxasi: sayt shu bilan tez ochiladi, aniq nusxa orqa fonda kelib o'rniga tushadi
mkdir -p ktx/tez
tez() {
  f=$1; k=$(basename "$f" .ktx2); out=ktx/tez/$k.ktx2; [ -s "$out" ] && exit 0; "$KTX/ktx" info "$f" 2>/dev/null | grep -q KTX_SS_ZSTD || exit 0
  n=$W/t_$k; "$KTX/ktx" extract --transcode rgba8 --level 0 "$f" "$n.png"; [[ $k =~ ^tex_.*-[nr]$ ]] && T=linear || T=srgb; [[ $(identify -format '%[opaque]' "$n.png") == [Tt]rue ]] && { convert "$n.png" "PNG24:$n-o.png"; mv "$n-o.png" "$n.png"; }
  "$KTX/toktx" --t2 --threads 1 --assign_oetf $T --filter box --genmipmap --encode etc1s --clevel 1 --qlevel 110 "$out" "$n.png"; echo "$k $(stat -c %s "$f") $(stat -c %s "$out")"; rm -f "$n"*
}
export -f tez; find ktx -maxdepth 1 -name '*.ktx2' -size +250k | grep -v 'ktx/avto' | xargs -P "${P:-3}" -L1 bash -c 'tez "$0"'
rm -rf "$W"
