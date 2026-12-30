# Quvasoy: savdo ofisi uchun 3D taqdimot

6 ta uy, har birida 1-qavat do'konlar (6 ta), 2–6-qavatlar xonadonlar (50 ta). Ishga tushirish: `npm i && npm run dev`, tekshirish: `node --test`, yig'ish: `npm run build`.

- `src/plans.js`: AutoCAD chizmalaridan devor, eshik, deraza, xona o'lchamlari (A blok; B blok ko'zgu aksi). 3D, 2D chizma va maydonlar shu bitta manbadan.
- `src/data.js`: uylar joyi, narx va holatlar. **Narx, holat va raqamlar hozircha namuna**, `loadUnits()` keyin UYSOT'dan oladi.
- `src/building.js`: bino tashqarisi, Blender maketidan o'zgarishsiz (`src/maket/bino.json`, `tools/export_bino.py`; materiallar `src/tex`, `tools/bake_materials.py`). `src/interior.js`, `src/furniture.js`: qirqilgan xonadon va mebel.
- `src/site.js` + `src/maket/*.json`: hudud. Blender maketidan `tools/export_maket.py` bilan chiqariladi (`pip install bpy numpy`): `python tools/export_maket.py maket.blend src/maket site Daraxt0 …`
- `src/env.js`: kun vaqti va ob-havo. `src/life.js`: harakat. `src/crowd.js` + `src/odam`: odamlar (Microsoft Rocketbox, MIT, `tools/export_people.py`). `src/cars.js` + `src/avto`: maketdagi avtomobillar (`tools/export_cars.py`, keyin `tools/cars.mjs`).
- `src/parking.js`: parkovka joylari (hovlida 38–39 ta), qo'shilgan chiziqlar va turgan mashinalar.
