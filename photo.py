"""走った記録に、マシンの画面の写真を付ける（アプリで小さく並べ、触ると大きく見える）

  python photo.py <記録のid> <写真のパス>
      … 写真を小さくして photos/<id>.jpg に置き、records.json のその記録に "img" を書く
  python photo.py --dir <写真のフォルダ>
      … フォルダの中の「2026-12-07_…jpg」のような名前の写真を、同じ日の記録に付ける（まとめて付ける用）

写真は長い辺を 1400px にして、撮った場所などの情報（Exif）は消してから置く。
git の commit / push はしない（add.mjs から呼ばれたときは add.mjs がまとめて行う）。
"""
import json
import os
import sys

from PIL import Image, ImageOps

REPO = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(REPO, 'records.json')
OUT = os.path.join(REPO, 'photos')
LONG_SIDE = 1400


def shrink(src, dst):
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im).convert('RGB')
        im.thumbnail((LONG_SIDE, LONG_SIDE))
        os.makedirs(OUT, exist_ok=True)
        im.save(dst, 'JPEG', quality=72, optimize=True, progressive=True)  # exif を渡さないので位置情報は残らない


def load():
    with open(DATA, encoding='utf-8') as f:
        return json.load(f)


def save(records):
    with open(DATA, 'w', encoding='utf-8', newline='\n') as f:
        f.write(json.dumps(records, ensure_ascii=False, indent=2) + '\n')


def attach(records, rec, src):
    name = rec['id'] + '.jpg'
    shrink(src, os.path.join(OUT, name))
    rec['img'] = 'photos/' + name
    print('写真を付けました: ' + rec['date'] + ' → photos/' + name)


def main(argv):
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass
    if len(argv) == 2 and argv[0] == '--dir':
        records = load()
        for fn in sorted(os.listdir(argv[1])):
            if not fn.lower().endswith(('.jpg', '.jpeg', '.png')):
                continue
            date = fn[:10]
            hits = [r for r in records if r.get('date') == date]
            if len(hits) != 1:
                print('とばしました（同じ日の記録が ' + str(len(hits)) + ' 件）: ' + fn)
                continue
            attach(records, hits[0], os.path.join(argv[1], fn))
        save(records)
        return
    if len(argv) != 2:
        sys.exit('使い方: python photo.py <記録のid> <写真のパス>  /  python photo.py --dir <フォルダ>')
    rid, src = argv
    records = load()
    hits = [r for r in records if r.get('id') == rid]
    if not hits:
        sys.exit('エラー: id ' + rid + ' の記録がありません')
    attach(records, hits[0], src)
    save(records)


if __name__ == '__main__':
    main(sys.argv[1:])
