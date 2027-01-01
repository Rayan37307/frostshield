# FrostShield

**A weather app tells you it is 3°C. FrostShield tells you what 3°C means for you, on day 2 after your infusion.**

Oxaliplatin, a chemotherapy drug used for colorectal and other GI cancers, can make cold air, cold drinks and cold metal painful. How strongly changes through each cycle and differs between people. FrostShield turns the local forecast into a personal one, and learns from short check-ins.

Built for the CodeTheCure Winter Hackathon, Patient Experience & Support track.

## What it does

- **Personal cold line.** The feels-like temperature below which you should cover up. It depends on the day of your cycle and shifts to fit your own check-ins.
- **What protects you.** Check-ins ask about scarf and gloves. After a few cold trips, the forecast can say "you were fine on 4 of 5 in a scarf and gloves, and 0 of 4 without both".
- **Best time to go out.** Compares today's hourly forecast with your line and picks the mildest stretch still ahead.
- **Cold things indoors.** Fridge, freezer, tap and steering wheel, judged against the same line.
- **Quick check-in.** Say what you wore, then one tap if you felt fine. A body map and three questions if you did not.
- **Care prompts.** Says when to call your team today, and when to raise something before the next infusion. Trouble breathing or swallowing goes straight to emergency advice.
- **One-page PDF for your oncology team.** Symptoms by cycle day and temperature, plus a table.
- **Sample patient.** One click from the start screen, or add `?demo` to the address. It is never saved and cannot overwrite real data.

## How the cold line works

The line is in [`src/lib/risk.ts`](src/lib/risk.ts) and the scarf-and-gloves record is in [`src/lib/protection.ts`](src/lib/protection.ts). There is no black box.

1. **Starting line by cycle day** (infusion day is day 1):

   | Phase | Cycle 1 | Cycle 2 onward | Starting line |
   |---|---|---|---|
   | Most sensitive | days 1–4 | days 1–5 | 16°C |
   | Easing | days 5–8 | days 6–9 | 11°C |
   | Steadier | day 9 on | day 10 on | 5°C |

2. **Learning.** Feeling fine only counts when nothing was covering you, because being fine in a scarf and gloves does not show the cold was safe. Symptoms always count. After 5 such outings, at least 2 with symptoms, it finds the single shift that best separates "fine" from "symptoms". A missed symptom costs twice as much as a false warning. The line can rise by up to 8° but drop by only 4°.
3. **Result.** Above the line is gentle. Up to 10° below means cover up. Colder than that means keep it short.
4. **Covering up.** Trips are compared by how far below the line they were, so day 12 is not mistaken for day 3. The app only says "scarf and gloves on, then go" after at least 3 trips in both that were about as cold or colder, with at least three quarters of them fine. It never says so while there is a reason to call the care team today.

**These temperatures are our own cautious defaults. They are not clinically validated.** The shape is based on [Pachman et al., 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4606060/), where acute symptoms peaked at day 3, then improved, and were about twice as severe in cycles 2 to 12 as in cycle 1. Checking the numbers with patients and clinicians is the next step.

Known limits: the app does not know how long someone was out or how warm their scarf was, people may dress up on worse days, and a small number of check-ins can mislead it. It shows counts, not proof.

## Estimated grades

Grades mirror the NCI CTCAE v5.0 wording for paresthesia, which is based on functional impact: no limits (1), daily tasks limited or strong symptoms (2), self-care limited (3). Duration does not change the grade. They are always shown as estimates, because only a clinician can assign a grade. See [`src/lib/ctcae.ts`](src/lib/ctcae.ts).

## Privacy

Check-ins and details stay in the browser's local storage. There is no account, server or analytics. City searches and a location rounded to about 1 km go to [Open-Meteo](https://open-meteo.com/) to get the weather. The last forecast is kept so an open page still works if the connection drops.

## Run it

Needs Node.js 22.18 or newer for the tests (18.17 or newer for the app).

```bash
npm install
npm run dev
```

`npm test` runs the logic tests, `npm run typecheck` checks types, and `npm run build` makes a production build. The build is plain static files in `out/`, so any static host works, including Vercel, with no environment variables.

Built with Next.js, TypeScript, Tailwind CSS, Lucide icons, jsPDF and Open-Meteo.

## Disclaimer

FrostShield is a self-tracking aid, not a medical device, and does not replace advice from your care team. If it is hard to breathe or swallow, call your local emergency number.
