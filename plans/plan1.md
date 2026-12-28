# Poore game mein Dark / Light mode

**Goal:** Settings > Appearance ka button sirf settings panel nahi, poore game ka look badle.

## Kaise dikhega
- **Blue:** aaj wala navy glass look. Default yahi rahega, kuch nahi khoyega.
- **Dark:** charcoal black background, dark grey glass cards, safed text.
- **Light:** halka background, safed glass cards, gehra text.
- Gold Play button aur Team A/B ke rang teeno mein same rahenge.
- Board, tokens, dice aur board themes (Classic, Forest, Egypt, Neon) **nahi badlenge**. Mode sirf unke aas-paas ka UI badlega.

## Steps
1. **Mode ki setting:** `uiMode.ts` mein Blue / Dark / Light save hoga aur app khulte hi lagega, taaki galat rang flash na ho. Settings mein pehle se chuna Light bana rahega; baaki sab Blue par rahenge.
2. **Rang ek jagah:** `index.css` mein background, glass, text, border aur button ke common colours, teeno modes ke liye.
3. **Shared parts:** `SetupUI.tsx` aur `BottomSheet.tsx` ko in colours par lana. Isse setup pages ka header, panels aur popups ek saath badlenge.
4. **Home aur setup pages:** Home, Pass & Play, Classic, Team Up, Snake page 1 aur 2, theme picker.
5. **Match screens:** Ludo aur Snake ka background, player cards, neeche ke buttons.
6. **Popups:** Game Over, Level Up, Leaderboard, Saved Games, Exit, Themes.
7. **Background photo:** `app_bg.jpg` gehri hai. Dark mein grey filter, Light mein halki parat; nayi image nahi chahiye.
8. **Settings:** Appearance mein teen options, hint "Look of the whole game". Upar wala sun/moon button hatega, kyunki do button ek hi kaam karenge.

## Check kaise karenge
- Har screen ka teeno modes mein screenshot, 390 aur 320 px par.
- Contrast test Dark aur Light ke liye bhi, taaki text saaf padha jaye.
- Mode save hona, app dobara kholna, aur saare purane tests.

## Dhyan dene wali baat
- Sabse zyada kaam Light mein hai: kareeb 25 files mein safed text seedha likha hai, use badalna padega.
- Splash screen teeno modes mein aaj jaisi rahegi, kyunki uska logo gehre background ke liye bana hai.
- Kaam nayi branch `game-appearance` par hoga. Usse pehle abhi ke changes commit hone chahiye.

## Aapse ek faisla
- Blue ko teesre option ki tarah rakhein (meri salah), ya sirf Dark aur Light, jisme navy look hat jayega?
