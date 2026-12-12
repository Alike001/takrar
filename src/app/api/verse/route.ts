import { qf } from "@/lib/qf";
import type { VersePayload } from "@/lib/types";
import { langOf } from "@/lib/languages";
import { DEFAULT_RECITER, UNRELIABLE_RECITERS } from "@/lib/reciters";

type QfWord = {
  position: number;
  char_type_name: string;
  text_uthmani: string;
  text_imlaei?: string;
  translation?: { text: string };
  transliteration?: { text: string | null };
};

type QfVerse = {
  verse: {
    verse_key: string;
    verse_number: number;
    page_number: number;
    juz_number: number;
    words: QfWord[];
    translations?: { text: string }[];
  };
};

type QfChapterAudio = {
  audio_file: {
    audio_url: string;
    timestamps?: {
      verse_key: string;
      timestamp_from: number;
      timestamp_to: number;
      segments?: number[][] | null;
    }[];
  };
};


export async function GET(request: Request) {
  const url = new URL(request.url);
  const key = url.searchParams.get("key") ?? "";
  const asked = Number(url.searchParams.get("reciter") ?? DEFAULT_RECITER);
  // A reciter saved before we found their timings were off plays as Mishary.
  const reciter = UNRELIABLE_RECITERS.has(asked) ? DEFAULT_RECITER : asked;
  const lang = langOf(url.searchParams.get("lang") ?? "en");
  const wordLang = lang.words ? lang.code : "en";

  const match = /^(\d{1,3}):(\d{1,3})$/.exec(key);
  if (!match || !Number.isInteger(reciter)) {
    return Response.json({ error: "Use ?key=2:255&reciter=7" }, { status: 400 });
  }
  const chapter = Number(match[1]);

  try {
    const audioFor = (id: number) =>
      qf<QfChapterAudio>(`/chapter_recitations/${id}/${chapter}?segments=true`);

    const [{ verse }, audio] = await Promise.all([
      qf<QfVerse>(
        `/verses/by_key/${key}?words=true&word_fields=text_uthmani,text_imlaei&translations=${lang.translation}&language=${wordLang}`,
      ),
      // Not every reciter has every surah: fall back to the default reciter.
      audioFor(reciter)
        .then((a) => ({ ...a, reciterUsed: reciter }))
        .catch(() => audioFor(DEFAULT_RECITER).then((a) => ({ ...a, reciterUsed: DEFAULT_RECITER }))),
    ]);
    const { audio_file } = audio;

    const timing = audio_file.timestamps?.find((t) => t.verse_key === key);
    const segments = (timing?.segments ?? []).filter(
      (s): s is [number, number, number] => s.length === 3,
    );

    const payload: VersePayload = {
      verseKey: verse.verse_key,
      chapter,
      verseNumber: verse.verse_number,
      page: verse.page_number,
      juz: verse.juz_number,
      words: verse.words
        .filter((w) => w.char_type_name === "word")
        .map((w) => ({
          position: w.position,
          text: w.text_uthmani,
          plain: w.text_imlaei ?? "",
          meaning: w.translation?.text ?? "",
          sound: w.transliteration?.text ?? "",
        })),
      // Drop footnote markers, then any other tags.
      translation: (verse.translations?.[0]?.text ?? "")
        .replace(/<sup[^>]*>.*?<\/sup>/g, "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
      reciterUsed: audio.reciterUsed,
      audioUrl: audio_file.audio_url,
      from: timing?.timestamp_from ?? 0,
      to: timing?.timestamp_to ?? 0,
      segments,
    };
    return Response.json(payload);
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Could not load this ayah. Try again." }, { status: 502 });
  }
}
