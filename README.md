# Life Planner

A calm daily planner that runs entirely in the browser. No account, no server, no build step.

## What's in it

- **Today** shows your progress, schedule, trackers, tasks and habits
- **I overslept** rearranges the rest of your day in one tap. Events and blocks marked "Stays at this time" don't move, and everything else slides into the next gap that fits
- **Work** has a daily top 3, a focus timer and projects
- **Calendar** has month and week views with events
- **Year** shows one dot for every day, in the colour of that day's mood
- **Groceries** holds a shopping list and a weekly meal plan
- **Self-care** covers morning and evening routines, supplements, mood and energy
- **Fitness** logs workouts and charts them by week
- **Notebook**, **Money**, **Goals** and **Vision Board**
- **Assistant** understands simple commands in English, such as `add task call Mum at 6pm`

Pick your word for the year and two background colours in Settings. Finish every task for the day and you get confetti.

It also has dark mode, English, Hindi and Spanish, and JSON backup and restore.

## Run it

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
```

Then visit http://localhost:8000.

## Publish it

Any static host works. For GitHub Pages, go to **Settings > Pages**, choose **Deploy from a branch**, then pick `main` and `/ (root)`.

## Your data

Everything is saved in your browser's local storage, so it doesn't sync between devices. Use **Settings > Export JSON** to back it up or move it.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page shell |
| `css/styles.css` | Styles and both themes |
| `fonts/` | Fraunces, Manrope and Doto, under the SIL Open Font Licence |
| `js/app.js` | Data, views and actions |
| `js/i18n.js` | Translations |
| `js/sample.js` | Demo data |

## Credit

Layout and features are modelled on [this daily planner](https://krishnagangwal-dailyplanner.netlify.app/). The code here was written from scratch.
