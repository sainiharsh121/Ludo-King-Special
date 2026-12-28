# Daily Spin Wheel

**Goal:** Home ka "Spin" button asli wheel khole. Roz 1 free spin, jisme coins, XP ya avatar mile.

## Inaam (8 barabar hisse, mauka alag-alag)
- **Coins (60%):** 10 (24%), 25 (20%), 50 (12%), 100 (4%)
- **XP (34%):** 10 XP (16%), 20 XP (12%), 50 XP (6%)
- **Avatar (6%):** ek locked avatar khulega
- Hisaab: ausat 17 coins roz. Sabse sasti theme 500 ki hai, yani sirf spin se kareeb 1 mahina. Match jeetne par 100 XP milta hai, isliye khelna hi level badhane ka bada tareeka rahega.

## Kaise chalega
- Spin tayyar ho to Home ke Spin button par chhota dot dikhega.
- Button dabane par wheel wali sheet khulegi, Blue / Dark / Light teeno look mein.
- Wheel kareeb 4 second ghoomega, phir "You won 50 coins" jaisa result, awaaz aur confetti.
- Spin ho chuka ho to button band rahega aur agle spin ka time dikhega. Naya spin raat 12 baje.
- XP se level badhe to abhi wala Level Up popup aayega, aur har 5 level par 250 coins bhi milenge.
- Ek chhota "Chances" button har inaam ka % dikhayega.

## Avatar lock (aage ke liye taiyari)
- Kaunse avatar locked hain, iski ek list banegi. **Abhi khaali**, yani sab 10 khule rahenge.
- Baad mein aap avatar lock karoge to bas us list mein naam jodna hoga. Settings mein un par lock dikhega.
- Jo player jo avatar abhi laga chuka hai, woh lock hone par bhi uske paas rahega.
- Jab koi locked avatar bacha na ho, tab woh hissa **25 XP** ban jayega, taaki jeet khaali na jaye.

## Steps
1. `src/utils/dailySpin.ts`: inaam, chances, din mein ek baar ka niyam. Pehle tests.
2. `playerStats.ts`: owner ko XP dene ka function, jo level aur level reward bhi bataye.
3. `src/utils/avatarShop.ts`: locked aur khule avatars. `SetupModal.tsx` mein lock ka nishan.
4. `SpinWheelModal.tsx` dobara banega: abhi wale mein 500 se 25,000 coins hain, roz ki limit nahi, aur game mein juda nahi hai.
5. `App.tsx` aur `HomeScreen.tsx`: button, dot, coins aur XP bar turant update.
6. Tests, teeno look mein 390 aur 320 px screenshots, aur phone ka Back button.

## Dhyan dene wali baat
- Inaam spin dabate hi save hoga. Beech mein app band ho to inaam na khoyega, na do baar milega.
- Phone ki date peeche karne se naya spin nahi milega. Date aage karne wala bina internet ke nahi roka ja sakta.
- Daily Gift aur Missions is kaam mein nahi hain.

## Aapse faisle
- Roz **1** free spin theek hai? (meri salah: haan)
- Upar ke chances theek hain, ya 100 coins zyada baar aaye?
- Jab tak avatar locked nahi hain, tab tak us hisse par **25 XP** theek hai? (meri salah: haan)
