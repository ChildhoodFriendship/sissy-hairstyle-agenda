# Palette originale — snapshot pre-redesign

- Acquisizione: `20261206T113620+0100` (fuso orario locale).
- Branch: `redesign/sissy-hairstyle-agenda`.
- Commit di base: `a9f3aec4808cf846fcb07349fc09bf00873e3a49`.
- La copia è stata eseguita prima di modificare colori o stili. Tutti i 44 file copiati sono stati confrontati byte per byte; gli SHA-256 sono in `docs/design/original-palette/20261206T113620+0100/SHA256SUMS`.
- Nessun backup precedente era presente in `docs/design/original-palette/` al momento della cattura.

## Ambito e metodo

I token CSS sono letti da `src/styles.css`; le occorrenze cromatiche sono state estratte dai file elencati sotto e dalle risorse SVG. RGB/HSL sono conversioni dei valori sRGB a 8 bit, arrotondate al grado e alla percentuale interi. Per gli HEX abbreviati a 4/8 cifre è riportata anche l’opacità. Le espressioni dinamiche `color-mix()` e le parole chiave CSS non hanno un singolo valore HEX indipendente dal contesto.

Nessun file di configurazione Tailwind, PostCSS del progetto o Sass è stato trovato tra i file sorgente tracciati; non risultano file SCSS. La palette applicativa vive in CSS e component styles. I pacchetti PostCSS eventualmente presenti in `node_modules` non sono configurazione del prodotto.

## Token originali in `src/styles.css`

| Token | HEX | RGB | HSL | Sorgente |
|---|---|---|---|---|
| `--sissy-dark-page` | `#111210` | `RGB(17, 18, 16)` | `HSL(90°, 6%, 7%)` | `src/styles.css:18` |
| `--sissy-dark-sidebar` | `#151613` | `RGB(21, 22, 19)` | `HSL(80°, 7%, 8%)` | `src/styles.css:19` |
| `--sissy-dark-surface` | `#1B1C19` | `RGB(27, 28, 25)` | `HSL(80°, 6%, 10%)` | `src/styles.css:20` |
| `--sissy-dark-raised` | `#22231F` | `RGB(34, 35, 31)` | `HSL(75°, 6%, 13%)` | `src/styles.css:21` |
| `--sissy-dark-text` | `#F4F0E8` | `RGB(244, 240, 232)` | `HSL(40°, 35%, 93%)` | `src/styles.css:22` |
| `--sissy-dark-muted` | `#B7B1A5` | `RGB(183, 177, 165)` | `HSL(40°, 11%, 68%)` | `src/styles.css:23` |
| `--sissy-dark-line` | `#383930` | `RGB(56, 57, 48)` | `HSL(67°, 9%, 21%)` | `src/styles.css:24` |
| `--sissy-dark-accent` | `#D899A3` | `RGB(216, 153, 163)` | `HSL(350°, 45%, 72%)` | `src/styles.css:25` |
| `--sissy-dark-accent-hover` | `#E5A8B0` | `RGB(229, 168, 176)` | `HSL(352°, 54%, 78%)` | `src/styles.css:26` |
| `--sissy-dark-accent-soft` | `#38292D` | `RGB(56, 41, 45)` | `HSL(344°, 15%, 19%)` | `src/styles.css:27` |
| `--sissy-dark-accent-ink` | `#1D1D1F` | `RGB(29, 29, 31)` | `HSL(240°, 3%, 12%)` | `src/styles.css:28` |
| `--sissy-dark-secondary` | `#D899A3` | `RGB(216, 153, 163)` | `HSL(350°, 45%, 72%)` | `src/styles.css:29` |
| `--sissy-dark-secondary-hover` | `#E5A8B0` | `RGB(229, 168, 176)` | `HSL(352°, 54%, 78%)` | `src/styles.css:30` |
| `--sissy-dark-secondary-soft` | `#38292D` | `RGB(56, 41, 45)` | `HSL(344°, 15%, 19%)` | `src/styles.css:31` |
| `--sissy-dark-success` | `#B8D3BC` | `RGB(184, 211, 188)` | `HSL(129°, 23%, 77%)` | `src/styles.css:32` |
| `--sissy-dark-danger` | `#E2A8A7` | `RGB(226, 168, 167)` | `HSL(1°, 50%, 77%)` | `src/styles.css:33` |
| `--sissy-light-page` | `#F3F0EA` | `RGB(243, 240, 234)` | `HSL(40°, 27%, 94%)` | `src/styles.css:35` |
| `--sissy-light-sidebar` | `#F8F6F1` | `RGB(248, 246, 241)` | `HSL(43°, 33%, 96%)` | `src/styles.css:36` |
| `--sissy-light-surface` | `#FEFCF8` | `RGB(254, 252, 248)` | `HSL(40°, 75%, 98%)` | `src/styles.css:37` |
| `--sissy-light-raised` | `#F5F1E8` | `RGB(245, 241, 232)` | `HSL(42°, 39%, 94%)` | `src/styles.css:38` |
| `--sissy-light-text` | `#27251F` | `RGB(39, 37, 31)` | `HSL(45°, 11%, 14%)` | `src/styles.css:39` |
| `--sissy-light-muted` | `#656056` | `RGB(101, 96, 86)` | `HSL(40°, 8%, 37%)` | `src/styles.css:40` |
| `--sissy-light-line` | `#DDD6C8` | `RGB(221, 214, 200)` | `HSL(40°, 24%, 83%)` | `src/styles.css:41` |
| `--sissy-light-accent` | `#7D3F4C` | `RGB(125, 63, 76)` | `HSL(347°, 33%, 37%)` | `src/styles.css:42` |
| `--sissy-light-accent-hover` | `#6E3440` | `RGB(110, 52, 64)` | `HSL(348°, 36%, 32%)` | `src/styles.css:43` |
| `--sissy-light-accent-soft` | `#F5ECEE` | `RGB(245, 236, 238)` | `HSL(347°, 31%, 94%)` | `src/styles.css:44` |
| `--sissy-light-accent-ink` | `#FFFFFF` | `RGB(255, 255, 255)` | `HSL(0°, 0%, 100%)` | `src/styles.css:45` |
| `--sissy-light-secondary` | `#7D3F4C` | `RGB(125, 63, 76)` | `HSL(347°, 33%, 37%)` | `src/styles.css:46` |
| `--sissy-light-secondary-hover` | `#6E3440` | `RGB(110, 52, 64)` | `HSL(348°, 36%, 32%)` | `src/styles.css:47` |
| `--sissy-light-secondary-soft` | `#F5ECEE` | `RGB(245, 236, 238)` | `HSL(347°, 31%, 94%)` | `src/styles.css:48` |
| `--sissy-light-success` | `#2C6A48` | `RGB(44, 106, 72)` | `HSL(147°, 41%, 29%)` | `src/styles.css:49` |
| `--sissy-light-danger` | `#A14549` | `RGB(161, 69, 73)` | `HSL(357°, 40%, 45%)` | `src/styles.css:50` |

## Altri valori cromatici literalizzati

Ogni occorrenza diretta fuori dai token globali è riportata con percorso e riga. I duplicati sono intenzionali se corrispondono a occorrenze distinte.
- `src/app/components/dashboard/dashboard-shell.css:2` — `#F5F5F7` → `#F5F5F7`, RGB(245, 245, 247), HSL(240°, 11%, 96%).
- `src/app/components/dashboard/dashboard-shell.css:2` — `#FFFFFF` → `#FFFFFF`, RGB(255, 255, 255), HSL(0°, 0%, 100%).
- `src/app/components/dashboard/dashboard-shell.css:2` — `#F0F0F2` → `#F0F0F2`, RGB(240, 240, 242), HSL(240°, 7%, 95%).
- `src/app/components/dashboard/dashboard-shell.css:3` — `#1D1D1F` → `#1D1D1F`, RGB(29, 29, 31), HSL(240°, 3%, 12%).
- `src/app/components/dashboard/dashboard-shell.css:3` — `#6B6B70` → `#6B6B70`, RGB(107, 107, 112), HSL(240°, 2%, 43%).
- `src/app/components/dashboard/dashboard-shell.css:3` — `#E2E2E7` → `#E2E2E7`, RGB(226, 226, 231), HSL(240°, 9%, 90%).
- `src/app/components/dashboard/dashboard-content.css:35` — `#E9F4ED` → `#E9F4ED`, RGB(233, 244, 237), HSL(142°, 33%, 94%).
- `src/app/components/dashboard/dashboard-content.css:35` — `#34734D` → `#34734D`, RGB(52, 115, 77), HSL(144°, 38%, 33%).
- `src/app/components/dashboard/dashboard-content.css:36` — `#F7EDEE` → `#F7EDEE`, RGB(247, 237, 238), HSL(354°, 38%, 95%).
- `src/app/components/dashboard/dashboard-content.css:36` — `#8A4650` → `#8A4650`, RGB(138, 70, 80), HSL(351°, 33%, 41%).
- `src/app/components/dashboard/dashboard-content.css:37` — `#EEF0F2` → `#EEF0F2`, RGB(238, 240, 242), HSL(210°, 13%, 94%).
- `src/app/components/dashboard/dashboard-content.css:37` — `#5F6268` → `#5F6268`, RGB(95, 98, 104), HSL(220°, 5%, 39%).
- `src/app/components/dashboard/dashboard-content.css:38` — `#20372A` → `#20372A`, RGB(32, 55, 42), HSL(146°, 26%, 17%).
- `src/app/components/dashboard/dashboard-content.css:38` — `#9BD0AE` → `#9BD0AE`, RGB(155, 208, 174), HSL(142°, 36%, 71%).
- `src/app/components/dashboard/dashboard-content.css:39` — `#3C272B` → `#3C272B`, RGB(60, 39, 43), HSL(349°, 21%, 19%).
- `src/app/components/dashboard/dashboard-content.css:39` — `#E9AAB2` → `#E9AAB2`, RGB(233, 170, 178), HSL(352°, 59%, 79%).
- `src/app/components/dashboard/dashboard-content.css:40` — `#303034` → `#303034`, RGB(48, 48, 52), HSL(240°, 4%, 20%).
- `src/app/components/dashboard/dashboard-content.css:40` — `#C3C3C8` → `#C3C3C8`, RGB(195, 195, 200), HSL(240°, 4%, 77%).
- `src/app/components/dashboard/dashboard-content.css:48` — `#347A57` → `#347A57`, RGB(52, 122, 87), HSL(150°, 40%, 34%).
- `src/app/components/dashboard/dashboard-content.css:51` — `#A64A55` → `#A64A55`, RGB(166, 74, 85), HSL(353°, 38%, 47%).
- `src/app/components/dashboard/dashboard-content.css:95` — `#E9F4ED` → `#E9F4ED`, RGB(233, 244, 237), HSL(142°, 33%, 94%).
- `src/app/components/dashboard/dashboard-content.css:95` — `#34734D` → `#34734D`, RGB(52, 115, 77), HSL(144°, 38%, 33%).
- `src/app/components/dashboard/dashboard-content.css:96` — `#20372A` → `#20372A`, RGB(32, 55, 42), HSL(146°, 26%, 17%).
- `src/app/components/dashboard/dashboard-content.css:96` — `#9BD0AE` → `#9BD0AE`, RGB(155, 208, 174), HSL(142°, 36%, 71%).
- `src/app/components/dashboard/dashboard-content.css:127` — `#C9E2D1` → `#C9E2D1`, RGB(201, 226, 209), HSL(139°, 30%, 84%).
- `src/app/components/dashboard/dashboard-content.css:127` — `#F0F7F2` → `#F0F7F2`, RGB(240, 247, 242), HSL(137°, 30%, 95%).
- `src/app/components/dashboard/dashboard-content.css:127` — `#315D3F` → `#315D3F`, RGB(49, 93, 63), HSL(139°, 31%, 28%).
- `src/app/components/dashboard/dashboard-content.css:127` — `#0002` → `#000000`, RGB(0, 0, 0), HSL(0°, 0%, 0%), alpha 0.133.
- `src/app/components/dashboard/dashboard-content.css:130` — `#0001` → `#000000`, RGB(0, 0, 0), HSL(0°, 0%, 0%), alpha 0.067.
- `src/app/components/dashboard/dashboard-content.css:135` — `#294535` → `#294535`, RGB(41, 69, 53), HSL(146°, 25%, 22%).
- `src/app/components/dashboard/dashboard-content.css:135` — `#1C2D22` → `#1C2D22`, RGB(28, 45, 34), HSL(141°, 23%, 14%).
- `src/app/components/dashboard/dashboard-content.css:135` — `#B5D4BD` → `#B5D4BD`, RGB(181, 212, 189), HSL(135°, 26%, 77%).
- `src/app/components/dashboard/dashboard-content.css:137` — `#EAD9B8` → `#EAD9B8`, RGB(234, 217, 184), HSL(40°, 54%, 82%).
- `src/app/components/dashboard/dashboard-content.css:137` — `#FBF6EA` → `#FBF6EA`, RGB(251, 246, 234), HSL(42°, 68%, 95%).
- `src/app/components/dashboard/dashboard-content.css:137` — `#705825` → `#705825`, RGB(112, 88, 37), HSL(41°, 50%, 29%).
- `src/app/components/dashboard/dashboard-content.css:138` — `#4A3E24` → `#4A3E24`, RGB(74, 62, 36), HSL(41°, 35%, 22%).
- `src/app/components/dashboard/dashboard-content.css:138` — `#302918` → `#302918`, RGB(48, 41, 24), HSL(43°, 33%, 14%).
- `src/app/components/dashboard/dashboard-content.css:138` — `#E1CE9A` → `#E1CE9A`, RGB(225, 206, 154), HSL(44°, 54%, 74%).
- `src/app/components/dashboard/dashboard-content.css:139` — `rgb(17 17 19 / 48%)` → `#111113`, RGB(17, 17, 19), HSL(240°, 6%, 7%).
- `src/app/components/dashboard/dashboard-content.css:140` — `#1C1C1E` → `#1C1C1E`, RGB(28, 28, 30), HSL(240°, 3%, 11%).
- `src/app/components/dashboard/dashboard-content.css:140` — `#242428` → `#242428`, RGB(36, 36, 40), HSL(240°, 5%, 15%).
- `src/app/components/dashboard/dashboard-content.css:140` — `#F5F5F7` → `#F5F5F7`, RGB(245, 245, 247), HSL(240°, 11%, 96%).
- `src/app/components/dashboard/dashboard-content.css:140` — `#A1A1A6` → `#A1A1A6`, RGB(161, 161, 166), HSL(240°, 3%, 64%).
- `src/app/components/dashboard/dashboard-content.css:140` — `#38383D` → `#38383D`, RGB(56, 56, 61), HSL(240°, 4%, 23%).
- `src/app/components/dashboard/dashboard-content.css:140` — `rgb(0 0 0 / 64%)` → `#000000`, RGB(0, 0, 0), HSL(0°, 0%, 0%).
- `src/app/components/dashboard/dashboard-content.css:141` — `rgb(0 0 0 / 16%)` → `#000000`, RGB(0, 0, 0), HSL(0°, 0%, 0%).
- `src/app/components/dashboard/dashboard-content.css:142` — `rgb(0 0 0 / 42%)` → `#000000`, RGB(0, 0, 0), HSL(0°, 0%, 0%).
- `src/app/components/dashboard/dashboard-content.css:162` — `#A33F4B` → `#A33F4B`, RGB(163, 63, 75), HSL(353°, 44%, 44%).
- `src/app/components/dashboard/dashboard-premium.css:84` — `rgb(0 0 0 / 28%)` → `#000000`, RGB(0, 0, 0), HSL(0°, 0%, 0%).
- `src/app/components/dashboard/dashboard-premium.css:88` — `rgb(0 0 0 / 62%)` → `#000000`, RGB(0, 0, 0), HSL(0°, 0%, 0%).
- `src/app/components/dashboard/dashboard-premium.css:90` — `rgb(0 0 0 / 32%)` → `#000000`, RGB(0, 0, 0), HSL(0°, 0%, 0%).
- `src/app/components/login/login.ts:73` — `#18304b` → `#18304B`, RGB(24, 48, 75), HSL(212°, 52%, 19%).
- `src/app/components/login/login.ts:73` — `#f7fbff` → `#F7FBFF`, RGB(247, 251, 255), HSL(210°, 100%, 98%).
- `src/app/components/login/login.ts:73` — `#e8f2fc` → `#E8F2FC`, RGB(232, 242, 252), HSL(210°, 77%, 95%).
- `src/app/components/login/login.ts:73` — `#c6d9ed` → `#C6D9ED`, RGB(198, 217, 237), HSL(211°, 52%, 85%).
- `src/app/components/login/login.ts:73` — `#e8f2fc` → `#E8F2FC`, RGB(232, 242, 252), HSL(210°, 77%, 95%).
- `src/app/components/login/login.ts:73` — `#c6d9ed` → `#C6D9ED`, RGB(198, 217, 237), HSL(211°, 52%, 85%).
- `src/app/components/login/login.ts:73` — `#e8f2fc` → `#E8F2FC`, RGB(232, 242, 252), HSL(210°, 77%, 95%).
- `src/app/components/login/login.ts:73` — `#c6d9ed` → `#C6D9ED`, RGB(198, 217, 237), HSL(211°, 52%, 85%).
- `src/app/components/login/login.ts:73` — `#3978b8` → `#3978B8`, RGB(57, 120, 184), HSL(210°, 53%, 47%).
- `src/app/components/login/login.ts:73` — `#fff` → `#FFFFFF`, RGB(255, 255, 255), HSL(0°, 0%, 100%).
- `src/app/components/login/login.ts:73` — `#b8cee4` → `#B8CEE4`, RGB(184, 206, 228), HSL(210°, 45%, 81%).
- `src/app/components/login/login.ts:73` — `#3978b8` → `#3978B8`, RGB(57, 120, 184), HSL(210°, 53%, 47%).
- `src/app/components/login/login.ts:73` — `#526982` → `#526982`, RGB(82, 105, 130), HSL(211°, 23%, 42%).
- `src/app/components/login/login.ts:73` — `#647b94` → `#647B94`, RGB(100, 123, 148), HSL(211°, 19%, 49%).
- `src/app/components/login/login.ts:73` — `#c6d9ed` → `#C6D9ED`, RGB(198, 217, 237), HSL(211°, 52%, 85%).
- `src/app/components/login/login.ts:73` — `#71849a` → `#71849A`, RGB(113, 132, 154), HSL(212°, 17%, 52%).
- `src/app/components/login/login.ts:73` — `#314b66` → `#314B66`, RGB(49, 75, 102), HSL(211°, 35%, 30%).
- `src/app/components/login/login.ts:73` — `#d4e1ee` → `#D4E1EE`, RGB(212, 225, 238), HSL(210°, 43%, 88%).
- `src/app/components/login/login.ts:73` — `#fff` → `#FFFFFF`, RGB(255, 255, 255), HSL(0°, 0%, 100%).
- `src/app/components/login/login.ts:73` — `#3978b8` → `#3978B8`, RGB(57, 120, 184), HSL(210°, 53%, 47%).
- `src/app/components/login/login.ts:73` — `#3978b822` → `#3978B8`, RGB(57, 120, 184), HSL(210°, 53%, 47%), alpha 0.133.
- `src/app/components/login/login.ts:73` — `#3978b8` → `#3978B8`, RGB(57, 120, 184), HSL(210°, 53%, 47%).
- `src/app/components/login/login.ts:73` — `#fff` → `#FFFFFF`, RGB(255, 255, 255), HSL(0°, 0%, 100%).
- `src/app/components/login/login.ts:73` — `#28639e` → `#28639E`, RGB(40, 99, 158), HSL(210°, 60%, 39%).
- `src/app/components/login/login.ts:73` — `#3978b8` → `#3978B8`, RGB(57, 120, 184), HSL(210°, 53%, 47%).
- `src/app/components/login/login.ts:73` — `#71849a` → `#71849A`, RGB(113, 132, 154), HSL(212°, 17%, 52%).
- `src/app/components/login/login.ts:73` — `#a34036` → `#A34036`, RGB(163, 64, 54), HSL(6°, 50%, 43%).
- `src/app/components/login/login.ts:73` — `#8093a8` → `#8093A8`, RGB(128, 147, 168), HSL(212°, 19%, 58%).
- `src/app/components/login/login.ts:105` — `#A33F4B` → `#A33F4B`, RGB(163, 63, 75), HSL(353°, 44%, 44%).
- `src/app/components/confirmation-dialog/confirmation-dialog.css:39` — `rgb(0 0 0 / 28%)` → `#000000`, RGB(0, 0, 0), HSL(0°, 0%, 0%).
- `src/app/components/confirmation-dialog/confirmation-dialog.css:44` — `rgb(14 14 13 / 54%)` → `#0E0E0D`, RGB(14, 14, 13), HSL(60°, 4%, 5%).
- `src/app/components/confirmation-dialog/confirmation-dialog.css:170` — `rgb(14 14 13 / 0%)` → `#0E0E0D`, RGB(14, 14, 13), HSL(60°, 4%, 5%).
- `src/app/components/confirmation-dialog/confirmation-dialog.css:171` — `rgb(14 14 13 / 54%)` → `#0E0E0D`, RGB(14, 14, 13), HSL(60°, 4%, 5%).
- `src/app/components/confirmation-dialog/confirmation-dialog.css:175` — `rgb(14 14 13 / 54%)` → `#0E0E0D`, RGB(14, 14, 13), HSL(60°, 4%, 5%).
- `src/app/components/confirmation-dialog/confirmation-dialog.css:176` — `rgb(14 14 13 / 0%)` → `#0E0E0D`, RGB(14, 14, 13), HSL(60°, 4%, 5%).
- `src/app/components/work-hours-editor/work-hours-editor.css:42` — `rgb(15 15 13 / 60%)` → `#0F0F0D`, RGB(15, 15, 13), HSL(60°, 7%, 5%).
- `src/app/components/work-hours-editor/work-hours-editor.css:46` — `rgb(15 15 13 / 0%)` → `#0F0F0D`, RGB(15, 15, 13), HSL(60°, 7%, 5%).
- `src/app/components/work-hours-editor/work-hours-editor.css:46` — `rgb(15 15 13 / 60%)` → `#0F0F0D`, RGB(15, 15, 13), HSL(60°, 7%, 5%).
- `src/app/library/theme.ts:2` — `#121312` → `#121312`, RGB(18, 19, 18), HSL(120°, 3%, 7%).
- `src/app/library/theme.ts:3` — `#F2EFE8` → `#F2EFE8`, RGB(242, 239, 232), HSL(42°, 28%, 93%).
- `src/index.html:9` — `#121312` → `#121312`, RGB(18, 19, 18), HSL(120°, 3%, 7%).
- `public/manifest.webmanifest:9` — `#F5F5F7` → `#F5F5F7`, RGB(245, 245, 247), HSL(240°, 11%, 96%).
- `public/manifest.webmanifest:10` — `#F5F5F7` → `#F5F5F7`, RGB(245, 245, 247), HSL(240°, 11%, 96%).
- `docs/wiki/agenda/reminders-and-theme.md:47` — `#7D3F4C` → `#7D3F4C`, RGB(125, 63, 76), HSL(347°, 33%, 37%).
- `docs/wiki/agenda/reminders-and-theme.md:47` — `#D899A3` → `#D899A3`, RGB(216, 153, 163), HSL(350°, 45%, 72%).
- `scripts/generate_user_manual.py:520` — `#7D3F4C` → `#7D3F4C`, RGB(125, 63, 76), HSL(347°, 33%, 37%).
- `scripts/generate_user_manual.py:523` — `#2D2B2A` → `#2D2B2A`, RGB(45, 43, 42), HSL(20°, 3%, 17%).
- `scripts/generate_user_manual.py:560` — `#F2E9E6` → `#F2E9E6`, RGB(242, 233, 230), HSL(15°, 32%, 93%).
- `scripts/generate_user_manual.py:563` — `#D9D0CA` → `#D9D0CA`, RGB(217, 208, 202), HSL(24°, 16%, 82%).
- `scripts/generate_user_manual.py:578` — `#D9D0CA` → `#D9D0CA`, RGB(217, 208, 202), HSL(24°, 16%, 82%).
- `scripts/generate_user_manual.py:582` — `#69615D` → `#69615D`, RGB(105, 97, 93), HSL(20°, 6%, 39%).
- `src/app/app.component.html:215` — `#FF41F8` → `#FF41F8`, RGB(255, 65, 248), HSL(302°, 100%, 63%).
- `src/app/app.component.html:216` — `#FF41F8` → `#FF41F8`, RGB(255, 65, 248), HSL(302°, 100%, 63%).
- `src/app/app.component.html:217` — `#FF41F8` → `#FF41F8`, RGB(255, 65, 248), HSL(302°, 100%, 63%).
- `src/app/app.component.html:227` — `#F0060B` → `#F0060B`, RGB(240, 6, 11), HSL(359°, 95%, 48%).
- `src/app/app.component.html:228` — `#F0070C` → `#F0070C`, RGB(240, 7, 12), HSL(359°, 94%, 48%).
- `src/app/app.component.html:229` — `#CC26D5` → `#CC26D5`, RGB(204, 38, 213), HSL(297°, 70%, 49%).
- `src/app/app.component.html:230` — `#7702FF` → `#7702FF`, RGB(119, 2, 255), HSL(268°, 100%, 50%).
- `src/app/app.component.html:232` — `#fff` → `#FFFFFF`, RGB(255, 255, 255), HSL(0°, 0%, 100%).
- `public/assets/add.svg:1` — `#000000` → `#000000`, RGB(0, 0, 0), HSL(0°, 0%, 0%).
- `public/assets/agenda.svg:1` — `#3978b8` → `#3978B8`, RGB(57, 120, 184), HSL(210°, 53%, 47%).
- `public/assets/arrow_left.svg:1` — `#000000` → `#000000`, RGB(0, 0, 0), HSL(0°, 0%, 0%).
- `public/assets/arrow_right.svg:1` — `#000000` → `#000000`, RGB(0, 0, 0), HSL(0°, 0%, 0%).
- `public/assets/clients.svg:1` — `#3978b8` → `#3978B8`, RGB(57, 120, 184), HSL(210°, 53%, 47%).
- `public/assets/green_edit.svg:1` — `#008000` → `#008000`, RGB(0, 128, 0), HSL(120°, 100%, 25%).
- `public/assets/logout.svg:1` — `#000000` → `#000000`, RGB(0, 0, 0), HSL(0°, 0%, 0%).
- `public/assets/red_delete.svg:1` — `#EA3323` → `#EA3323`, RGB(234, 51, 35), HSL(5°, 83%, 53%).
- `public/assets/settings.svg:1` — `#3978b8` → `#3978B8`, RGB(57, 120, 184), HSL(210°, 53%, 47%).
- `public/assets/whatsapp.svg:2` — `#25D366` → `#25D366`, RGB(37, 211, 102), HSL(142°, 70%, 49%).
- `src/icons/add.svg:1` — `#000000` → `#000000`, RGB(0, 0, 0), HSL(0°, 0%, 0%).
- `src/icons/agenda.svg:1` — `#000000` → `#000000`, RGB(0, 0, 0), HSL(0°, 0%, 0%).
- `src/icons/arrow_left.svg:1` — `#000000` → `#000000`, RGB(0, 0, 0), HSL(0°, 0%, 0%).
- `src/icons/arrow_right.svg:1` — `#000000` → `#000000`, RGB(0, 0, 0), HSL(0°, 0%, 0%).
- `src/icons/clients.svg:1` — `#000000` → `#000000`, RGB(0, 0, 0), HSL(0°, 0%, 0%).
- `src/icons/green_edit.svg:1` — `#008000` → `#008000`, RGB(0, 128, 0), HSL(120°, 100%, 25%).
- `src/icons/logout.svg:1` — `#000000` → `#000000`, RGB(0, 0, 0), HSL(0°, 0%, 0%).
- `src/icons/red_delete.svg:1` — `#EA3323` → `#EA3323`, RGB(234, 51, 35), HSL(5°, 83%, 53%).
- `src/icons/settings.svg:1` — `#000000` → `#000000`, RGB(0, 0, 0), HSL(0°, 0%, 0%).

### OKLCH nel template Angular non attivo

`src/app/app.component.html` è il template scaffold non usato: `src/app/app.component.ts` rende il template inline `<router-outlet />`. I valori restano qui inventariati e sono inclusi nella copia, ma non costituiscono la palette dell’app in esecuzione.
- `src/app/app.component.html:12` — `oklch(51.01% 0.274 263.83)`.
- `src/app/app.component.html:13` — `oklch(53.18% 0.28 296.97)`.
- `src/app/app.component.html:14` — `oklch(47.66% 0.246 305.88)`.
- `src/app/app.component.html:15` — `oklch(69.02% 0.277 332.77)`.
- `src/app/app.component.html:16` — `oklch(61.42% 0.238 15.34)`.
- `src/app/app.component.html:17` — `oklch(63.32% 0.24 31.68)`.
- `src/app/app.component.html:19` — `oklch(19.37% 0.006 300.98)`.
- `src/app/app.component.html:20` — `oklch(36.98% 0.014 302.71)`.
- `src/app/app.component.html:21` — `oklch(70.9% 0.015 304.04)`.

### Miscele dinamiche

- `src/app/components/dashboard/dashboard-premium.css:26` — `color-mix(in srgb, var(--secondary) 42%, var(--line))` (risultato dipendente dai token/contesto).
- `src/app/components/dashboard/dashboard-premium.css:57` — `color-mix(in srgb, var(--danger) 34%, var(--line))` (risultato dipendente dai token/contesto).
- `src/app/components/dashboard/dashboard-premium.css:60` — `color-mix(in srgb, var(--danger) 34%, var(--line))` (risultato dipendente dai token/contesto).
- `src/app/components/dashboard/dashboard-premium.css:78` — `color-mix(in srgb, var(--success) 34%, var(--line))` (risultato dipendente dai token/contesto).
- `src/app/components/dashboard/dashboard-premium.css:79` — `color-mix(in srgb, var(--success) 34%, var(--line))` (risultato dipendente dai token/contesto).
- `src/app/components/dashboard/dashboard-premium.css:87` — `color-mix(in srgb, var(--accent) 38%, var(--line))` (risultato dipendente dai token/contesto).
- `src/app/components/dashboard/dashboard-premium.css:159` — `color-mix(in srgb, var(--accent) 55%, var(--line))` (risultato dipendente dai token/contesto).
- `src/app/components/login/login.ts:98` — `color-mix(in srgb, var(--accent) 17%, transparent)` (risultato dipendente dai token/contesto).
- `src/app/components/login/login.ts:148` — `color-mix(in srgb, var(--accent) 22%, transparent)` (risultato dipendente dai token/contesto).
- `src/app/components/login/forgot-password.ts:40` — `color-mix(in srgb,var(--accent) 22%,transparent)` (risultato dipendente dai token/contesto).
- `src/app/app.component.html:115` — `color-mix(in srgb, var(--pill-accent) 5%, transparent)` (risultato dipendente dai token/contesto).
- `src/app/app.component.html:133` — `color-mix(in srgb, var(--pill-accent) 15%, transparent)` (risultato dipendente dai token/contesto).

### Valori semantici e colori di sistema

- `src/styles.css:86` — `transparent`.
- `src/app/components/dashboard/dashboard-shell.css:35` — `transparent`.
- `src/app/components/dashboard/dashboard-shell.css:43` — `transparent`.
- `src/app/components/dashboard/dashboard-shell.css:59` — `transparent`.
- `src/app/components/dashboard/dashboard-shell.css:69` — `transparent`.
- `src/app/components/dashboard/dashboard-content.css:18` — `currentColor`.
- `src/app/components/dashboard/dashboard-content.css:43` — `transparent`.
- `src/app/components/dashboard/dashboard-content.css:47` — `currentColor`.
- `src/app/components/dashboard/dashboard-content.css:58` — `transparent`.
- `src/app/components/dashboard/dashboard-content.css:128` — `transparent`.
- `src/app/components/dashboard/dashboard-content.css:129` — `currentColor`.
- `src/app/components/dashboard/dashboard-premium.css:7` — `transparent`.
- `src/app/components/dashboard/dashboard-premium.css:17` — `transparent`.
- `src/app/components/dashboard/dashboard-premium.css:30` — `transparent`.
- `src/app/components/dashboard/dashboard-premium.css:32` — `transparent`.
- `src/app/components/dashboard/dashboard-premium.css:35` — `transparent`.
- `src/app/components/dashboard/dashboard-premium.css:45` — `transparent`.
- `src/app/components/dashboard/dashboard-premium.css:55` — `transparent`.
- `src/app/components/dashboard/dashboard-premium.css:56` — `currentColor`.
- `src/app/components/dashboard/dashboard-premium.css:57` — `transparent`.
- `src/app/components/dashboard/dashboard-premium.css:58` — `transparent`.
- `src/app/components/dashboard/dashboard-premium.css:59` — `transparent`.
- `src/app/components/dashboard/dashboard-premium.css:60` — `transparent`.
- `src/app/components/dashboard/dashboard-premium.css:61` — `transparent`.
- `src/app/components/dashboard/dashboard-premium.css:68` — `transparent`.
- `src/app/components/dashboard/dashboard-premium.css:75` — `transparent`.
- `src/app/components/dashboard/dashboard-premium.css:78` — `transparent`.
- `src/app/components/dashboard/dashboard-premium.css:79` — `transparent`.
- `src/app/components/login/login.ts:98` — `transparent`.
- `src/app/components/login/login.ts:102` — `transparent`.
- `src/app/components/login/login.ts:133` — `transparent`.
- `src/app/components/login/login.ts:135` — `transparent`.
- `src/app/components/login/login.ts:141` — `transparent`.
- `src/app/components/login/login.ts:148` — `transparent`.
- `src/app/components/login/forgot-password.ts:33` — `transparent`.
- `src/app/components/login/forgot-password.ts:40` — `transparent`.
- `src/app/components/confirmation-dialog/confirmation-dialog.css:118` — `currentColor`.
- `src/app/components/work-hours-editor/work-hours-editor.css:33` — `GrayText`.
- `src/app/components/work-hours-editor/work-hours-editor.css:35` — `Canvas`.
- `src/app/components/work-hours-editor/work-hours-editor.css:36` — `CanvasText`.
- `src/app/components/work-hours-editor/work-hours-editor.css:54` — `GrayText`.
- `src/app/components/work-hours-editor/work-hours-editor.css:61` — `GrayText`.
- `src/app/components/work-hours-editor/work-hours-editor.css:63` — `Canvas`.
- `src/app/components/work-hours-editor/work-hours-editor.css:64` — `CanvasText`.
- `src/app/components/work-hours-editor/work-hours-editor.css:69` — `Highlight`.
- `src/app/components/work-hours-editor/work-hours-editor.css:70` — `Highlight`.
- `src/app/components/work-hours-editor/work-hours-editor.css:74` — `CanvasText`.
- `src/app/components/work-hours-editor/work-hours-editor.css:76` — `GrayText`.
- `src/app/components/work-hours-editor/work-hours-editor.css:77` — `Highlight`, `HighlightText`, `transparent`.
- `scripts/generate_user_manual.py:501` — `canvas`.
- `scripts/generate_user_manual.py:598` — `Canvas`, `canvas`.
- `src/app/app.component.html:115` — `transparent`.
- `src/app/app.component.html:133` — `transparent`.
- `src/app/app.component.html:261` — `currentColor`.

### Colori RGB del generatore del manuale (non UI runtime)

Il generatore Word ha colori del documento separati dal tema dell’app; il file è conservato nella snapshot ma non sarà modificato dal redesign.
- `scripts/generate_user_manual.py:273` — `RGB(45, 43, 42)` → `#2D2B2A`, `HSL(20°, 3%, 17%)`.
- `scripts/generate_user_manual.py:281` — `RGB(125, 63, 76)` → `#7D3F4C`, `HSL(347°, 33%, 37%)`.
- `scripts/generate_user_manual.py:287` — `RGB(105, 97, 93)` → `#69615D`, `HSL(20°, 6%, 39%)`.
- `scripts/generate_user_manual.py:295` — `RGB(125, 63, 76)` → `#7D3F4C`, `HSL(347°, 33%, 37%)`.
- `scripts/generate_user_manual.py:437` — `RGB(125, 63, 76)` → `#7D3F4C`, `HSL(347°, 33%, 37%)`.

## Risorse e fonti preservate

- `public/assets/*.svg`: icone runtime; contiene nero/blu per navigazione, verde/rosso per azioni semantiche e verde ufficiale WhatsApp `#25D366`. Le icone originali sono incluse nel backup; il glyph WhatsApp è marchio di terzi e non viene ridisegnato.
- `src/icons/*.svg`: duplicati sorgente non referenziati dalla UI corrente; inclusi nel backup e lasciati invariati.
- `public/icons/*.png`: icone raster PWA con colore incorporato nei pixel; incluse byte-identiche. Non esiste un codice HEX sorgente da estrarre senza analisi pixel.
- `src/app/app.component.html` / `.css`: residui dello scaffold Angular non usati dal root component; inclusi e lasciati invariati.
- `scripts/generate_user_manual.py`: palette tipografica del manuale Word, distinta dalla UI; inclusa e lasciata invariata.
- `docs/wiki/agenda/reminders-and-theme.md`: snapshot della descrizione e dei due accenti burgundy originari.

## File della snapshot

Le copie conservano la struttura relativa originale sotto `docs/design/original-palette/20261206T113620+0100/`. `SHA256SUMS` contiene SHA-256 per ciascuno dei 44 file e consente di verificare le copie senza alterarle.

## Ripristino

Per ripristinare un file del tema, copiare il relativo percorso dalla snapshot sopra il corrispondente file sorgente. Verificare il file desiderato confrontando il suo SHA-256 con `SHA256SUMS`; non sovrascrivere o modificare la snapshot.
