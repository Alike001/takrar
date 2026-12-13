<div align="center">

# Takrar · تكرار

**Repeat the hard part, not the whole ayah.**

A free Quran memorisation companion: loop the one line you keep forgetting, then recite it from memory and be corrected, like reciting to a teacher.

**[Open Takrar →](https://takrar.vercel.app)** · **[Watch the 3-minute demo ▶](https://youtu.be/_Xv3wKLSS3I)** · BuildGood, Ramadan Global Buildathon 2026 · **Quran track**

</div>

![Takrar: Read, Memorise, Recite](docs/phones.png)

## Why

Quran apps repeat the whole verse. But hifz rarely breaks on a whole verse. It breaks on **one line**, one join between two phrases, one word that keeps slipping. Most people memorising alone also have **no teacher nearby** to hear them and stop them at the slip, and many, especially children, reverts and elders, **can't read Arabic yet**.

## Who it's for

- **People memorising or revising**, especially in Ramadan, one ayah a night.
- **Children**, who learn by ear, with a mode built for them.
- **Anyone without a teacher nearby**, who needs someone to listen to them recite.
- **Beginners who can't read Arabic yet**, with every word shown in English letters and meanings in 14 languages.

## Try it in one minute

No account, no install, nothing to download. Works in any modern browser on a phone or a computer.

1. **Loop a phrase:** open [Al-Fatihah](https://takrar.vercel.app/loop?v=1:1) and tap any word. Its phrase loops.
2. **Memorise:** press **Memorise** for a guided lesson: listen, say it back, recite with the words hidden.
3. **Recite:** press **Recite**, allow the microphone, and recite from memory. Words turn green as you say them. Skip or change a word and Takrar marks it, tells you why, then listens while you say that part again. Try saying a word wrong on purpose.
4. **Read along:** open [Ya-Sin](https://takrar.vercel.app/read?v=36:1) and press **Play the surah**. The recited word lights up and the page follows. Pause and play again: it carries on from the same word.
5. **Circles:** open [Circles](https://takrar.vercel.app/circles), start one for your family, and send the link. Everyone's name and progress (listened, memorised, recited) shows on the circle's board.
6. **Kids mode:** [Al-Ikhlas for kids](https://takrar.vercel.app/loop?v=112:1&kids=1).
7. **Quran ID (optional):** press **Sign in** at the top and use your Quran.com account. What you practise counts toward your Quran.com streak.

## What it does

| | |
| --- | --- |
| **One-tap phrase loop** | Tap a word and its phrase loops. Phrases follow the mushaf's own pause marks, and you can also pick exact words. The loop stops cleanly before the next word. |
| **Memorise mode** | A step-by-step lesson for any ayah: listen, echo, recite with the words hidden, then join the phrases. |
| **Recite and be corrected** | A Quran speech model listens and reveals each word as you say it. A skipped, changed or cut-short word is marked and explained, but only when the audio clearly shows it. You fix it by voice, and after two misses it plays that part once for you. The ayah only counts as memorised when every word was heard: there is no button to skip that. |
| **Read along** | The whole surah, the recited word lit up, the page scrolling with the reciter, page and juz dividers like a printed mushaf. |
| **Kids mode** | Its own bright look and round font, big letters, each phrase in its own colour, short surahs first, a star for every step. |
| **For every reader** | Meanings word by word in 14 languages (Urdu, Hausa, Yoruba, Bahasa, Bengali, Turkish, French…). **Pronounce** shows each word in English letters. |
| **Weak spots** | Words you slipped on stay outlined until you recite that ayah clean. |
| **Paper mushaf log** | Read from your own printed mushaf? Log where you stopped in two taps. |
| **Ramadan nights** | Thirty nights as stars, lit on nights you practised. A countdown before Ramadan, the last ten nights marked, and a night theme for taraweeh and suhoor. |
| **Circles** | A family, halaqah or class picks what to learn together: one ayah, a page, a run of ayat or a whole surah, to memorise or to read. Members join with a link or a 6-letter code. Every member's name and steps (listened, memorised, recited) are shown in words, with a progress bar for the circle. The person who started it can change the goal or end the circle. No accounts or emails: just the names people choose. |
| **Quran ID** | Optional sign-in. What you read, memorise and recite counts toward your Quran.com streak, and your place is saved there. |

## Quran Foundation APIs

| API | Used for |
| --- | --- |
| Content: verses, words, translations, transliteration | Ayah text, word-by-word meanings in 14 languages, Pronounce |
| Audio: chapter recitations with word timings | Looping any phrase precisely, lighting up the recited word |
| Content: chapters, reciters | Surah search and picker, reciter choice |
| Quran ID (OAuth2 + PKCE) | Optional sign-in with a Quran.com account |
| User: activity days, streaks, reading sessions | Takrar practice counts toward the reader's Quran.com streak, with their place saved |

We checked every reciter's word timings against their audio. Two whose timings didn't match were left out, so a loop always plays the words you picked.

## How it's built

- **Next.js 16** (App Router), **React 19**, **Tailwind CSS 4**, hosted on **Vercel**.
- **Keys stay on the server.** Route handlers in `src/app/api` call the Quran Foundation. The Quran ID session is kept in a sealed (AES-GCM), httpOnly cookie.
- **Looping** plays a time window inside the surah's audio, checked every animation frame, so it stops before the next word starts.
- **Reciting** is heard by a Quran speech model on Takrar's server: [quran-asr-tiny](https://huggingface.co/Abdou/quran-asr-tiny) (MIT, 19 MB, Conformer-CTC), trained on Quran recitation by reciters and by ordinary people on phones. Nothing to download, and the audio is not stored. While you recite, what you have said so far is sent every half second, so words appear as you say them.
- **Mistakes are only called when the audio shows them.** The model gives the likelihood of every letter, every 40 ms. Before a word is marked wrong or skipped, Takrar puts the ayah's own word in its place and checks how well it fits the audio. Only if what you said fits clearly better is it a mistake. On our test set: every skipped or swapped word caught (54 of 54), no false alarm on 81 ayat by four well-known reciters, and 7 of 43 learners' recitations that people had marked correct got a word flagged (some of them real slips, such as a dropped «و»). There is no button to pass a word you did not say.
- **Starting again is fine.** Learners often slip and start the ayah over. Takrar judges the fresh start, so a slip you have already put right is not held against you.
- The disjointed letters (الٓمٓ, يسٓ, حمٓ) can be said by their names, "alif lam mim".
- It checks words and letters, not harakat or tajweed (madd, ghunnah, makharij): for those you still need a teacher. If the server can't be reached, Takrar falls back to the browser's speech recognition (`ar-SA`), compared with the Uthmani text by a weighted letter distance.
- **Circles** are stored in Postgres (Neon). Only circle names, the names members choose and which days they practised are kept.
- **Privacy and content rules.** Progress is saved on the device, so no account is needed. Quran text and audio are always fetched live and never stored in this repository, and the server caches them for no more than a few hours, well within the Quran Foundation's 7-day limit.

## Run it locally

```bash
cp .env.example .env.local   # Quran Foundation client ID and secret; DATABASE_URL for Circles
npm install
npm run dev                  # http://localhost:3000
```

Keys come from [dev-console.quran.foundation](https://dev-console.quran.foundation). For Quran ID, add `http://localhost:3000/api/auth/callback` as a redirect URI.

## Next

- **Harakat and tajweed feedback:** the listener checks words and letters today. Next is checking vowels and tajweed rules, which needs a model trained on sounds, not letters.
- **Circle reminders:** a gentle nudge to members who haven't practised the week's ayah.
- **Offline reciting** for places with weak internet, using the same small model on the phone.

## Credits

- Quran text, translations, word timings and recitations: the [Quran Foundation](https://quran.foundation).
- Quran listener: [quran-asr-tiny](https://huggingface.co/Abdou/quran-asr-tiny) by Abdeladim Fadheli (MIT), in `models/quran-asr-tiny`.

## Licence

Open source under the [MIT licence](LICENSE). The Quran text, translations, timings and audio belong to their owners and are fetched from the Quran Foundation APIs, not stored in this repo. The speech model in `models/quran-asr-tiny` has its own MIT licence.

## Made by

**Hammed Ali Oyeleye** · [@IamAlikeX](https://x.com/IamAlikeX). Built during BuildGood week, 7–13 December 2026. [Launch post on X](https://x.com/IamAlikeX/status/2132223076024881463).
