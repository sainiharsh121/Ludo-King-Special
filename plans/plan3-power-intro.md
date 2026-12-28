# Pehli baar home page pe 3 powers ka intro

## User ko kya dikhega
- Install ke baad pehli baar home page khulte hi, 0.6 second baad intro shuru hoga.
- Baaki page halka dark hoga aur sirf ek power chamkegi. Uske paas chhota card aayega, jiska teer power ki taraf hoga.
- Cards ek-ek karke aayenge: Red Jump, phir Freeze, phir Yellow Jump.
- Card ya screen pe tap karne se agla card aayega. "Skip" se intro turant band ho jayega.
- Intro sirf ek baar aayega. Baad mein power pe tap karne se wahi card akela khulega (abhi neeche chhota message aata hai).

## Cards ke words (game baaki English mein hai, isliye English)
- **Red Jump**: "Jump 1 to 5 steps, forward or back." Chhoti line: "Risky! Not in normal Ludo."
- **Freeze**: "Land here and your token misses a turn." Chhoti line: "Careful! Others can cut a frozen token."
- **Yellow Jump**: "Jump 1 to 5 steps, always forward." Chhoti line: "Pure luck! Not in normal Ludo."
- Har card pe 1/3, 2/3, 3/3 aur "Next" hoga. Aakhri card pe "Got it".

## Colours (power ke apne colours, Blue/Dark/Light teeno mein same)
- **Red Jump:** laal card `#c81e2b`, border `#ff8f86`, white text.
- **Freeze:** neela card `#1f6aa8`, border `#7cc6f2`, white text.
- **Yellow Jump:** sunehra card `#e0a21a`, border `#fff3b0`, dark text `#2e2730` (yellow pe white padha nahi jaata).

## Size aur jagah
- Card 220px chauda aur kareeb 120px uncha, corners 16px. Chhote phone pe bhi screen ke andar rahega.
- Naam 15px bold, main line 13px, chhoti line 12px. Buttons ka tap area 44px.
- Red Jump ka card power ke neeche, Freeze aur Yellow Jump ke cards power ke upar.

## Kaise banega
- Naya `src/components/PowerIntro.tsx`, jise `HomeScreen.tsx` kholega. Styles `index.css` mein.
- "Dekh liya" phone mein `ludo_power_intro_seen` naam se save hoga, intro khatam ya skip hone par.
- Phone ka Back button intro band karega, app se exit nahi poochega.
- Animation sirf fade aur halka zoom (200ms), taaki lag na ho. Koi nayi library nahi.

## Test
- Intro ek hi baar aaye, Skip/Next/Back chalein, aur app dobara kholne pe na aaye.
- 320px, 412px aur landscape screen pe teeno looks ke screenshots.

## Dhyan do
- Jinke phone mein game pehle se hai, unhe bhi update ke baad ek baar dikhega.
- Google backup on ho to reinstall pe purana data wapas aa sakta hai, tab intro dobara nahi aayega.
- Pichhla navigation wala kaam abhi commit nahi hua. Pehle use commit karke, uske upar nayi branch `power-intro` banaunga.
