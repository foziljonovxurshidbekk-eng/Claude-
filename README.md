# Loyiha 3D taqdimoti

Savdo ofisi uchun interaktiv sayt: 6 blok, 5 qavat, xonadonlar va do'konlar.

```
npm install
npm run dev      # http://localhost:5173
npm test         # planirovka ma'lumotlarini tekshiradi
npm run build    # dist/
```

Narxlar, holatlar, planirovkalar, bloklar joylashuvi va bino ko'rinishi hozircha **namuna**.

| Nima almashadi | Qayerda |
|---|---|
| Planirovkalar (xona, devor, eshik, deraza, mebel; metrda) | `src/plans.js` |
| Bloklar joylashuvi, narx va holatlar (keyin UYSOT) | `src/data.js` |
| Bino tashqi ko'rinishi (keyin Blender maketi) | `src/building.js` |
| Hovli, yo'llar, maydoncha | `src/site.js` |
| Vaqt va ob-havo | `src/env.js` |

3D planirovka, o'lchamlar, xonalar jadvali va 2D chizma bitta manbadan (`src/plans.js`) quriladi.
