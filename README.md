# Takrar · تكرار

**Repeat the hard part, not the whole ayah.**

Takrar helps people memorise and revise the Quran. Tap the line you keep forgetting and it loops just that line, split at the mushaf's own pause marks, in your favourite reciter's voice. Then hide the words and recite: Takrar listens, tells you why a word was wrong, and you put it right by saying it again.

**Live:** [takrar.vercel.app](https://takrar.vercel.app). Free, no install, and no account needed.

Built for **BuildGood, the Ramadan Global Buildathon** (LaunchGood × Replit), Quran track.

![Takrar landing page](docs/landing.png)

| Read along | Recite, be corrected | Kids mode |
| --- | --- | --- |
| ![Reading Surah Ya-Sin, the recited word lit up](public/screens/read.webp) | ![A slip in Al-Fatihah marked and explained](public/screens/recite.webp) | ![Kids mode with the short surahs as tiles](public/screens/kids.webp) |

## The problem

Quran apps repeat the whole verse. But hifz rarely breaks on a whole verse. It breaks on one line, one join between two phrases, one word that keeps slipping. People memorising alone, with no teacher nearby, have no one to hear them recite and stop them at the slip.

## What Takrar does

- **One-tap phrase loop.** Tap any word and its phrase loops. Phrases follow the mushaf's pause marks, and you can also pick exact words.
- **Memorise mode.** A guided lesson for any ayah: listen, say it back, recite with the words covered, then join the phrases.
- **Recite and be corrected.** The words hide and appear as you say them. A slip is explained ("you skipped this word", "a letter is different") and Takrar listens again for that part until you say it right, like a teacher would.
- **Read along.** The whole surah, with the word being recited lit up and the page following the reciter. The other ayat fade back so the eye stays on one.
- **Kids mode.** Its own bright look, big letters, each phrase in its own colour, short surahs first, and a star for every step.
- **For the whole ummah.** Meanings in 14 languages, word by word. Pronounce shows each word in English letters for people who can't read Arabic yet. 17 reciters whose word timings we checked against their audio.
- **Weak spots.** Words you slipped on are outlined until you recite that ayah clean.
- **Paper mushaf log.** Read from your own printed mushaf? Log where you stopped in two taps.
- **Ramadan nights.** Thirty nights as stars, lit on the nights you practised, with a countdown before Ramadan and the last ten nights marked.
- **Quran ID (optional).** Sign in with your Quran.com account and what you read, memorise and recite in Takrar counts toward your Quran.com streak, with your place saved to continue there.

## Quran Foundation APIs used

| API | Used for |
| --- | --- |
| Content: verses, words, translations, transliteration | Ayah text, word-by-word meanings in 14 languages, Pronounce |
| Audio: chapter recitations with word segments | Looping any phrase to the millisecond, lighting up the recited word |
| Content: chapters, reciters | Search, surah picker, reciter choice |
| Quran ID (OAuth2 + PKCE) | Optional sign-in |
| User: activity days, streaks, reading sessions | Reading and practice credited to the reader's Quran.com streak |

Quran text and audio are always fetched live and are never stored in this repository. The server caches them in memory for a few hours, well inside the 7-day limit.

## How it is built

- **Next.js 16** (App Router), **React 19**, **Tailwind CSS 4**, deployed on **Vercel**.
- The API keys stay on the server. Route handlers in `src/app/api` call the Quran Foundation, and the Quran ID session lives in a sealed, httpOnly cookie.
- Looping plays a time window inside the surah's audio file, checked every animation frame, so a loop stops cleanly before the next word.
- Reciting uses the browser's speech recognition (`ar-SA`). What it hears is matched to the Uthmani text with a weighted letter distance: sound-alike letters and long vowels are forgiven, and any other changed letter is a mistake. It tests clean against the Quran's own plain spelling for 554 words.
- Progress (stars, nights, memorised ayat, weak spots) is saved on the device, so nothing needs an account.

## Run it locally

```bash
cp .env.example .env.local   # add your Quran Foundation client ID and secret
npm install
npm run dev                  # http://localhost:3000
```

Get keys at [dev-console.quran.foundation](https://dev-console.quran.foundation). For Quran ID sign-in, add `http://localhost:3000/api/auth/callback` as a redirect URI.

## Who made it

Hammed Ali Oyeleye ([@IamAlikeX](https://x.com/IamAlikeX)), built during the buildathon week.

Quran text, translations and recitations come from the [Quran Foundation](https://quran.foundation). Photos on the landing page are from Pexels.
